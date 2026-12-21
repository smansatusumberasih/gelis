import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { BUKU_DETAIL_COLUMNS } from "@/lib/queries/catalog";
import { BookDetailClient } from "@/components/reader/book-detail-client";
import type { BukuDetail, JurnalLiterasi } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const [bukuRes, jurnalRes] = await Promise.all([
    supabase
      .from("buku")
      .select(BUKU_DETAIL_COLUMNS)
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("jurnal_literasi")
      .select(
        "id, user_id, buku_id, judul_resensi, isi_resensi, kutipan_favorit, rating, status_verifikasi, catatan_guru, created_at, profiles:user_id(nama_lengkap, kelas)"
      )
      .eq("buku_id", id)
      .eq("status_verifikasi", "disetujui")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (!bukuRes.data) {
    notFound();
  }

  return (
    <BookDetailClient
      buku={bukuRes.data as unknown as BukuDetail}
      initialJurnals={(jurnalRes.data as unknown as JurnalLiterasi[]) ?? []}
    />
  );
}
