-- ============================================================================
-- GELIS Upgrade Script:
-- 1. Fix RLS "infinite recursion detected in policy for relation jurnal_literasi"
-- 2. Otomatis catat pinjaman buku elektronik saat pembaca online mulai membaca
--    (dan otomatis tandai kembali saat progres baca selesai)
-- Aman dijalankan berulang (idempoten) di Supabase SQL Editor tanpa menghapus data.
-- ============================================================================

-- 1. Perbaiki policy jurnal_update_own agar tidak memanggil tabel jurnal_literasi secara rekursif
create or replace function public.protect_jurnal_verification_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not private.is_staff() then
    new.status_verifikasi := old.status_verifikasi;
    new.catatan_guru := old.catatan_guru;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_jurnal_verification on public.jurnal_literasi;
create trigger trg_protect_jurnal_verification
  before update on public.jurnal_literasi
  for each row execute function public.protect_jurnal_verification_fields();

drop policy if exists "jurnal_update_own" on public.jurnal_literasi;
create policy "jurnal_update_own"
  on public.jurnal_literasi for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

-- 2. Trigger otomatis catat peminjaman buku elektronik dari progres_baca
create or replace function public.sync_online_ebook_loan()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_judul text;
  v_nama text;
  v_kelas text;
  v_role text;
  v_label_kelas text;
begin
  select role, nama_lengkap, kelas
    into v_role, v_nama, v_kelas
  from public.profiles
  where id = new.user_id;

  -- Abaikan akun pengelola (admin / pustakawan) atau jika profil tidak ditemukan
  if v_role is null or v_role in ('admin', 'pustakawan') then
    return new;
  end if;

  if new.status = 'sedang_dibaca' then
    if not exists (
      select 1
      from public.sirkulasi_fisik
      where peminjam_id = new.user_id
        and buku_id = new.buku_id
        and status <> 'kembali'
    ) then
      select judul into v_judul
      from public.buku
      where id = new.buku_id;

      if v_judul is not null then
        v_label_kelas := case
          when v_role = 'siswa' then coalesce(nullif(trim(v_kelas), ''), 'Siswa')
          when v_role = 'guru' then
            case when nullif(trim(v_kelas), '') is not null then 'Guru • ' || trim(v_kelas) else 'Guru' end
          when v_role = 'kepala_sekolah' then 'Kepala Sekolah'
          when v_role = 'pustakawan' then 'Pustakawan'
          else coalesce(nullif(trim(v_kelas), ''), initcap(replace(v_role, '_', ' ')))
        end;

        insert into public.sirkulasi_fisik (
          buku_id,
          buku_fisik_id,
          judul_buku,
          peminjam_id,
          nama_peminjam,
          kelas_peminjam,
          tanggal_pinjam,
          tanggal_jatuh_tempo,
          status,
          catatan
        ) values (
          new.buku_id,
          null,
          v_judul,
          new.user_id,
          coalesce(nullif(trim(v_nama), ''), 'Pembaca Online'),
          v_label_kelas,
          current_date,
          current_date + 7,
          'dipinjam',
          'Otomatis tercatat dari baca online'
        );
      end if;
    end if;
  elsif new.status = 'selesai' then
    update public.sirkulasi_fisik
    set
      status = 'kembali',
      tanggal_kembali = coalesce(tanggal_kembali, current_date)
    where peminjam_id = new.user_id
      and buku_id = new.buku_id
      and status <> 'kembali'
      and catatan = 'Otomatis tercatat dari baca online';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_online_ebook_loan on public.progres_baca;
create trigger trg_sync_online_ebook_loan
  after insert or update of status on public.progres_baca
  for each row execute function public.sync_online_ebook_loan();

-- 3. Backfill data pembaca online yang saat ini berstatus 'sedang_dibaca'
insert into public.sirkulasi_fisik (
  buku_id,
  buku_fisik_id,
  judul_buku,
  peminjam_id,
  nama_peminjam,
  kelas_peminjam,
  tanggal_pinjam,
  tanggal_jatuh_tempo,
  status,
  catatan
)
select
  pb.buku_id,
  null,
  b.judul,
  pb.user_id,
  coalesce(nullif(trim(p.nama_lengkap), ''), 'Pembaca Online'),
  case
    when p.role = 'siswa' then coalesce(nullif(trim(p.kelas), ''), 'Siswa')
    when p.role = 'guru' then
      case when nullif(trim(p.kelas), '') is not null then 'Guru • ' || trim(p.kelas) else 'Guru' end
    when p.role = 'kepala_sekolah' then 'Kepala Sekolah'
    when p.role = 'pustakawan' then 'Pustakawan'
    else coalesce(nullif(trim(p.kelas), ''), initcap(replace(p.role, '_', ' ')))
  end,
  coalesce(pb.terakhir_dibaca_at::date, current_date),
  coalesce(pb.terakhir_dibaca_at::date, current_date) + 7,
  'dipinjam',
  'Otomatis tercatat dari baca online'
from public.progres_baca pb
join public.profiles p on p.id = pb.user_id
join public.buku b on b.id = pb.buku_id
where pb.status = 'sedang_dibaca'
  and p.role not in ('admin', 'pustakawan')
  and not exists (
    select 1
    from public.sirkulasi_fisik s
    where s.peminjam_id = pb.user_id
      and s.buku_id = pb.buku_id
      and s.status <> 'kembali'
  );

notify pgrst, 'reload schema';

-- 4. Perluas status sirkulasi_fisik untuk verifikasi langsung buku fisik
--    & perbarui trigger hitung dipinjam (hanya hitung yang sudah disetujui)
alter table public.sirkulasi_fisik
  drop constraint if exists sirkulasi_fisik_status_check;

alter table public.sirkulasi_fisik
  add constraint sirkulasi_fisik_status_check
  check (status in ('menunggu_verifikasi', 'dipinjam', 'kembali', 'terlambat'));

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
        and status in ('dipinjam', 'terlambat')
    )
    where id = v_old_id;
  end if;

  if v_new_id is not null and v_new_id is distinct from v_old_id then
    update public.buku_fisik
    set dipinjam = (
      select count(*)::int
      from public.sirkulasi_fisik
      where buku_fisik_id = v_new_id
        and status in ('dipinjam', 'terlambat')
    )
    where id = v_new_id;
  end if;

  return coalesce(new, old);
end;
$$;

update public.buku_fisik b
set dipinjam = coalesce((
  select count(*)::int
  from public.sirkulasi_fisik s
  where s.buku_fisik_id = b.id
    and s.status in ('dipinjam', 'terlambat')
), 0);

-- 5. RPC pinjam_buku_fisik agar anggota (siswa/guru/kepala sekolah) dapat mengajukan
--    pinjaman buku fisik yang wajib diverifikasi langsung di ruang perpustakaan sekolah
create or replace function public.pinjam_buku_fisik(
  p_buku_fisik_id uuid,
  p_catatan text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_nama text;
  v_kelas text;
  v_label_kelas text;
  v_judul text;
  v_stok int;
  v_dipinjam int;
  v_loan_id uuid;
begin
  if v_uid is null then
    raise exception 'Silakan masuk terlebih dahulu untuk meminjam buku.';
  end if;

  select role, nama_lengkap, kelas
    into v_role, v_nama, v_kelas
  from public.profiles
  where id = v_uid;

  if v_role is null then
    raise exception 'Profil pengguna tidak ditemukan.';
  end if;

  if v_role in ('admin', 'pustakawan') then
    raise exception 'Akun admin/pustakawan berperan sebagai pengelola, bukan peminjam. Gunakan panel Sirkulasi Buku.';
  end if;

  select judul, stok, coalesce(dipinjam, 0)
    into v_judul, v_stok, v_dipinjam
  from public.buku_fisik
  where id = p_buku_fisik_id
  for update;

  if v_judul is null then
    raise exception 'Buku fisik tidak ditemukan.';
  end if;

  if exists (
    select 1
    from public.sirkulasi_fisik
    where peminjam_id = v_uid
      and buku_fisik_id = p_buku_fisik_id
      and status <> 'kembali'
  ) then
    raise exception 'Anda masih memiliki pengajuan atau pinjaman aktif untuk buku ini.';
  end if;

  if (v_stok - v_dipinjam) <= 0 then
    raise exception 'Stok buku fisik ini sedang habis.';
  end if;

  v_label_kelas := case
    when v_role = 'siswa' then coalesce(nullif(trim(v_kelas), ''), 'Siswa')
    when v_role = 'guru' then
      case when nullif(trim(v_kelas), '') is not null then 'Guru • ' || trim(v_kelas) else 'Guru' end
    when v_role = 'kepala_sekolah' then 'Kepala Sekolah'
    else coalesce(nullif(trim(v_kelas), ''), initcap(replace(v_role, '_', ' ')))
  end;

  insert into public.sirkulasi_fisik (
    buku_id,
    buku_fisik_id,
    judul_buku,
    peminjam_id,
    nama_peminjam,
    kelas_peminjam,
    tanggal_pinjam,
    tanggal_jatuh_tempo,
    status,
    catatan
  ) values (
    null,
    p_buku_fisik_id,
    v_judul,
    v_uid,
    coalesce(nullif(trim(v_nama), ''), 'Anggota'),
    v_label_kelas,
    current_date,
    current_date + 7,
    'menunggu_verifikasi',
    coalesce(nullif(trim(p_catatan), ''), 'Menunggu verifikasi langsung di ruang perpustakaan sekolah')
  )
  returning id into v_loan_id;

  return jsonb_build_object(
    'ok', true,
    'id', v_loan_id,
    'judul_buku', v_judul,
    'status', 'menunggu_verifikasi'
  );
end;
$$;

grant execute on function public.pinjam_buku_fisik(uuid, text) to authenticated;

-- 6. Hitung ulang jumlah pembaca (total_dibaca) saat buku dibaca pertama kali
--    MAUPUN saat dibaca ulang setelah sebelumnya berstatus 'selesai'
--    (mengabaikan akun pengelola: admin / pustakawan)
create or replace function public.increment_buku_total_dibaca()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  select role into v_role
  from public.profiles
  where id = new.user_id;

  if v_role in ('admin', 'pustakawan') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    update public.buku
    set total_dibaca = total_dibaca + 1
    where id = new.buku_id;
  elsif tg_op = 'UPDATE'
    and old.status = 'selesai'
    and new.status = 'sedang_dibaca' then
    update public.buku
    set total_dibaca = total_dibaca + 1
    where id = new.buku_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_progres_increment_dibaca on public.progres_baca;
create trigger trg_progres_increment_dibaca
  after insert or update of status on public.progres_baca
  for each row execute function public.increment_buku_total_dibaca();

notify pgrst, 'reload schema';
