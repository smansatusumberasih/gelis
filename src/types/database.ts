export type UserRole =
  | "siswa"
  | "guru"
  | "kepala_sekolah"
  | "pustakawan"
  | "admin";
export type BookStatus = "tersedia" | "arsip";
export type PdfSource = "external" | "storage";
export type ReadingStatus = "sedang_dibaca" | "selesai";
export type VerificationStatus = "menunggu" | "disetujui" | "revisi";
export type JournalBookType = "digital" | "cetak";

export interface Profile {
  id: string;
  nama_lengkap: string;
  nis_nip: string | null;
  kelas: string | null;
  role: UserRole;
  avatar_url: string | null;
}

export interface Kategori {
  id: string;
  nama: string;
  slug: string;
  deskripsi: string | null;
  ikon: string | null;
  warna: string | null;
  urutan: number;
}

/** Proyeksi kolom ringkas untuk daftar katalog (hemat egress, tanpa sinopsis panjang) */
export interface BukuKatalogItem {
  id: string;
  judul: string;
  penulis: string;
  kategori_id: string | null;
  kelas_target: string;
  jumlah_halaman: number;
  cover_url: string | null;
  total_dibaca: number;
  status: BookStatus;
  urutan?: number;
  created_at: string;
  kategori?: {
    id: string;
    nama: string;
    slug: string;
    warna: string | null;
  } | null;
}

/** Proyeksi lengkap untuk halaman detail & pembaca e-book */
export interface BukuDetail extends BukuKatalogItem {
  penerbit: string | null;
  tahun_terbit: number | null;
  isbn: string | null;
  sinopsis: string | null;
  pdf_url: string;
  sumber_pdf: PdfSource;
  ukuran_file_kb: number | null;
}

export interface ProgresBaca {
  id: string;
  user_id: string;
  buku_id: string;
  halaman_terakhir: number;
  total_halaman: number;
  persentase: number;
  status: ReadingStatus;
  terakhir_dibaca_at: string;
  buku?: {
    id: string;
    judul: string;
    penulis: string;
    cover_url: string | null;
    jumlah_halaman: number;
  } | null;
}

export interface BookmarkItem {
  id: string;
  buku_id: string;
  created_at: string;
  buku: BukuKatalogItem | null;
}

export interface JurnalLiterasi {
  id: string;
  user_id: string;
  buku_id: string | null;
  manual_book_title?: string | null;
  manual_book_author?: string | null;
  book_type?: JournalBookType;
  read_date?: string;
  page_start?: number;
  page_end?: number;
  duration_minutes?: number | null;
  reading_status?: ReadingStatus;
  judul_resensi: string;
  isi_resensi: string;
  key_lesson?: string | null;
  kutipan_favorit: string | null;
  quote_page?: number | null;
  new_vocabulary?: string | null;
  personal_reflection?: string | null;
  rating: number | null;
  status_verifikasi: VerificationStatus;
  reviewer_id?: string | null;
  catatan_guru: string | null;
  verified_at?: string | null;
  created_at: string;
  updated_at?: string;
  profiles?: {
    nama_lengkap: string;
    kelas: string | null;
  } | null;
  buku?: {
    id: string;
    judul: string;
    penulis: string;
    cover_url: string | null;
  } | null;
}

export interface InfoSekolah {
  nama_sekolah: string;
  nama_aplikasi: string;
  portal_url: string;
  target_baca_semester: number;
}

export interface LeaderboardReader {
  user_id: string;
  nama_lengkap: string;
  kelas: string | null;
  role: UserRole;
  buku_selesai: number;
  total_jurnal: number;
  skor: number;
}

export interface LeaderboardKelas {
  kelas: string;
  total_pembaca: number;
  buku_selesai: number;
  total_jurnal: number;
}

export type SirkulasiStatus =
  | "menunggu_verifikasi"
  | "dipinjam"
  | "kembali"
  | "terlambat";

export interface BukuFisik {
  id: string;
  kode_inventaris: string | null;
  judul: string;
  penulis: string | null;
  penerbit: string | null;
  tahun_terbit: number | null;
  isbn: string | null;
  kategori: string | null;
  rak: string | null;
  cover_url?: string | null;
  stok: number;
  dipinjam?: number;
  created_at: string;
}

export interface SirkulasiFisik {
  id: string;
  buku_id: string | null;
  buku_fisik_id?: string | null;
  judul_buku: string;
  peminjam_id: string | null;
  nama_peminjam: string;
  kelas_peminjam: string | null;
  tanggal_pinjam: string;
  tanggal_jatuh_tempo: string;
  tanggal_kembali: string | null;
  perpanjangan_ke: number;
  status: SirkulasiStatus;
  catatan: string | null;
  created_at: string;
}

export interface Majalah {
  id: string;
  judul: string;
  edisi: string | null;
  deskripsi: string | null;
  kategori: string | null;
  image_url: string;
  tanggal_terbit: string;
  status: BookStatus;
  urutan: number;
  created_at: string;
}
