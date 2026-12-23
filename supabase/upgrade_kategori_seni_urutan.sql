-- ============================================================================
-- GELIS Upgrade Script: Tambah Kategori Pancasila, Seni Budaya, PJOK & Urutan
-- Aman dijalankan berulang (idempoten) di Supabase SQL Editor.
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
on conflict (slug) do update
set
  nama = excluded.nama,
  deskripsi = excluded.deskripsi,
  ikon = excluded.ikon,
  warna = excluded.warna,
  urutan = excluded.urutan;
