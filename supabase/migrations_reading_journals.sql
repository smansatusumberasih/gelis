-- ============================================================================
-- GELIS Migrasi: Pembaruan Fitur Jurnal Buku / Jurnal Literasi
-- File: supabase/migrations_reading_journals.sql
--
-- Catatan: Proyek GELIS sudah memiliki tabel public.jurnal_literasi yang
-- terhubung dengan beranda, jurnal_like, dan RPC papan peringkat.
-- Migrasi ini bersifat idempoten (aman dijalankan berulang) dan memperluas
-- tabel public.jurnal_literasi tanpa menghapus data yang sudah ada.
-- ============================================================================

-- 1. Pastikan tabel dasar ada jika dijalankan pada database baru
create table if not exists public.jurnal_literasi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  buku_id uuid references public.buku(id) on delete set null,
  judul_resensi text not null,
  isi_resensi text not null,
  kutipan_favorit text,
  rating smallint check (rating is null or rating between 1 and 5),
  status_verifikasi text not null default 'menunggu',
  catatan_guru text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Izinkan buku_id NULL (untuk buku fisik di luar katalog digital)
alter table public.jurnal_literasi
  alter column buku_id drop not null;

-- Izinkan rating NULL (opsional, biasanya diisi saat status 'selesai')
alter table public.jurnal_literasi
  alter column rating drop not null;

alter table public.jurnal_literasi
  alter column rating drop default;

-- 3. Tambahkan kolom baru untuk Jurnal Buku lengkap
alter table public.jurnal_literasi
  add column if not exists manual_book_title text,
  add column if not exists manual_book_author text,
  add column if not exists book_type text not null default 'digital',
  add column if not exists read_date date not null default current_date,
  add column if not exists page_start int not null default 1,
  add column if not exists page_end int not null default 1,
  add column if not exists duration_minutes int,
  add column if not exists reading_status text not null default 'sedang_dibaca',
  add column if not exists key_lesson text,
  add column if not exists quote_page int,
  add column if not exists new_vocabulary text,
  add column if not exists personal_reflection text,
  add column if not exists reviewer_id uuid references public.profiles(id) on delete set null,
  add column if not exists verified_at timestamptz;

-- 4. Perbarui constraint nilai enum/rentang secara aman
alter table public.jurnal_literasi
  drop constraint if exists jurnal_literasi_rating_check;
alter table public.jurnal_literasi
  add constraint jurnal_literasi_rating_check
  check (rating is null or rating between 1 and 5);

alter table public.jurnal_literasi
  drop constraint if exists jurnal_literasi_book_type_check;
alter table public.jurnal_literasi
  add constraint jurnal_literasi_book_type_check
  check (book_type in ('digital', 'cetak'));

alter table public.jurnal_literasi
  drop constraint if exists jurnal_literasi_reading_status_check;
alter table public.jurnal_literasi
  add constraint jurnal_literasi_reading_status_check
  check (reading_status in ('sedang_dibaca', 'selesai'));

alter table public.jurnal_literasi
  drop constraint if exists jurnal_literasi_status_verifikasi_check;
alter table public.jurnal_literasi
  add constraint jurnal_literasi_status_verifikasi_check
  check (status_verifikasi in ('menunggu', 'disetujui', 'revisi'));

alter table public.jurnal_literasi
  drop constraint if exists jurnal_literasi_pages_check;
alter table public.jurnal_literasi
  add constraint jurnal_literasi_pages_check
  check (page_start >= 1 and page_end >= page_start);

alter table public.jurnal_literasi
  drop constraint if exists jurnal_literasi_duration_check;
alter table public.jurnal_literasi
  add constraint jurnal_literasi_duration_check
  check (duration_minutes is null or duration_minutes > 0);

-- 5. Sinkronkan nilai read_date awal untuk data lama yang baru dimigrasi
update public.jurnal_literasi
set read_date = created_at::date
where read_date is null;

-- 6. B-tree indexes untuk kolom filter & sortir utama
create index if not exists idx_jurnal_user_id
  on public.jurnal_literasi using btree (user_id);

create index if not exists idx_jurnal_buku_id
  on public.jurnal_literasi using btree (buku_id);

create index if not exists idx_jurnal_read_date
  on public.jurnal_literasi using btree (read_date desc);

create index if not exists idx_jurnal_status
  on public.jurnal_literasi using btree (status_verifikasi);

create index if not exists idx_jurnal_reading_status
  on public.jurnal_literasi using btree (reading_status);

create index if not exists idx_jurnal_created_at
  on public.jurnal_literasi using btree (created_at desc);

-- 7. Helper otorisasi reviewer (guru, pustakawan, admin) tanpa rekursi RLS
create or replace function private.is_reviewer()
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
      and role in ('guru', 'pustakawan', 'admin')
  );
$$;

revoke all on function private.is_reviewer() from public;
grant execute on function private.is_reviewer() to anon, authenticated;

-- 8. Trigger keamanan:
--    - Non-reviewer tidak dapat memalsukan kolom verifikasi.
--    - Jika siswa mengedit jurnal berstatus 'revisi', status otomatis kembali ke 'menunggu'.
create or replace function public.protect_jurnal_verification_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not private.is_reviewer() then
    if old.status_verifikasi = 'disetujui' then
      raise exception 'Jurnal yang sudah terverifikasi tidak dapat diedit lagi.';
    end if;

    if old.status_verifikasi = 'revisi' then
      new.status_verifikasi := 'menunggu';
    else
      new.status_verifikasi := old.status_verifikasi;
    end if;

    new.reviewer_id := old.reviewer_id;
    new.catatan_guru := old.catatan_guru;
    new.verified_at := old.verified_at;
  else
    if new.status_verifikasi in ('disetujui', 'revisi')
       and (old.status_verifikasi is distinct from new.status_verifikasi or new.verified_at is null) then
      new.reviewer_id := coalesce(new.reviewer_id, (select auth.uid()));
      new.verified_at := coalesce(new.verified_at, now());
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_jurnal_verification on public.jurnal_literasi;
create trigger trg_protect_jurnal_verification
  before update on public.jurnal_literasi
  for each row execute function public.protect_jurnal_verification_fields();

drop trigger if exists trg_jurnal_updated_at on public.jurnal_literasi;
create trigger trg_jurnal_updated_at
  before update on public.jurnal_literasi
  for each row execute function public.set_updated_at();

-- 9. Row Level Security (RLS)
alter table public.jurnal_literasi enable row level security;

drop policy if exists "jurnal_select_approved_own_or_admin" on public.jurnal_literasi;
create policy "jurnal_select_approved_own_or_admin"
  on public.jurnal_literasi for select
  to anon, authenticated
  using (
    status_verifikasi = 'disetujui'
    or (select auth.uid()) = user_id
    or private.is_reviewer()
  );

drop policy if exists "jurnal_insert_own" on public.jurnal_literasi;
create policy "jurnal_insert_own"
  on public.jurnal_literasi for insert
  to authenticated
  with check ( (select auth.uid()) = user_id );

drop policy if exists "jurnal_update_own" on public.jurnal_literasi;
create policy "jurnal_update_own"
  on public.jurnal_literasi for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and status_verifikasi <> 'disetujui'
  )
  with check ( (select auth.uid()) = user_id );

drop policy if exists "jurnal_update_admin" on public.jurnal_literasi;
create policy "jurnal_update_admin"
  on public.jurnal_literasi for update
  to authenticated
  using ( private.is_reviewer() )
  with check ( private.is_reviewer() );

drop policy if exists "jurnal_delete_own_or_admin" on public.jurnal_literasi;
create policy "jurnal_delete_own_or_admin"
  on public.jurnal_literasi for delete
  to authenticated
  using ( (select auth.uid()) = user_id or private.is_staff() );

notify pgrst, 'reload schema';
