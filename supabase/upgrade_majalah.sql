-- ============================================================================
-- GELIS Upgrade Script: Fitur Majalah Digital 1 Halaman (Terbuka Tanpa Login)
-- File: supabase/upgrade_majalah.sql
-- Aman dijalankan berulang (idempoten) di Supabase SQL Editor tanpa menghapus data.
-- ============================================================================

-- 1. Tabel Majalah (flyer 1 halaman yang dapat dibaca publik tanpa login)
create table if not exists public.majalah (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  edisi text,
  deskripsi text,
  kategori text,
  image_url text not null,
  tanggal_terbit date not null default current_date,
  status text not null default 'tersedia' check (status in ('tersedia', 'arsip')),
  urutan int not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. B-tree indexes untuk filter & sortir cepat
create index if not exists idx_majalah_status
  on public.majalah using btree (status);

create index if not exists idx_majalah_urutan_created
  on public.majalah using btree (urutan asc, created_at desc);

create index if not exists idx_majalah_tanggal_terbit
  on public.majalah using btree (tanggal_terbit desc);

create index if not exists idx_majalah_judul
  on public.majalah using btree (judul);

-- 3. Trigger updated_at
drop trigger if exists trg_majalah_updated_at on public.majalah;
create trigger trg_majalah_updated_at
  before update on public.majalah
  for each row execute function public.set_updated_at();

-- 4. Row Level Security (RLS)
--    - Publik / pengunjung (anon & authenticated) boleh membaca majalah 'tersedia' tanpa login.
--    - Hanya admin & pustakawan (private.is_staff()) yang boleh menambah, mengubah, atau menghapus.
alter table public.majalah enable row level security;

drop policy if exists "majalah_select_public" on public.majalah;
create policy "majalah_select_public"
  on public.majalah for select
  to anon, authenticated
  using ( status = 'tersedia' or private.is_staff() );

drop policy if exists "majalah_staff_insert" on public.majalah;
create policy "majalah_staff_insert"
  on public.majalah for insert
  to authenticated
  with check ( private.is_staff() );

drop policy if exists "majalah_staff_update" on public.majalah;
create policy "majalah_staff_update"
  on public.majalah for update
  to authenticated
  using ( private.is_staff() )
  with check ( private.is_staff() );

drop policy if exists "majalah_staff_delete" on public.majalah;
create policy "majalah_staff_delete"
  on public.majalah for delete
  to authenticated
  using ( private.is_staff() );

grant select on public.majalah to anon, authenticated;
grant insert, update, delete on public.majalah to authenticated;

notify pgrst, 'reload schema';
