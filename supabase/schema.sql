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
  role text not null default 'siswa' check (role in ('siswa', 'admin')),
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

revoke all on schema private from public;
revoke all on function private.is_admin() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated;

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

-- ============================================================================
-- B-TREE INDEXES (Optimasi Query Filter, Pencarian, & Pengurutan)
-- ============================================================================
create index if not exists idx_profiles_role on public.profiles using btree (role);
create index if not exists idx_profiles_kelas on public.profiles using btree (kelas);

create index if not exists idx_buku_kategori_id on public.buku using btree (kategori_id);
create index if not exists idx_buku_judul on public.buku using btree (judul);
create index if not exists idx_buku_penulis on public.buku using btree (penulis);
create index if not exists idx_buku_status on public.buku using btree (status);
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

-- PROFILES
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using ( (select auth.uid()) = id or private.is_admin() );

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

-- BUKU (Publik membaca buku 'tersedia', admin membaca & mengelola semua)
create policy "buku_select_tersedia"
  on public.buku for select
  to anon, authenticated
  using ( status = 'tersedia' or private.is_admin() );

create policy "buku_insert_admin"
  on public.buku for insert
  to authenticated
  with check ( private.is_admin() );

create policy "buku_update_admin"
  on public.buku for update
  to authenticated
  using ( private.is_admin() )
  with check ( private.is_admin() );

create policy "buku_delete_admin"
  on public.buku for delete
  to authenticated
  using ( private.is_admin() );

-- PROGRES BACA (Siswa kelola miliknya sendiri, admin lihat semua untuk rekap)
create policy "progres_select_own_or_admin"
  on public.progres_baca for select
  to authenticated
  using ( (select auth.uid()) = user_id or private.is_admin() );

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

-- JURNAL LITERASI (Siswa kelola miliknya, jurnal 'disetujui' bisa dibaca publik, admin kelola semua)
create policy "jurnal_select_approved_own_or_admin"
  on public.jurnal_literasi for select
  to anon, authenticated
  using (
    status_verifikasi = 'disetujui'
    or (select auth.uid()) = user_id
    or private.is_admin()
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
  using ( private.is_admin() )
  with check ( private.is_admin() );

create policy "jurnal_delete_own_or_admin"
  on public.jurnal_literasi for delete
  to authenticated
  using ( (select auth.uid()) = user_id or private.is_admin() );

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
grant select on public.kategori, public.buku, public.jurnal_literasi, public.pengaturan_umum to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.progres_baca, public.bookmark, public.jurnal_literasi to authenticated;
grant insert, update, delete on public.buku, public.kategori, public.pengaturan_umum to authenticated;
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
  with check ( bucket_id in ('covers', 'ebooks') and private.is_admin() );

create policy "storage_admin_update"
  on storage.objects for update
  to authenticated
  using ( bucket_id in ('covers', 'ebooks') and private.is_admin() )
  with check ( bucket_id in ('covers', 'ebooks') and private.is_admin() );

create policy "storage_admin_delete"
  on storage.objects for delete
  to authenticated
  using ( bucket_id in ('covers', 'ebooks') and private.is_admin() );

-- ============================================================================
-- DATA MASTER AWAL (Kategori Mapel & Pengaturan Umum)
-- ============================================================================
insert into public.kategori (nama, slug, deskripsi, ikon, warna, urutan)
values
  ('Fiksi & Sastra', 'fiksi-sastra', 'Novel, cerpen, antologi puisi, dan karya sastra Indonesia maupun dunia.', 'Sparkles', '#0f766e', 1),
  ('Bahasa & Literasi', 'bahasa-literasi', 'Buku pengayaan Bahasa Indonesia, Bahasa Inggris, dan keterampilan menulis.', 'BookOpen', '#0284c7', 2),
  ('IPA & Sains', 'ipa-sains', 'Fisika, Kimia, Biologi, dan literasi sains populer.', 'FlaskConical', '#059669', 3),
  ('Matematika', 'matematika', 'Modul matematika, olimpiade, dan pemecahan masalah logika.', 'Calculator', '#7c3aed', 4),
  ('IPS & Sejarah', 'ips-sejarah', 'Sejarah Indonesia, Geografi, Ekonomi, dan Sosiologi.', 'Globe', '#d97706', 5),
  ('Teknologi & Informatika', 'teknologi-informatika', 'Pemrograman, kecerdasan buatan, dan literasi digital.', 'Cpu', '#2563eb', 6),
  ('Agama & Budi Pekerti', 'agama-budi-pekerti', 'Pendidikan karakter, akhlak mulia, dan wawasan keagamaan.', 'HeartHandshake', '#dc2626', 7),
  ('Persiapan SNBT & Olimpiade', 'persiapan-snbt', 'Latihan soal, panduan UTBK-SNBT, dan pembinaan prestasi.', 'GraduationCap', '#4f46e5', 8)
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
