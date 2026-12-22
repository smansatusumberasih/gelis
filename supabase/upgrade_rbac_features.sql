-- ============================================================================
-- GELIS Upgrade Script: RBAC (Guru, Kepala Sekolah, Pustakawan),
-- Like Jurnal, Sirkulasi Fisik, Papan Peringkat, & Keamanan RLS
-- Aman dijalankan berulang (idempoten) di Supabase SQL Editor tanpa menghapus data.
-- ============================================================================

-- 1. Perluas constraint role pada public.profiles
alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('siswa', 'guru', 'kepala_sekolah', 'pustakawan', 'admin'));

-- 2. Helper otorisasi staff (admin & pustakawan)
create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('admin', 'pustakawan')
  );
$$;

revoke all on function private.is_staff() from public;
grant execute on function private.is_staff() to anon, authenticated;

-- 3. Tabel Like Jurnal & Sirkulasi Buku Fisik
create table if not exists public.jurnal_like (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  jurnal_id uuid not null references public.jurnal_literasi(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, jurnal_id)
);

create table if not exists public.sirkulasi_fisik (
  id uuid primary key default gen_random_uuid(),
  buku_id uuid references public.buku(id) on delete set null,
  judul_buku text not null,
  peminjam_id uuid references public.profiles(id) on delete set null,
  nama_peminjam text not null,
  kelas_peminjam text,
  tanggal_pinjam date not null default current_date,
  tanggal_jatuh_tempo date not null,
  tanggal_kembali date,
  perpanjangan_ke int not null default 0,
  status text not null default 'dipinjam' check (status in ('dipinjam', 'kembali', 'terlambat')),
  catatan text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.jurnal_like enable row level security;
alter table public.sirkulasi_fisik enable row level security;

-- 4. Perbarui RLS Policies untuk mendukung pustakawan (private.is_staff())
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using ( (select auth.uid()) = id or private.is_staff() );

drop policy if exists "kategori_insert_admin" on public.kategori;
create policy "kategori_insert_admin"
  on public.kategori for insert to authenticated with check ( private.is_staff() );

drop policy if exists "kategori_update_admin" on public.kategori;
create policy "kategori_update_admin"
  on public.kategori for update to authenticated
  using ( private.is_staff() ) with check ( private.is_staff() );

drop policy if exists "kategori_delete_admin" on public.kategori;
create policy "kategori_delete_admin"
  on public.kategori for delete to authenticated using ( private.is_staff() );

drop policy if exists "buku_select_tersedia" on public.buku;
create policy "buku_select_tersedia"
  on public.buku for select to anon, authenticated
  using ( status = 'tersedia' or private.is_staff() );

drop policy if exists "buku_insert_admin" on public.buku;
create policy "buku_insert_admin"
  on public.buku for insert to authenticated with check ( private.is_staff() );

drop policy if exists "buku_update_admin" on public.buku;
create policy "buku_update_admin"
  on public.buku for update to authenticated
  using ( private.is_staff() ) with check ( private.is_staff() );

drop policy if exists "buku_delete_admin" on public.buku;
create policy "buku_delete_admin"
  on public.buku for delete to authenticated using ( private.is_staff() );

drop policy if exists "progres_select_own_or_admin" on public.progres_baca;
create policy "progres_select_own_or_admin"
  on public.progres_baca for select to authenticated
  using ( (select auth.uid()) = user_id or private.is_staff() );

drop policy if exists "jurnal_select_approved_own_or_admin" on public.jurnal_literasi;
create policy "jurnal_select_approved_own_or_admin"
  on public.jurnal_literasi for select to anon, authenticated
  using ( status_verifikasi = 'disetujui' or (select auth.uid()) = user_id or private.is_staff() );

drop policy if exists "jurnal_update_own" on public.jurnal_literasi;
create policy "jurnal_update_own"
  on public.jurnal_literasi for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check (
    (select auth.uid()) = user_id
    and status_verifikasi = (select j.status_verifikasi from public.jurnal_literasi j where j.id = id)
    and catatan_guru is not distinct from (select j.catatan_guru from public.jurnal_literasi j where j.id = id)
  );

drop policy if exists "jurnal_update_admin" on public.jurnal_literasi;
create policy "jurnal_update_admin"
  on public.jurnal_literasi for update to authenticated
  using ( private.is_staff() ) with check ( private.is_staff() );

drop policy if exists "jurnal_delete_own_or_admin" on public.jurnal_literasi;
create policy "jurnal_delete_own_or_admin"
  on public.jurnal_literasi for delete to authenticated
  using ( (select auth.uid()) = user_id or private.is_staff() );

drop policy if exists "jurnal_like_select_all" on public.jurnal_like;
create policy "jurnal_like_select_all"
  on public.jurnal_like for select to anon, authenticated using ( true );

drop policy if exists "jurnal_like_insert_own" on public.jurnal_like;
create policy "jurnal_like_insert_own"
  on public.jurnal_like for insert to authenticated with check ( (select auth.uid()) = user_id );

drop policy if exists "jurnal_like_delete_own" on public.jurnal_like;
create policy "jurnal_like_delete_own"
  on public.jurnal_like for delete to authenticated using ( (select auth.uid()) = user_id );

drop policy if exists "sirkulasi_select_own_or_staff" on public.sirkulasi_fisik;
create policy "sirkulasi_select_own_or_staff"
  on public.sirkulasi_fisik for select to authenticated
  using ( (select auth.uid()) = peminjam_id or private.is_staff() );

drop policy if exists "sirkulasi_staff_insert" on public.sirkulasi_fisik;
create policy "sirkulasi_staff_insert"
  on public.sirkulasi_fisik for insert to authenticated with check ( private.is_staff() );

drop policy if exists "sirkulasi_staff_update" on public.sirkulasi_fisik;
create policy "sirkulasi_staff_update"
  on public.sirkulasi_fisik for update to authenticated
  using ( private.is_staff() ) with check ( private.is_staff() );

drop policy if exists "sirkulasi_staff_delete" on public.sirkulasi_fisik;
create policy "sirkulasi_staff_delete"
  on public.sirkulasi_fisik for delete to authenticated using ( private.is_staff() );

drop policy if exists "pengaturan_admin_all" on public.pengaturan_umum;
create policy "pengaturan_admin_all"
  on public.pengaturan_umum for all to authenticated
  using ( private.is_staff() ) with check ( private.is_staff() );

drop policy if exists "storage_admin_insert" on storage.objects;
create policy "storage_admin_insert"
  on storage.objects for insert to authenticated
  with check ( bucket_id in ('covers', 'ebooks') and private.is_staff() );

drop policy if exists "storage_admin_update" on storage.objects;
create policy "storage_admin_update"
  on storage.objects for update to authenticated
  using ( bucket_id in ('covers', 'ebooks') and private.is_staff() )
  with check ( bucket_id in ('covers', 'ebooks') and private.is_staff() );

drop policy if exists "storage_admin_delete" on storage.objects;
create policy "storage_admin_delete"
  on storage.objects for delete to authenticated
  using ( bucket_id in ('covers', 'ebooks') and private.is_staff() );

-- 5. Grant & RPC Papan Peringkat
grant select on public.jurnal_like to anon, authenticated;
grant insert, delete on public.jurnal_like to authenticated;
grant select, insert, update, delete on public.sirkulasi_fisik to authenticated;

create or replace function public.get_leaderboard(p_limit int default 15)
returns table (
  user_id uuid,
  nama_lengkap text,
  kelas text,
  role text,
  buku_selesai bigint,
  total_jurnal bigint,
  skor bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id as user_id,
    p.nama_lengkap,
    p.kelas,
    p.role,
    coalesce(pb.selesai_count, 0) as buku_selesai,
    coalesce(jl.jurnal_count, 0) as total_jurnal,
    (coalesce(pb.selesai_count, 0) * 10 + coalesce(jl.jurnal_count, 0) * 15) as skor
  from public.profiles p
  left join (
    select user_id, count(*) as selesai_count
    from public.progres_baca
    where status = 'selesai'
    group by user_id
  ) pb on pb.user_id = p.id
  left join (
    select user_id, count(*) as jurnal_count
    from public.jurnal_literasi
    where status_verifikasi = 'disetujui'
    group by user_id
  ) jl on jl.user_id = p.id
  where p.role in ('siswa', 'guru', 'kepala_sekolah')
    and (coalesce(pb.selesai_count, 0) > 0 or coalesce(jl.jurnal_count, 0) > 0)
  order by skor desc, buku_selesai desc, total_jurnal desc
  limit greatest(1, least(p_limit, 50));
$$;

create or replace function public.get_leaderboard_kelas()
returns table (
  kelas text,
  total_pembaca bigint,
  buku_selesai bigint,
  total_jurnal bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.kelas,
    count(distinct p.id) as total_pembaca,
    coalesce(sum(pb.selesai_count), 0)::bigint as buku_selesai,
    coalesce(sum(jl.jurnal_count), 0)::bigint as total_jurnal
  from public.profiles p
  left join (
    select user_id, count(*) as selesai_count
    from public.progres_baca
    where status = 'selesai'
    group by user_id
  ) pb on pb.user_id = p.id
  left join (
    select user_id, count(*) as jurnal_count
    from public.jurnal_literasi
    where status_verifikasi = 'disetujui'
    group by user_id
  ) jl on jl.user_id = p.id
  where p.role = 'siswa'
    and p.kelas is not null
    and p.kelas <> ''
  group by p.kelas
  having coalesce(sum(pb.selesai_count), 0) > 0 or coalesce(sum(jl.jurnal_count), 0) > 0
  order by buku_selesai desc, total_jurnal desc
  limit 25;
$$;

grant execute on function public.get_leaderboard(int) to anon, authenticated;
grant execute on function public.get_leaderboard_kelas() to anon, authenticated;

-- 6. Trigger increment total_dibaca otomatis
create or replace function public.increment_buku_total_dibaca()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.buku
  set total_dibaca = total_dibaca + 1
  where id = new.buku_id;
  return new;
end;
$$;

drop trigger if exists trg_progres_increment_dibaca on public.progres_baca;
create trigger trg_progres_increment_dibaca
  after insert on public.progres_baca
  for each row execute function public.increment_buku_total_dibaca();

-- 7. Perbaiki role akun pustakawan yang sempat tersimpan sebagai siswa
update public.profiles
set role = 'pustakawan'
where nis_nip = 'pustakawan';

notify pgrst, 'reload schema';
