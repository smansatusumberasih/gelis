-- ============================================================================
-- Data Awal Koleksi Buku Digital GELIS (SMA Negeri 1 Sumberasih)
-- Jalankan di Supabase Dashboard -> SQL Editor -> New query
-- Aman dijalankan berulang (tidak menduplikasi judul yang sudah ada).
-- ============================================================================

insert into public.buku (
  judul,
  penulis,
  penerbit,
  tahun_terbit,
  kategori_id,
  kelas_target,
  jumlah_halaman,
  sinopsis,
  pdf_url,
  sumber_pdf,
  status
)
select
  v.judul,
  v.penulis,
  v.penerbit,
  v.tahun_terbit,
  k.id,
  v.kelas_target,
  v.jumlah_halaman,
  v.sinopsis,
  v.pdf_url,
  'external',
  'tersedia'
from (
  values
    (
      'Cerdas Cergas Berbahasa dan Bersastra Indonesia Kelas X',
      'Fadillah Tri Aulia & Sefi Indra Gumilar',
      'Kemendikbudristek',
      2021,
      'bahasa-literasi',
      'Kelas X',
      248,
      'Buku teks utama Bahasa Indonesia Kurikulum Merdeka untuk melatih kemampuan menyimak, membaca kritis, dan menulis teks laporan hasil observasi, anekdot, hingga puisi.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
    ),
    (
      'Antologi Puisi & Cerpen Remaja Smansasih',
      'Tim Literasi SMA Negeri 1 Sumberasih',
      'Pustaka Smansasih',
      2025,
      'fiksi-sastra',
      'Semua',
      120,
      'Kumpulan karya sastra pilihan siswa SMA Negeri 1 Sumberasih bertema persahabatan, semangat belajar, dan cinta lingkungan.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
    ),
    (
      'Ilmu Pengetahuan Alam untuk SMA Kelas X',
      'Ayuk Ratna Puspaningsih, Elizabeth Tjahjadarmawan, Niken Resminingpuri Krisdianti',
      'Kemendikbudristek',
      2021,
      'ipa-sains',
      'Kelas X',
      264,
      'Membahas pengukuran, virus dan peranannya, kimia hijau, hukum dasar kimia, serta pemanasan global berbasis inkuiri ilmiah.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
    ),
    (
      'Matematika Lanjut & Pemecahan Masalah Logika',
      'Dicky Susanto, Theja Kurniawan, Savitri K. Sihombing',
      'Kemendikbudristek',
      2022,
      'matematika',
      'Kelas XI',
      280,
      'Pengayaan konsep eksponen, logaritma, matriks, transformasi geometri, serta penerapannya dalam kehidupan sehari-hari.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
    ),
    (
      'Sejarah Pergerakan Nasional Indonesia',
      'Sari Oktafiana, Efvinggo Fasya Jaya',
      'Kemendikbudristek',
      2021,
      'ips-sejarah',
      'Kelas XI',
      210,
      'Mengulas lahirnya kesadaran kebangsaan, organisasi pergerakan modern, hingga proklamasi kemerdekaan Indonesia.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
    ),
    (
      'Informatika & Algoritma Pemrograman Dasar',
      'Mushthofa, Wahyono, Auzi Asfarian',
      'Kemendikbudristek',
      2021,
      'teknologi-informatika',
      'Kelas X',
      240,
      'Pengantar berpikir komputasional, jaringan komputer, analisis data, algoritma pemrograman, dan dampak sosial informatika.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
    ),
    (
      'Pendidikan Agama Islam dan Budi Pekerti',
      'Ahmad Taufik & Nurwastuti Setyowati',
      'Kemendikbudristek',
      2021,
      'agama-budi-pekerti',
      'Semua',
      296,
      'Pembinaan akhlak mulia, etika pergaulan remaja, literasi keagamaan yang moderat, dan keteladanan dalam kehidupan bermasyarakat.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
    ),
    (
      'Panduan Strategis Literasi & Penalaran SNBT',
      'Tim Pembina Akademik SMAN 1 Sumberasih',
      'Pustaka Smansasih',
      2025,
      'persiapan-snbt',
      'Kelas XII',
      180,
      'Kumpulan strategi membaca cepat, penalaran umum, pemahaman bacaan dan menulis, serta latihan soal terarah untuk persiapan SNBT.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
    )
) as v(judul, penulis, penerbit, tahun_terbit, kategori_slug, kelas_target, jumlah_halaman, sinopsis, pdf_url)
join public.kategori k on k.slug = v.kategori_slug
where not exists (
  select 1 from public.buku b where b.judul = v.judul
);
