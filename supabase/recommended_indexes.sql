-- ============================================================================
-- Rekomendasi Index Tambahan (Composite & Trigram) untuk GELIS
-- Jalankan manual di SQL Editor Supabase jika jumlah data semakin besar.
-- Aman dijalankan berulang (IF NOT EXISTS) dan tidak menghapus data.
-- ============================================================================

-- 1. Composite index untuk katalog utama: filter status = 'tersedia' + urut urutan ASC, created_at DESC
create index if not exists idx_buku_status_urutan_created_at
  on public.buku using btree (status, urutan asc, created_at desc);

-- 2. Composite index untuk filter kategori pada katalog: status + kategori_id + urutan ASC, created_at DESC
create index if not exists idx_buku_status_kategori_urutan_created_at
  on public.buku using btree (status, kategori_id, urutan asc, created_at desc);

-- 3. Composite index untuk riwayat baca siswa: user_id + terakhir_dibaca_at DESC
create index if not exists idx_progres_user_terakhir
  on public.progres_baca using btree (user_id, terakhir_dibaca_at desc);

-- 4. Composite index untuk daftar favorit siswa: user_id + created_at DESC
create index if not exists idx_bookmark_user_created_at
  on public.bookmark using btree (user_id, created_at desc);

-- 5. Composite index untuk jurnal literasi terverifikasi & detail buku
create index if not exists idx_jurnal_status_created_at
  on public.jurnal_literasi using btree (status_verifikasi, created_at desc);

create index if not exists idx_jurnal_buku_status_created_at
  on public.jurnal_literasi using btree (buku_id, status_verifikasi, created_at desc);

-- 6. (Opsional) Index GIN pg_trgm untuk mempercepat pencarian judul/penulis dengan ILIKE '%kata%'
create extension if not exists pg_trgm;

create index if not exists idx_buku_judul_trgm
  on public.buku using gin (judul gin_trgm_ops);

create index if not exists idx_buku_penulis_trgm
  on public.buku using gin (penulis gin_trgm_ops);

-- 7. Composite index untuk sirkulasi buku fisik (filter status/peminjam + urut created_at DESC)
create index if not exists idx_sirkulasi_status_created_at
  on public.sirkulasi_fisik using btree (status, created_at desc);

create index if not exists idx_sirkulasi_peminjam_created_at
  on public.sirkulasi_fisik using btree (peminjam_id, created_at desc);

-- 8. Index untuk query like jurnal literasi berdasarkan jurnal_id & user_id
create index if not exists idx_jurnal_like_jurnal_user
  on public.jurnal_like using btree (jurnal_id, user_id);

-- 9. (Opsional) Index GIN pg_trgm untuk pencarian katalog buku fisik (ILIKE '%kata%')
create index if not exists idx_buku_fisik_judul_trgm
  on public.buku_fisik using gin (judul gin_trgm_ops);

create index if not exists idx_buku_fisik_kode_trgm
  on public.buku_fisik using gin (kode_inventaris gin_trgm_ops);
