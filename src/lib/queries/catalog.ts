import type { SupabaseClient } from "@supabase/supabase-js";
import type { BukuKatalogItem, Kategori } from "@/types/database";

export const CATALOG_PAGE_SIZE = 20;

// Proyeksi kolom eksplisit (dilarang menggunakan select('*'))
export const BUKU_KATALOG_COLUMNS =
  "id, judul, penulis, kategori_id, kelas_target, jumlah_halaman, cover_url, total_dibaca, status, created_at, kategori:kategori_id(id, nama, slug, warna)";

export const BUKU_DETAIL_COLUMNS =
  "id, judul, penulis, penerbit, tahun_terbit, isbn, kategori_id, kelas_target, jumlah_halaman, sinopsis, cover_url, pdf_url, sumber_pdf, ukuran_file_kb, status, total_dibaca, created_at, kategori:kategori_id(id, nama, slug, warna)";

export const KATEGORI_COLUMNS = "id, nama, slug, deskripsi, ikon, warna, urutan";

export interface CatalogQueryParams {
  page?: number;
  search?: string;
  kategoriId?: string;
  kelas?: string;
  includeArchived?: boolean;
}

export async function fetchBukuCatalog(
  supabase: SupabaseClient,
  params: CatalogQueryParams = {}
): Promise<{ items: BukuKatalogItem[]; total: number }> {
  const page = Math.max(1, params.page ?? 1);
  const from = (page - 1) * CATALOG_PAGE_SIZE;
  const to = from + CATALOG_PAGE_SIZE - 1;

  let query = supabase
    .from("buku")
    .select(BUKU_KATALOG_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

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
  if (error) {
    throw error;
  }

  return {
    items: (data as unknown as BukuKatalogItem[]) ?? [],
    total: count ?? 0,
  };
}

export async function fetchAllKategori(
  supabase: SupabaseClient
): Promise<Kategori[]> {
  const { data, error } = await supabase
    .from("kategori")
    .select(KATEGORI_COLUMNS)
    .order("urutan", { ascending: true });

  if (error) throw error;
  return (data as Kategori[]) ?? [];
}

export async function fetchPopularBuku(
  supabase: SupabaseClient,
  limit = 6
): Promise<BukuKatalogItem[]> {
  const { data, error } = await supabase
    .from("buku")
    .select(BUKU_KATALOG_COLUMNS)
    .eq("status", "tersedia")
    .order("total_dibaca", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data as unknown as BukuKatalogItem[]) ?? [];
}
