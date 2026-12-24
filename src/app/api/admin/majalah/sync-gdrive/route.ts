import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isManagerRole } from "@/lib/utils/role";
import { extractGoogleDriveFileId } from "@/lib/utils/pdf-url";

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif)$/i;

function extractFolderId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch?.[1]) return folderMatch[1];

  const fileOrParamId = extractGoogleDriveFileId(trimmed);
  if (fileOrParamId) return fileOrParamId;

  // Izinkan admin menempelkan ID folder langsung
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) return trimmed;

  return null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractDateFromFilename(name: string, fallback: string): string {
  const match = name.match(/(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/);
  if (match) {
    return `${match[1]}-${match[2]}-${match[3]}`;
  }
  return fallback;
}

function cleanTitleFromFilename(name: string): string {
  return name
    .replace(IMAGE_EXT_REGEX, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (!isManagerRole(profile?.role)) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const body = (await request.json().catch(() => null)) as {
      folderUrl?: string;
    } | null;

    const folderId = extractFolderId(body?.folderUrl ?? "");
    if (!folderId) {
      return NextResponse.json(
        { error: "Link atau ID folder Google Drive tidak valid." },
        { status: 400 }
      );
    }

    const embedUrl = `https://drive.google.com/embeddedfolderview?id=${folderId}#list`;
    const response = await fetch(embedUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; GELIS-Sync/1.0)",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          error:
            "Gagal membaca folder Google Drive. Pastikan folder diset 'Siapa saja yang memiliki link → Pelihat'.",
        },
        { status: 400 }
      );
    }

    const html = await response.text();
    const entries: Array<{ id: string; filename: string }> = [];
    const seenIds = new Set<string>();

    const entryRegex =
      /id="entry-([a-zA-Z0-9_-]+)"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g;

    let match: RegExpExecArray | null;
    while ((match = entryRegex.exec(html)) !== null) {
      const id = match[1];
      const filename = decodeHtmlEntities(match[2].trim());
      if (!seenIds.has(id) && IMAGE_EXT_REGEX.test(filename)) {
        seenIds.add(id);
        entries.push({ id, filename });
      }
    }

    if (entries.length === 0) {
      return NextResponse.json(
        {
          error:
            "Tidak ditemukan file gambar (.jpg/.png/.webp) di dalam folder tersebut. Pastikan folder berisi gambar dan aksesnya publik.",
        },
        { status: 404 }
      );
    }

    // Ambil daftar URL gambar yang sudah ada agar sinkronisasi tidak membuat duplikat
    const { data: existingRows, error: exErr } = await supabase
      .from("majalah")
      .select("image_url, urutan")
      .limit(5000);

    if (exErr) {
      throw exErr;
    }

    const existingIds = new Set<string>();
    let maxUrutan = 0;

    for (const row of existingRows ?? []) {
      const fid = extractGoogleDriveFileId(row.image_url ?? "");
      if (fid) existingIds.add(fid);
      if (typeof row.urutan === "number" && row.urutan > maxUrutan) {
        maxUrutan = row.urutan;
      }
    }

    const today = new Date().toISOString().slice(0, 10);
    const toInsert = entries
      .filter((entry) => !existingIds.has(entry.id))
      .map((entry, idx) => ({
        judul: cleanTitleFromFilename(entry.filename) || entry.filename,
        edisi: null,
        kategori: "Majalah",
        deskripsi: null,
        tanggal_terbit: extractDateFromFilename(entry.filename, today),
        image_url: `https://lh3.googleusercontent.com/d/${entry.id}=w1200`,
        status: "tersedia" as const,
        urutan: maxUrutan + idx + 1,
      }));

    let inserted = 0;
    const CHUNK_SIZE = 50;
    for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
      const chunk = toInsert.slice(i, i + CHUNK_SIZE);
      const { error: insErr } = await supabase.from("majalah").insert(chunk);
      if (insErr) throw insErr;
      inserted += chunk.length;
    }

    return NextResponse.json({
      ok: true,
      totalFound: entries.length,
      inserted,
      skipped: entries.length - inserted,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat menyinkronkan folder Google Drive.",
      },
      { status: 500 }
    );
  }
}
