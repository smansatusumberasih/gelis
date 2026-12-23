-- ============================================================================
-- GELIS Upgrade Script: Data Master Buku Fisik (public.buku_fisik),
-- Pelacakan Stok Dipinjam Otomatis, & Relasi Sirkulasi Fisik
-- Aman dijalankan berulang (idempoten) di Supabase SQL Editor tanpa menghapus data.
-- ============================================================================

-- 1. Tabel Data Master Buku Fisik
create table if not exists public.buku_fisik (
  id uuid primary key default gen_random_uuid(),
  kode_inventaris text,
  judul text not null,
  penulis text,
  penerbit text,
  tahun_terbit int,
  isbn text,
  kategori text,
  rak text,
  cover_url text,
  stok int not null default 1 check (stok >= 0),
  dipinjam int not null default 0 check (dipinjam >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.buku_fisik
  add column if not exists dipinjam int not null default 0 check (dipinjam >= 0);

alter table public.buku_fisik
  add column if not exists cover_url text;

-- 2. Tambahkan relasi opsional buku_fisik_id pada sirkulasi_fisik
alter table public.sirkulasi_fisik
  add column if not exists buku_fisik_id uuid references public.buku_fisik(id) on delete set null;

-- 3. Indexes
create index if not exists idx_buku_fisik_judul
  on public.buku_fisik using btree (judul);

create index if not exists idx_buku_fisik_kode
  on public.buku_fisik using btree (kode_inventaris);

create index if not exists idx_buku_fisik_created_at
  on public.buku_fisik using btree (created_at desc);

create index if not exists idx_sirkulasi_buku_fisik_id
  on public.sirkulasi_fisik using btree (buku_fisik_id);

create index if not exists idx_sirkulasi_peminjam_id
  on public.sirkulasi_fisik using btree (peminjam_id);

-- 4. Trigger updated_at & sinkronisasi otomatis jumlah dipinjam
drop trigger if exists trg_buku_fisik_updated_at on public.buku_fisik;
create trigger trg_buku_fisik_updated_at
  before update on public.buku_fisik
  for each row execute function public.set_updated_at();

create or replace function public.sync_buku_fisik_dipinjam()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old_id uuid;
  v_new_id uuid;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    v_old_id := old.buku_fisik_id;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_new_id := new.buku_fisik_id;
  end if;

  if v_old_id is not null then
    update public.buku_fisik
    set dipinjam = (
      select count(*)::int
      from public.sirkulasi_fisik
      where buku_fisik_id = v_old_id
        and status <> 'kembali'
    )
    where id = v_old_id;
  end if;

  if v_new_id is not null and v_new_id is distinct from v_old_id then
    update public.buku_fisik
    set dipinjam = (
      select count(*)::int
      from public.sirkulasi_fisik
      where buku_fisik_id = v_new_id
        and status <> 'kembali'
    )
    where id = v_new_id;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_sync_buku_fisik_dipinjam on public.sirkulasi_fisik;
create trigger trg_sync_buku_fisik_dipinjam
  after insert or update or delete on public.sirkulasi_fisik
  for each row execute function public.sync_buku_fisik_dipinjam();

-- Sinkronisasi ulang hitungan dipinjam untuk data yang sudah ada
update public.buku_fisik b
set dipinjam = coalesce((
  select count(*)::int
  from public.sirkulasi_fisik s
  where s.buku_fisik_id = b.id
    and s.status <> 'kembali'
), 0);

-- 5. Row Level Security (RLS)
alter table public.buku_fisik enable row level security;

drop policy if exists "buku_fisik_staff_select" on public.buku_fisik;
drop policy if exists "buku_fisik_select_all" on public.buku_fisik;
create policy "buku_fisik_select_all"
  on public.buku_fisik for select
  to anon, authenticated
  using ( true );

drop policy if exists "buku_fisik_staff_insert" on public.buku_fisik;
create policy "buku_fisik_staff_insert"
  on public.buku_fisik for insert
  to authenticated
  with check ( private.is_staff() );

drop policy if exists "buku_fisik_staff_update" on public.buku_fisik;
create policy "buku_fisik_staff_update"
  on public.buku_fisik for update
  to authenticated
  using ( private.is_staff() )
  with check ( private.is_staff() );

drop policy if exists "buku_fisik_staff_delete" on public.buku_fisik;
create policy "buku_fisik_staff_delete"
  on public.buku_fisik for delete
  to authenticated
  using ( private.is_staff() );

grant select on public.buku_fisik to anon, authenticated;
grant insert, update, delete on public.buku_fisik to authenticated;

notify pgrst, 'reload schema';
