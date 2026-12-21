-- ============================================================================
-- Seed Data 12 Buku Digital Siap Baca (Lokal & Legal) + Kategori Pendukung
-- GELIS - SMA NEGERI 1 SUMBERASIH
-- Jalankan di Supabase Dashboard -> SQL Editor -> New query
-- Idempoten: aman dijalankan berulang tanpa duplikasi data.
-- ============================================================================

-- 1. Pastikan kategori pendukung tersedia (aman jika sudah ada)
insert into public.kategori (nama, slug, deskripsi, ikon, warna, urutan)
values
  ('Pengembangan Diri & Motivasi', 'pengembangan-diri', 'Kebiasaan belajar efektif, manajemen waktu, dan kesehatan mental remaja.', 'Flame', '#d97706', 9),
  ('Referensi & Keterampilan Belajar', 'referensi-belajar', 'Metode membaca kritis, teknik mencatat, dan panduan karya ilmiah.', 'BookOpen', '#0284c7', 10)
on conflict (slug) do nothing;

-- 2. Insert 12 buku digital siap baca dengan cover (/covers/*.svg) & PDF (/books/*.pdf)
insert into public.buku (
  judul,
  penulis,
  penerbit,
  tahun_terbit,
  isbn,
  kategori_id,
  kelas_target,
  jumlah_halaman,
  sinopsis,
  cover_url,
  pdf_url,
  sumber_pdf,
  status,
  total_dibaca
)
select
  v.judul,
  v.penulis,
  v.penerbit,
  v.tahun_terbit,
  v.isbn,
  k.id,
  v.kelas_target,
  v.jumlah_halaman,
  v.sinopsis,
  v.cover_url,
  v.pdf_url,
  'external',
  'tersedia',
  v.total_dibaca
from (
  values
    -- 1. Sastra & Fiksi (3 buku)
    (
      'Jejak Aksara di Kaki Bromo',
      'Rarasati Putri',
      'Pustaka Smansasih',
      2024,
      '978-623-8101-01-4',
      'fiksi-sastra',
      'Semua',
      5,
      'Kisah perjalanan dua sahabat SMA di Probolinggo yang menghidupkan kembali taman baca desa di lereng Gunung Bromo melalui kekuatan cerita dan gotong royong.',
      '/covers/jejak-aksara-di-kaki-bromo.svg',
      '/books/jejak-aksara-di-kaki-bromo.pdf',
      64
    ),
    (
      'Antologi Puisi Senja Probolinggo',
      'Tim Sastra Smansasih',
      'Pustaka Smansasih',
      2025,
      '978-623-8101-02-1',
      'fiksi-sastra',
      'Semua',
      5,
      'Kumpulan puisi karya pelajar tentang alam pesisir utara, angin gending, persahabatan di bangku sekolah, dan cita-cita generasi muda.',
      '/covers/antologi-puisi-senja-probolinggo.svg',
      '/books/antologi-puisi-senja-probolinggo.pdf',
      52
    ),
    (
      'Hikayat Penjaga Lentera Ilmu',
      'Bagus Prakoso',
      'Balai Aksara Nusantara',
      2023,
      '978-623-8101-03-8',
      'fiksi-sastra',
      'Kelas X',
      5,
      'Cerita inspiratif bertema petualangan pelajar dalam memecahkan teka-teki manuskrip kuno di perpustakaan tua yang mengajarkan nilai kejujuran dan ketekunan.',
      '/covers/hikayat-penjaga-lentera-ilmu.svg',
      '/books/hikayat-penjaga-lentera-ilmu.pdf',
      47
    ),

    -- 2. Sejarah & Kebangsaan (2 buku)
    (
      'Jejak Pergerakan Pemuda Nusantara',
      'Drs. Hendra Wijaya',
      'Cakrawala Sejarah',
      2023,
      '978-623-8102-01-1',
      'ips-sejarah',
      'Kelas XI',
      5,
      'Mengulas peran strategis pelajar dan organisasi pemuda sejak 1908 hingga Sumpah Pemuda 1928 dalam merajut persatuan bangsa Indonesia.',
      '/covers/jejak-pergerakan-pemuda-nusantara.svg',
      '/books/jejak-pergerakan-pemuda-nusantara.pdf',
      38
    ),
    (
      'Wawasan Pancasila dan Kewargaan Digital',
      'Siti Aminah, M.Pd.',
      'Pustaka Civic Edu',
      2024,
      '978-623-8102-02-8',
      'ips-sejarah',
      'Semua',
      5,
      'Panduan praktis mengamalkan nilai-nilai Pancasila, etika berinternet, serta sikap toleran di tengah masyarakat multikultural.',
      '/covers/wawasan-pancasila-dan-kewargaan-digital.svg',
      '/books/wawasan-pancasila-dan-kewargaan-digital.pdf',
      43
    ),

    -- 3. Sains & Teknologi (3 buku)
    (
      'Algoritma dan Logika Pemrograman Dasar',
      'Rizky Pratama, S.Kom.',
      'Tekno Edukasi',
      2024,
      '978-623-8103-01-8',
      'teknologi-informatika',
      'Kelas X',
      5,
      'Pengenalan berpikir komputasional, penyusunan diagram alir, struktur percabangan, perulangan, serta penerapan algoritma dalam kehidupan sehari-hari.',
      '/covers/algoritma-dan-logika-pemrograman-dasar.svg',
      '/books/algoritma-dan-logika-pemrograman-dasar.pdf',
      71
    ),
    (
      'Ekosistem Hijau dan Transisi Energi',
      'Dr. Lestari Handayani',
      'Sains Nusantara',
      2024,
      '978-623-8103-02-5',
      'ipa-sains',
      'Kelas XI',
      5,
      'Membahas prinsip fisika dan biologi di balik energi surya, angin, pengelolaan sampah sekolah, dan mitigasi perubahan iklim global.',
      '/covers/ekosistem-hijau-dan-transisi-energi.svg',
      '/books/ekosistem-hijau-dan-transisi-energi.pdf',
      39
    ),
    (
      'Mengenal Kecerdasan Buatan Secara Bijak',
      'Fajar Nugroho, M.T.',
      'Tekno Edukasi',
      2025,
      '978-623-8103-03-2',
      'teknologi-informatika',
      'Semua',
      5,
      'Penjelasan mudah mengenai cara kerja machine learning, kecerdasan buatan generatif, serta etika akademik penggunaannya bagi pelajar SMA.',
      '/covers/mengenal-kecerdasan-buatan-secara-bijak.svg',
      '/books/mengenal-kecerdasan-buatan-secara-bijak.pdf',
      68
    ),

    -- 4. Pengembangan Diri & Motivasi (2 buku)
    (
      'Kebiasaan Kecil Prestasi Besar',
      'Nadia Kusuma',
      'Inspirasi Pelajar',
      2024,
      '978-623-8104-01-5',
      'pengembangan-diri',
      'Semua',
      5,
      'Strategi membangun konsistensi belajar 15 menit per hari, mengelola rasa malas, dan merancang target pribadi pelajar SMA.',
      '/covers/kebiasaan-kecil-prestasi-besar.svg',
      '/books/kebiasaan-kecil-prestasi-besar.pdf',
      59
    ),
    (
      'Manajemen Waktu dan Kesehatan Mental Remaja',
      'Dr. Ratna Sari, M.Psi.',
      'Inspirasi Pelajar',
      2025,
      '978-623-8104-02-2',
      'pengembangan-diri',
      'Semua',
      5,
      'Panduan menyeimbangkan tugas sekolah, kegiatan organisasi, waktu istirahat, dan pengelolaan stres secara sehat bagi siswa SMA.',
      '/covers/manajemen-waktu-dan-kesehatan-mental-remaja.svg',
      '/books/manajemen-waktu-dan-kesehatan-mental-remaja.pdf',
      44
    ),

    -- 5. Referensi & Keterampilan Belajar (2 buku)
    (
      'Teknik Membaca Kritis dan Mencatat Efektif',
      'Prof. Bambang Suryadi',
      'Akademika Belajar',
      2023,
      '978-623-8105-01-2',
      'referensi-belajar',
      'Semua',
      5,
      'Menguasai metode SQ3R, teknik mencatat Cornell, dan pemetaan pikiran (mind mapping) untuk memahami buku pelajaran lebih cepat.',
      '/covers/teknik-membaca-kritis-dan-mencatat-efektif.svg',
      '/books/teknik-membaca-kritis-dan-mencatat-efektif.pdf',
      55
    ),
    (
      'Panduan Riset Mini dan Menulis Karya Ilmiah',
      'Dr. Eko Prasetyo',
      'Akademika Belajar',
      2024,
      '978-623-8105-02-9',
      'referensi-belajar',
      'Kelas XII',
      5,
      'Langkah praktis merumuskan masalah penelitian, mencari referensi kredibel, menyusun kutipan bebas plagiarisme, dan menulis makalah ilmiah SMA.',
      '/covers/panduan-riset-mini-dan-menulis-karya-ilmiah.svg',
      '/books/panduan-riset-mini-dan-menulis-karya-ilmiah.pdf',
      41
    )
) as v(judul, penulis, penerbit, tahun_terbit, isbn, kategori_slug, kelas_target, jumlah_halaman, sinopsis, cover_url, pdf_url, total_dibaca)
join public.kategori k on k.slug = v.kategori_slug
where not exists (
  select 1 from public.buku b where b.judul = v.judul
);
