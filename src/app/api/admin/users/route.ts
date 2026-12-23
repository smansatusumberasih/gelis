import { NextResponse, type NextRequest } from "next/server";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";
import { normalizeUserRole } from "@/lib/utils/role";
import type { UserRole } from "@/types/database";

const VALID_ROLES: UserRole[] = [
  "siswa",
  "guru",
  "kepala_sekolah",
  "pustakawan",
  "admin",
];

async function verifyStaff() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle();

  const normalizedRole = normalizeUserRole(profile?.role);
  if (
    !profile ||
    (normalizedRole !== "admin" && normalizedRole !== "pustakawan")
  ) {
    return null;
  }

  return { userId: user.id, role: normalizedRole };
}

export async function GET(request: NextRequest) {
  const staff = await verifyStaff();
  if (!staff) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const roleFilter = searchParams.get("role")?.trim() ?? "";
  const kelasFilter = searchParams.get("kelas")?.trim() ?? "";
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = 25;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const adminClient = createAdminSupabaseClient();
  let query = adminClient
    .from("profiles")
    .select("id, nama_lengkap, nis_nip, kelas, role, created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (roleFilter && roleFilter !== "semua") {
    query = query.eq("role", roleFilter);
  }

  if (kelasFilter && kelasFilter !== "semua") {
    query = query.eq("kelas", kelasFilter);
  }

  if (search) {
    const clean = search.replace(/[(),%_]/g, " ").trim();
    if (clean) {
      query = query.or(
        `nama_lengkap.ilike.%${clean}%,nis_nip.ilike.%${clean}%,kelas.ilike.%${clean}%`
      );
    }
  }

  const { data, count, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ items: data ?? [], total: count ?? 0 });
}

interface ImportUserInput {
  nama_lengkap: string;
  email: string;
  password?: string;
  nis_nip?: string;
  kelas?: string;
  role?: string;
}

export async function POST(request: NextRequest) {
  const staff = await verifyStaff();
  if (!staff) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = (await request.json()) as { users?: ImportUserInput[] };
  const users = Array.isArray(body.users) ? body.users : [];
  if (users.length === 0 || users.length > 200) {
    return NextResponse.json(
      { error: "Jumlah data anggota harus antara 1 sampai 200 per unggahan." },
      { status: 400 }
    );
  }

  const adminClient = createAdminSupabaseClient();
  let created = 0;
  const errors: string[] = [];

  for (const item of users) {
    const cleanNisNip = item.nis_nip?.trim().replace(/\s+/g, "") || "";
    const rawEmail = item.email?.trim().toLowerCase() || "";
    const email =
      rawEmail ||
      (cleanNisNip ? `${cleanNisNip.toLowerCase()}@smansasihsmart.online` : "");
    const nama = item.nama_lengkap?.trim();
    const password = item.password?.trim() || "Smansasih123!";
    const requestedRole = (item.role?.trim().toLowerCase() || "siswa") as UserRole;
    const isPrivilegedRole =
      requestedRole === "admin" || requestedRole === "pustakawan";
    const safeRole: UserRole = VALID_ROLES.includes(requestedRole)
      ? isPrivilegedRole && staff.role !== "admin"
        ? "siswa"
        : requestedRole
      : "siswa";

    if (!email || !nama) {
      errors.push(`Baris dilewati: nama dan NIS/NIP atau email wajib diisi.`);
      continue;
    }

    const { data: createdUser, error: createErr } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          nama_lengkap: nama,
          nis_nip: cleanNisNip || null,
          kelas: item.kelas?.trim() || null,
        },
      });

    if (createErr || !createdUser.user) {
      errors.push(`${cleanNisNip || email}: ${createErr?.message || "gagal membuat akun"}`);
      continue;
    }

    // Sinkronkan role & profil jika bukan default 'siswa'
    const { error: profErr } = await adminClient
      .from("profiles")
      .update({
        nama_lengkap: nama,
        nis_nip: cleanNisNip || null,
        kelas: item.kelas?.trim() || null,
        role: safeRole,
      })
      .eq("id", createdUser.user.id);

    if (profErr) {
      errors.push(`${cleanNisNip || email}: profil gagal diset (${profErr.message})`);
      continue;
    }

    created++;
  }

  return NextResponse.json({ created, errors });
}

export async function PATCH(request: NextRequest) {
  const staff = await verifyStaff();
  if (!staff) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = (await request.json()) as {
    id?: string;
    nama_lengkap?: string;
    nis_nip?: string | null;
    kelas?: string | null;
    role?: UserRole;
    password?: string;
  };

  if (!body.id) {
    return NextResponse.json({ error: "ID anggota wajib diisi." }, { status: 400 });
  }

  if (body.role && !VALID_ROLES.includes(body.role)) {
    return NextResponse.json({ error: "Peran tidak valid." }, { status: 400 });
  }

  const adminClient = createAdminSupabaseClient();
  const { data: targetProfile } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", body.id)
    .maybeSingle();

  if (
    (targetProfile?.role === "admin" ||
      targetProfile?.role === "pustakawan" ||
      body.role === "admin" ||
      body.role === "pustakawan") &&
    staff.role !== "admin"
  ) {
    return NextResponse.json(
      {
        error:
          "Hanya Administrator yang dapat mengubah akun atau peran Pustakawan/Admin.",
      },
      { status: 403 }
    );
  }

  if (body.password && body.password.trim().length >= 6) {
    const { error: pwErr } = await adminClient.auth.admin.updateUserById(
      body.id,
      { password: body.password.trim() }
    );
    if (pwErr) {
      return NextResponse.json({ error: pwErr.message }, { status: 500 });
    }
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.nama_lengkap === "string")
    updates.nama_lengkap = body.nama_lengkap.trim();
  if (body.nis_nip !== undefined) updates.nis_nip = body.nis_nip;
  if (body.kelas !== undefined) updates.kelas = body.kelas;
  if (body.role) updates.role = body.role;

  const { error } = await adminClient
    .from("profiles")
    .update(updates)
    .eq("id", body.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const staff = await verifyStaff();
  if (!staff) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "ID anggota wajib diisi." }, { status: 400 });
  }

  if (id === staff.userId) {
    return NextResponse.json(
      { error: "Tidak dapat menghapus akun Anda sendiri." },
      { status: 400 }
    );
  }

  const adminClient = createAdminSupabaseClient();
  const { data: targetProfile } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", id)
    .maybeSingle();

  if (
    (targetProfile?.role === "admin" || targetProfile?.role === "pustakawan") &&
    staff.role !== "admin"
  ) {
    return NextResponse.json(
      {
        error:
          "Hanya Administrator yang dapat menghapus akun Pustakawan atau Admin.",
      },
      { status: 403 }
    );
  }

  const { error } = await adminClient.auth.admin.deleteUser(id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
