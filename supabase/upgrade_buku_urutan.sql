-- ============================================================================
-- GELIS Upgrade Script: Urutan Tampil Koleksi Buku (public.buku.urutan)
-- Aman dijalankan berulang (idempoten) di Supabase SQL Editor tanpa menghapus data.
-- ============================================================================

-- 1. Tambahkan kolom urutan pada tabel public.buku
alter table public.buku
  add column if not exists urutan int not null default 0;

-- 2. Inisialisasi urutan buku yang sudah ada agar mempertahankan urutan saat ini (terbaru di atas)
do $$
begin
  if not exists (
    select 1 from public.buku where urutan <> 0
  ) then
    with numbered as (
      select
        id,
        row_number() over (order by created_at desc, id asc) as rn
      from public.buku
    )
    update public.buku b
    set urutan = n.rn
    from numbered n
    where b.id = n.id;
  end if;
end
$$;

-- 3. Index untuk optimasi pengurutan katalog
create index if not exists idx_buku_urutan_created_at
  on public.buku using btree (urutan asc, created_at desc);

create index if not exists idx_buku_status_urutan_created_at
  on public.buku using btree (status, urutan asc, created_at desc);

notify pgrst, 'reload schema';
