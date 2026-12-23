-- ============================================================================
-- GELIS Upgrade Script: Sampul Buku Cetak (public.buku_fisik.cover_url)
-- Aman dijalankan berulang (idempoten) di Supabase SQL Editor tanpa menghapus data.
-- ============================================================================

alter table public.buku_fisik
  add column if not exists cover_url text;

notify pgrst, 'reload schema';
