import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BukuDetail,
  BukuFisik,
  BukuKatalogItem,
  Kategori,
} from "@/types/database";

export const CATALOG_PAGE_SIZE = 20;

const BUKU_KATALOG_BASE_COLUMNS =
  "id, judul, penulis, kategori_id, kelas_target, jumlah_halaman, cover_url, total_dibaca, status, created_at, kategori:kategori_id(id, nama, slug, warna)";

const BUKU_DETAIL_BASE_COLUMNS =
  "id, judul, penulis, penerbit, tahun_terbit, isbn, kategori_id, kelas_target, jumlah_halaman, sinopsis, cover_url, pdf_url, sumber_pdf, ukuran_file_kb, status, total_dibaca, created_at, kategori:kategori_id(id, nama, slug, warna)";

// Proyeksi kolom eksplisit (dilarang menggunakan select('*'))
export const BUKU_KATALOG_COLUMNS = `${BUKU_KATALOG_BASE_COLUMNS}, urutan`;

export const BUKU_DETAIL_COLUMNS = `${BUKU_DETAIL_BASE_COLUMNS}, urutan`;

export const KATEGORI_COLUMNS = "id, nama, slug, deskripsi, ikon, warna, urutan";

export interface CatalogQueryParams {
  page?: number;
  search?: string;
  kategoriId?: string;
  kelas?: string;
  includeArchived?: boolean;
}

export function isMissingUrutanColumnError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; message?: unknown; details?: unknown };
  const code = typeof err.code === "string" ? err.code : "";
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  const details =
    typeof err.details === "string" ? err.details.toLowerCase() : "";
  return (
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("urutan") ||
    details.includes("urutan")
  );
}

async function queryBukuCatalog(
  supabase: SupabaseClient,
  params: CatalogQueryParams,
  withUrutan: boolean
): Promise<{ items: BukuKatalogItem[]; total: number; error: unknown }> {
  const page = Math.max(1, params.page ?? 1);
  const from = (page - 1) * CATALOG_PAGE_SIZE;
  const to = from + CATALOG_PAGE_SIZE - 1;

  let query = supabase
    .from("buku")
    .select(withUrutan ? BUKU_KATALOG_COLUMNS : BUKU_KATALOG_BASE_COLUMNS, {
      count: "exact",
    });

  if (withUrutan) {
    query = query.order("urutan", { ascending: true });
  }
  query = query.order("created_at", { ascending: false }).range(from, to);

  if (!params.includeArchived) {
    query = query.eq("status", "tersedia");
  }

  if (params.kategoriId && params.kategoriId !== "semua") {
    query = query.eq("kategori_id", params.kategoriId);
  }

  if (params.kelas && params.kelas !== "Semua") {
    query = query.in("kelas_target", ["Semua", params.kelas]);
  }

  const trimmed = params.search?.trim();
  if (trimmed) {
    // Hindari karakter pemisah sintaks PostgREST (.or) agar pencarian dengan koma/kurung tidak error
    const sanitized = trimmed.replace(/[(),]/g, " ").trim();
    const escaped = sanitized.replace(/[%_]/g, "\\$&");
    if (escaped) {
      query = query.or(`judul.ilike.%${escaped}%,penulis.ilike.%${escaped}%`);
    }
  }

  const { data, count, error } = await query;
  return {
    items: (data as unknown as BukuKatalogItem[]) ?? [],
    total: count ?? 0,
    error,
  };
}

export async function fetchBukuCatalog(
  supabase: SupabaseClient,
  params: CatalogQueryParams = {}
): Promise<{ items: BukuKatalogItem[]; total: number }> {
  const first = await queryBukuCatalog(supabase, params, true);
  if (first.error) {
    if (isMissingUrutanColumnError(first.error)) {
      const fallback = await queryBukuCatalog(supabase, params, false);
      if (fallback.error) throw fallback.error;
      return { items: fallback.items, total: fallback.total };
    }
    throw first.error;
  }

  return { items: first.items, total: first.total };
}

export async function fetchBukuDetail(
  supabase: SupabaseClient,
  id: string
): Promise<BukuDetail | null> {
  const { data, error } = await supabase
    .from("buku")
    .select(BUKU_DETAIL_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    if (isMissingUrutanColumnError(error)) {
      const fallback = await supabase
        .from("buku")
        .select(BUKU_DETAIL_BASE_COLUMNS)
        .eq("id", id)
        .maybeSingle();
      if (fallback.error) throw fallback.error;
      return (fallback.data as unknown as BukuDetail) ?? null;
    }
    throw error;
  }

  return (data as unknown as BukuDetail) ?? null;
}

const PREFERRED_KATEGORI_ORDER = [
  "agama-budi-pekerti",
  "pancasila-kewarganegaraan",
  "bahasa-literasi",
  "matematika",
  "ipa-sains",
  "ips-sejarah",
  "seni-budaya",
  "pjok-kesehatan",
  "teknologi-informatika",
  "fiksi-sastra",
  "pengembangan-diri",
] as const;

export async function fetchAllKategori(
  supabase: SupabaseClient
): Promise<Kategori[]> {
  const { data, error } = await supabase
    .from("kategori")
    .select(KATEGORI_COLUMNS)
    .order("urutan", { ascending: true });

  if (error) throw error;
  const list = (data as Kategori[]) ?? [];
  return [...list].sort((a, b) => {
    const idxA = PREFERRED_KATEGORI_ORDER.indexOf(
      a.slug as (typeof PREFERRED_KATEGORI_ORDER)[number]
    );
    const idxB = PREFERRED_KATEGORI_ORDER.indexOf(
      b.slug as (typeof PREFERRED_KATEGORI_ORDER)[number]
    );
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return (a.urutan ?? 0) - (b.urutan ?? 0);
  });
}

const BUKU_FISIK_BASE_COLUMNS =
  "id, kode_inventaris, judul, penulis, penerbit, tahun_terbit, isbn, kategori, rak, stok, created_at";

export const BUKU_FISIK_COLUMNS = `${BUKU_FISIK_BASE_COLUMNS}, cover_url, dipinjam`;

export function getAvailablePhysicalStock(
  book: Pick<BukuFisik, "stok" | "dipinjam">
): number {
  return Math.max(0, (book.stok ?? 0) - (book.dipinjam ?? 0));
}

export function isMissingBukuFisikError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; message?: unknown; details?: unknown };
  const code = typeof err.code === "string" ? err.code : "";
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  const details =
    typeof err.details === "string" ? err.details.toLowerCase() : "";
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("buku_fisik") ||
    details.includes("buku_fisik")
  );
}

function isMissingColumnError(error: unknown, column: string): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; message?: unknown; details?: unknown };
  const code = typeof err.code === "string" ? err.code : "";
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  const details =
    typeof err.details === "string" ? err.details.toLowerCase() : "";
  const col = column.toLowerCase();
  return (
    (code === "42703" || code === "PGRST204") &&
    (msg.includes(col) || details.includes(col))
  );
}

export function isMissingCoverUrlColumnError(error: unknown): boolean {
  return isMissingColumnError(error, "cover_url");
}

export interface PhysicalBooksQueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
}

async function queryPhysicalBooks(
  supabase: SupabaseClient,
  params: PhysicalBooksQueryParams,
  withDipinjam: boolean,
  withCoverUrl: boolean
): Promise<{ items: BukuFisik[]; total: number; error: unknown }> {
  const pageSize = params.pageSize ?? 20;
  const page = Math.max(1, params.page ?? 1);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const cols = [
    BUKU_FISIK_BASE_COLUMNS,
    ...(withCoverUrl ? ["cover_url"] : []),
    ...(withDipinjam ? ["dipinjam"] : []),
  ].join(", ");

  let query = supabase
    .from("buku_fisik")
    .select(cols, {
      count: "exact",
    })
    .order("judul", { ascending: true })
    .range(from, to);

  const trimmed = params.search?.trim();
  if (trimmed) {
    const sanitized = trimmed.replace(/[(),]/g, " ").trim();
    const escaped = sanitized.replace(/[%_]/g, "\\$&");
    if (escaped) {
      query = query.or(
        `judul.ilike.%${escaped}%,kode_inventaris.ilike.%${escaped}%,penulis.ilike.%${escaped}%,kategori.ilike.%${escaped}%,rak.ilike.%${escaped}%`
      );
    }
  }

  const { data, count, error } = await query;
  return {
    items: (data as unknown as BukuFisik[]) ?? [],
    total: count ?? 0,
    error,
  };
}

export async function fetchPhysicalBooksList(
  supabase: SupabaseClient,
  params: PhysicalBooksQueryParams = {}
): Promise<{ items: BukuFisik[]; total: number }> {
  let withDipinjam = true;
  let withCoverUrl = true;

  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await queryPhysicalBooks(
      supabase,
      params,
      withDipinjam,
      withCoverUrl
    );
    if (!res.error) {
      return { items: res.items, total: res.total };
    }
    if (withDipinjam && isMissingColumnError(res.error, "dipinjam")) {
      withDipinjam = false;
      continue;
    }
    if (withCoverUrl && isMissingColumnError(res.error, "cover_url")) {
      withCoverUrl = false;
      continue;
    }
    throw res.error;
  }

  const finalRes = await queryPhysicalBooks(
    supabase,
    params,
    withDipinjam,
    withCoverUrl
  );
  if (finalRes.error) throw finalRes.error;
  return { items: finalRes.items, total: finalRes.total };
}
