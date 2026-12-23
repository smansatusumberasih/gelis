-- ============================================================================
-- Pastikan akun administrator tidak dihitung sebagai pembaca di database
-- Jalankan manual di SQL Editor Supabase jika ingin menerapkan guard di level DB.
-- ============================================================================

-- 1. Trigger increment total_dibaca hanya berjalan jika user bukan admin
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

  if v_role = 'admin' then
    return new;
  end if;

  update public.buku
  set total_dibaca = total_dibaca + 1
  where id = new.buku_id;
  return new;
end;
$$;

-- 2. (Opsional) Bersihkan data progres_baca lama milik akun admin jika sebelumnya sempat tercatat:
-- delete from public.progres_baca pb
-- using public.profiles p
-- where pb.user_id = p.id and p.role = 'admin';
