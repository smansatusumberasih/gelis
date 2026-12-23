-- ============================================================================
-- GELIS (Gerakan Literasi Sekolah) - SMA Negeri 1 Sumberasih
-- Skema Database PostgreSQL + Supabase RLS + B-Tree Indexes + Storage
-- ============================================================================

-- 1. Schema privat untuk helper otorisasi (tidak terekspos ke Data API)
create schema if not exists private;

-- 2. Tabel Profil Pengguna
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama_lengkap text not null default 'Siswa Smansasih',
  nis_nip text,
  kelas text,
  role text not null default 'siswa' check (role in ('siswa', 'guru', 'kepala_sekolah', 'pustakawan', 'admin')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper aman untuk mengecek peran admin tanpa rekursi RLS
create or replace function private.is_admin()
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
      and role = 'admin'
  );
$$;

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

revoke all on schema private from public;
revoke all on function private.is_admin() from public;
revoke all on function private.is_staff() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated;
grant execute on function private.is_staff() to anon, authenticated;

-- 3. Tabel Kategori / Mata Pelajaran
create table if not exists public.kategori (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique,
  slug text not null unique,
  deskripsi text,
  ikon text default 'BookOpen',
  warna text default '#0f766e',
  urutan int not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Tabel Koleksi Buku Digital
create table if not exists public.buku (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  penulis text not null,
  penerbit text,
  tahun_terbit int,
  isbn text,
  kategori_id uuid references public.kategori(id) on delete set null,
  kelas_target text not null default 'Semua',
  jumlah_halaman int not null default 0,
  sinopsis text,
  cover_url text,
  pdf_url text not null,
  sumber_pdf text not null default 'external' check (sumber_pdf in ('external', 'storage')),
  ukuran_file_kb int,
  status text not null default 'tersedia' check (status in ('tersedia', 'arsip')),
  urutan int not null default 0,
  total_dibaca int not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Tabel Progres & Riwayat Baca Siswa
create table if not exists public.progres_baca (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  buku_id uuid not null references public.buku(id) on delete cascade,
  halaman_terakhir int not null default 1,
  total_halaman int not null default 1,
  persentase int not null default 0 check (persentase between 0 and 100),
  status text not null default 'sedang_dibaca' check (status in ('sedang_dibaca', 'selesai')),
  terakhir_dibaca_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, buku_id)
);

-- 6. Tabel Daftar Favorit / Bookmark
create table if not exists public.bookmark (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  buku_id uuid not null references public.buku(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, buku_id)
);

-- 7. Tabel Jurnal Literasi / Resensi Singkat
create table if not exists public.jurnal_literasi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  buku_id uuid not null references public.buku(id) on delete cascade,
  judul_resensi text not null,
  isi_resensi text not null,
  kutipan_favorit text,
  rating int not null default 5 check (rating between 1 and 5),
  status_verifikasi text not null default 'menunggu' check (status_verifikasi in ('menunggu', 'disetujui')),
  catatan_guru text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. Tabel Pengaturan Umum Non-Sensitif (untuk cache master data harian)
create table if not exists public.pengaturan_umum (
  kunci text primary key,
  nilai jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 9. Tabel Like pada Jurnal Literasi
create table if not exists public.jurnal_like (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  jurnal_id uuid not null references public.jurnal_literasi(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, jurnal_id)
);

-- 10. Tabel Data Master Buku Fisik (Perpustakaan Cetak)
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

-- 11. Tabel Sirkulasi Buku Fisik (Perpustakaan Cetak)
create table if not exists public.sirkulasi_fisik (
  id uuid primary key default gen_random_uuid(),
  buku_id uuid references public.buku(id) on delete set null,
  buku_fisik_id uuid references public.buku_fisik(id) on delete set null,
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

-- ============================================================================
-- B-TREE INDEXES (Optimasi Query Filter, Pencarian, & Pengurutan)
-- ============================================================================
create index if not exists idx_profiles_role on public.profiles using btree (role);
create index if not exists idx_profiles_kelas on public.profiles using btree (kelas);

create index if not exists idx_buku_kategori_id on public.buku using btree (kategori_id);
create index if not exists idx_buku_judul on public.buku using btree (judul);
create index if not exists idx_buku_penulis on public.buku using btree (penulis);
create index if not exists idx_buku_status on public.buku using btree (status);
create index if not exists idx_buku_urutan_created_at on public.buku using btree (urutan asc, created_at desc);
create index if not exists idx_buku_created_at on public.buku using btree (created_at desc);

create index if not exists idx_progres_user_id on public.progres_baca using btree (user_id);
create index if not exists idx_progres_buku_id on public.progres_baca using btree (buku_id);
create index if not exists idx_progres_status on public.progres_baca using btree (status);
create index if not exists idx_progres_terakhir on public.progres_baca using btree (terakhir_dibaca_at desc);

create index if not exists idx_bookmark_user_id on public.bookmark using btree (user_id);
create index if not exists idx_bookmark_buku_id on public.bookmark using btree (buku_id);
create index if not exists idx_bookmark_created_at on public.bookmark using btree (created_at desc);

create index if not exists idx_jurnal_user_id on public.jurnal_literasi using btree (user_id);
create index if not exists idx_jurnal_buku_id on public.jurnal_literasi using btree (buku_id);
create index if not exists idx_jurnal_status on public.jurnal_literasi using btree (status_verifikasi);
create index if not exists idx_jurnal_created_at on public.jurnal_literasi using btree (created_at desc);

create index if not exists idx_buku_fisik_judul on public.buku_fisik using btree (judul);
create index if not exists idx_buku_fisik_kode on public.buku_fisik using btree (kode_inventaris);
create index if not exists idx_buku_fisik_created_at on public.buku_fisik using btree (created_at desc);
create index if not exists idx_sirkulasi_buku_fisik_id on public.sirkulasi_fisik using btree (buku_fisik_id);
create index if not exists idx_sirkulasi_peminjam_id on public.sirkulasi_fisik using btree (peminjam_id);

-- ============================================================================
-- TRIGGERS (updated_at & auto-create profile saat user mendaftar)
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_buku_updated_at on public.buku;
create trigger trg_buku_updated_at
  before update on public.buku
  for each row execute function public.set_updated_at();

drop trigger if exists trg_progres_updated_at on public.progres_baca;
create trigger trg_progres_updated_at
  before update on public.progres_baca
  for each row execute function public.set_updated_at();

drop trigger if exists trg_jurnal_updated_at on public.jurnal_literasi;
create trigger trg_jurnal_updated_at
  before update on public.jurnal_literasi
  for each row execute function public.set_updated_at();

drop trigger if exists trg_buku_fisik_updated_at on public.buku_fisik;
create trigger trg_buku_fisik_updated_at
  before update on public.buku_fisik
  for each row execute function public.set_updated_at();

-- Sinkronkan jumlah buku fisik yang sedang dipinjam secara otomatis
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

-- Auto-insert profil saat user baru dibuat di auth.users (selalu default role 'siswa')
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nama_lengkap, nis_nip, kelas, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nama_lengkap', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'nis_nip',
    new.raw_user_meta_data ->> 'kelas',
    'siswa'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.kategori enable row level security;
alter table public.buku enable row level security;
alter table public.progres_baca enable row level security;
alter table public.bookmark enable row level security;
alter table public.jurnal_literasi enable row level security;
alter table public.pengaturan_umum enable row level security;
alter table public.jurnal_like enable row level security;
alter table public.buku_fisik enable row level security;
alter table public.sirkulasi_fisik enable row level security;

-- PROFILES
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using ( (select auth.uid()) = id or private.is_staff() );

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ( (select auth.uid()) = id )
  with check (
    (select auth.uid()) = id
    and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
  );

create policy "profiles_update_admin"
  on public.profiles for update
  to authenticated
  using ( private.is_admin() )
  with check ( private.is_admin() );

-- KATEGORI (Publik bisa membaca, hanya admin yang kelola)
create policy "kategori_select_all"
  on public.kategori for select
  to anon, authenticated
  using ( true );

create policy "kategori_insert_admin"
  on public.kategori for insert
  to authenticated
  with check ( private.is_admin() );

create policy "kategori_update_admin"
  on public.kategori for update
  to authenticated
  using ( private.is_admin() )
  with check ( private.is_admin() );

create policy "kategori_delete_admin"
  on public.kategori for delete
  to authenticated
  using ( private.is_admin() );

-- BUKU (Publik membaca buku 'tersedia', admin/pustakawan menambah/ubah, hanya admin yang menghapus)
create policy "buku_select_tersedia"
  on public.buku for select
  to anon, authenticated
  using ( status = 'tersedia' or private.is_staff() );

create policy "buku_insert_admin"
  on public.buku for insert
  to authenticated
  with check ( private.is_staff() );

create policy "buku_update_admin"
  on public.buku for update
  to authenticated
  using ( private.is_staff() )
  with check ( private.is_staff() );

create policy "buku_delete_admin"
  on public.buku for delete
  to authenticated
  using ( private.is_admin() );

-- PROGRES BACA (Siswa/Guru kelola miliknya sendiri, admin/pustakawan lihat semua untuk rekap)
create policy "progres_select_own_or_admin"
  on public.progres_baca for select
  to authenticated
  using ( (select auth.uid()) = user_id or private.is_staff() );

create policy "progres_insert_own"
  on public.progres_baca for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "progres_update_own"
  on public.progres_baca for update
  to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "progres_delete_own"
  on public.progres_baca for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

-- BOOKMARK (Siswa kelola miliknya sendiri)
create policy "bookmark_select_own"
  on public.bookmark for select
  to authenticated
  using ( (select auth.uid()) = user_id );

create policy "bookmark_insert_own"
  on public.bookmark for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "bookmark_delete_own"
  on public.bookmark for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

-- JURNAL LITERASI (Siswa kelola miliknya, jurnal 'disetujui' bisa dibaca publik, admin/pustakawan kelola semua)
create policy "jurnal_select_approved_own_or_admin"
  on public.jurnal_literasi for select
  to anon, authenticated
  using (
    status_verifikasi = 'disetujui'
    or (select auth.uid()) = user_id
    or private.is_staff()
  );

create policy "jurnal_insert_own"
  on public.jurnal_literasi for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "jurnal_update_own" on public.jurnal_literasi;
create policy "jurnal_update_own"
  on public.jurnal_literasi for update
  to authenticated
  using ( (select auth.uid()) = user_id )
  with check (
    (select auth.uid()) = user_id
    and status_verifikasi = (select j.status_verifikasi from public.jurnal_literasi j where j.id = id)
    and catatan_guru is not distinct from (select j.catatan_guru from public.jurnal_literasi j where j.id = id)
  );

create policy "jurnal_update_admin"
  on public.jurnal_literasi for update
  to authenticated
  using ( private.is_staff() )
  with check ( private.is_staff() );

create policy "jurnal_delete_own_or_admin"
  on public.jurnal_literasi for delete
  to authenticated
  using ( (select auth.uid()) = user_id or private.is_staff() );

-- JURNAL LIKE (Publik dapat melihat jumlah like, pengguna terautentikasi dapat like/unlike miliknya)
create policy "jurnal_like_select_all"
  on public.jurnal_like for select
  to anon, authenticated
  using ( true );

create policy "jurnal_like_insert_own"
  on public.jurnal_like for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "jurnal_like_delete_own"
  on public.jurnal_like for delete
  to authenticated
  using ( (select auth.uid()) = user_id );

-- DATA MASTER BUKU FISIK (Publik/peminjam dapat melihat ketersediaan stok, staff admin & pustakawan kelola penuh)
create policy "buku_fisik_select_all"
  on public.buku_fisik for select
  to anon, authenticated
  using ( true );

create policy "buku_fisik_staff_insert"
  on public.buku_fisik for insert
  to authenticated
  with check ( private.is_staff() );

create policy "buku_fisik_staff_update"
  on public.buku_fisik for update
  to authenticated
  using ( private.is_staff() )
  with check ( private.is_staff() );

create policy "buku_fisik_staff_delete"
  on public.buku_fisik for delete
  to authenticated
  using ( private.is_staff() );

-- SIRKULASI BUKU FISIK (Staff kelola semua, peminjam dapat melihat miliknya)
create policy "sirkulasi_select_own_or_staff"
  on public.sirkulasi_fisik for select
  to authenticated
  using ( (select auth.uid()) = peminjam_id or private.is_staff() );

create policy "sirkulasi_staff_insert"
  on public.sirkulasi_fisik for insert
  to authenticated
  with check ( private.is_staff() );

create policy "sirkulasi_staff_update"
  on public.sirkulasi_fisik for update
  to authenticated
  using ( private.is_staff() )
  with check ( private.is_staff() );

create policy "sirkulasi_staff_delete"
  on public.sirkulasi_fisik for delete
  to authenticated
  using ( private.is_staff() );

-- PENGATURAN UMUM
create policy "pengaturan_select_all"
  on public.pengaturan_umum for select
  to anon, authenticated
  using ( true );

create policy "pengaturan_admin_all"
  on public.pengaturan_umum for all
  to authenticated
  using ( private.is_admin() )
  with check ( private.is_admin() );

-- Pastikan role anon & authenticated memiliki izin akses Data API (RLS tetap membatasi baris)
grant usage on schema public to anon, authenticated;
grant select on public.kategori, public.buku, public.buku_fisik, public.jurnal_literasi, public.jurnal_like, public.pengaturan_umum to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.progres_baca, public.bookmark, public.jurnal_literasi, public.buku_fisik, public.sirkulasi_fisik to authenticated;
grant insert, delete on public.jurnal_like to authenticated;
grant insert, update, delete on public.buku, public.kategori, public.pengaturan_umum to authenticated;

-- RPC Papan Peringkat (Leaderboard) Pembaca & Kelas Teraktif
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
notify pgrst, 'reload schema';

-- ============================================================================
-- STORAGE BUCKETS & POLICIES (Cover WebP & E-Book PDF Opsional)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('covers', 'covers', true, 1048576, array['image/webp', 'image/jpeg', 'image/png']),
  ('ebooks', 'ebooks', true, 15728640, array['application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Policy Storage: Publik dapat melihat cover & ebooks, hanya Admin yang dapat upload/update/hapus
create policy "storage_public_read"
  on storage.objects for select
  to anon, authenticated
  using ( bucket_id in ('covers', 'ebooks') );

create policy "storage_admin_insert"
  on storage.objects for insert
  to authenticated
  with check ( bucket_id in ('covers', 'ebooks') and private.is_staff() );

create policy "storage_admin_update"
  on storage.objects for update
  to authenticated
  using ( bucket_id in ('covers', 'ebooks') and private.is_staff() )
  with check ( bucket_id in ('covers', 'ebooks') and private.is_staff() );

create policy "storage_admin_delete"
  on storage.objects for delete
  to authenticated
  using ( bucket_id in ('covers', 'ebooks') and private.is_staff() );

-- ============================================================================
-- DATA MASTER AWAL (Kategori Mapel & Pengaturan Umum)
-- ============================================================================
insert into public.kategori (nama, slug, deskripsi, ikon, warna, urutan)
values
  ('Agama & Budi Pekerti', 'agama-budi-pekerti', 'Pendidikan karakter, akhlak mulia, dan wawasan keagamaan.', 'HeartHandshake', '#dc2626', 1),
  ('Pancasila & Kewarganegaraan', 'pancasila-kewarganegaraan', 'Pendidikan Pancasila, konstitusi, demokrasi, dan wawasan kebangsaan.', 'Scale', '#b91c1c', 2),
  ('Bahasa & Literasi', 'bahasa-literasi', 'Buku pengayaan Bahasa Indonesia, Bahasa Inggris, dan keterampilan menulis.', 'BookOpen', '#0284c7', 3),
  ('Matematika', 'matematika', 'Modul matematika, olimpiade, dan pemecahan masalah logika.', 'Calculator', '#7c3aed', 4),
  ('IPA & Sains', 'ipa-sains', 'Fisika, Kimia, Biologi, dan literasi sains populer.', 'FlaskConical', '#059669', 5),
  ('IPS & Sejarah', 'ips-sejarah', 'Sejarah Indonesia, Geografi, Ekonomi, dan Sosiologi.', 'Globe', '#d97706', 6),
  ('Seni Budaya & Prakarya', 'seni-budaya', 'Buku pelajaran Seni Rupa, Seni Musik, Seni Tari, Seni Teater, dan Prakarya.', 'Palette', '#db2777', 7),
  ('PJOK & Kesehatan', 'pjok-kesehatan', 'Pendidikan Jasmani, Olahraga, kebugaran, dan literasi kesehatan.', 'Dumbbell', '#16a34a', 8),
  ('Teknologi & Informatika', 'teknologi-informatika', 'Pemrograman, kecerdasan buatan, dan literasi digital.', 'Cpu', '#2563eb', 9),
  ('Fiksi & Sastra', 'fiksi-sastra', 'Novel, cerpen, antologi puisi, dan karya sastra Indonesia maupun dunia.', 'Sparkles', '#0f766e', 10),
  ('Pengembangan Diri & Motivasi', 'pengembangan-diri', 'Kebiasaan belajar efektif, manajemen waktu, dan kesehatan mental remaja.', 'Flame', '#d97706', 11)
on conflict (slug) do nothing;

insert into public.pengaturan_umum (kunci, nilai)
values
  (
    'daftar_kelas',
    '["X-1","X-2","X-3","X-4","X-5","X-6","X-7","X-8","XI-1","XI-2","XI-3","XI-4","XI-5","XI-6","XI-7","XI-8","XII-1","XII-2","XII-3","XII-4","XII-5","XII-6","XII-7","XII-8"]'::jsonb
  ),
  (
    'info_sekolah',
    '{"nama_sekolah":"SMA Negeri 1 Sumberasih","nama_aplikasi":"GELIS (Gerakan Literasi Sekolah)","portal_url":"https://smansasihsmart.online","target_baca_semester":4}'::jsonb
  )
on conflict (kunci) do nothing;
