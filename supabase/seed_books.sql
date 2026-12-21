-- ============================================================================
-- Katalog Lengkap 24 Buku Digital GELIS (3 Buku per Kategori x 8 Kategori)
-- SMA NEGERI 1 SUMBERASIH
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
  status,
  total_dibaca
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
  'tersedia',
  v.total_dibaca
from (
  values
    -- 1. Fiksi & Sastra
    (
      'Sitti Nurbaya: Kasih Tak Sampai',
      'Marah Rusli',
      'Balai Pustaka',
      1922,
      'fiksi-sastra',
      'Semua',
      272,
      'Roman klasik sastra Indonesia yang mengangkat tema cinta, adat istiadat, dan kritik sosial pada masa kolonial di Minangkabau.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      48
    ),
    (
      'Salah Asuhan',
      'Abdul Muis',
      'Balai Pustaka',
      1928,
      'fiksi-sastra',
      'Kelas XI',
      244,
      'Kisah pergulatan batin Hanafi dalam menghadapi benturan budaya Timur dan Barat serta pencarian jati diri bangsa.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      35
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
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      62
    ),

    -- 2. Bahasa & Literasi
    (
      'Cerdas Cergas Berbahasa dan Bersastra Indonesia Kelas X',
      'Fadillah Tri Aulia & Sefi Indra Gumilar',
      'Kemendikbudristek',
      2021,
      'bahasa-literasi',
      'Kelas X',
      248,
      'Buku teks utama Bahasa Indonesia Kurikulum Merdeka untuk melatih kemampuan menyimak, membaca kritis, dan menulis teks laporan observasi, anekdot, hingga puisi.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      54
    ),
    (
      'Cerdas Cergas Berbahasa dan Bersastra Indonesia Kelas XI',
      'Heny Marwati & K. Waskitaningtyas',
      'Kemendikbudristek',
      2021,
      'bahasa-literasi',
      'Kelas XI',
      232,
      'Pendalaman teks argumentasi, berita aktual, karya ilmiah, dan apresiasi drama serta puisi Indonesia modern.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      31
    ),
    (
      'Bahasa Inggris: Work in Progress Kelas X',
      'Budi Hermawan, Dwi Haryanti, Nining Suryaningsih',
      'Kemendikbudristek',
      2022,
      'bahasa-literasi',
      'Kelas X',
      208,
      'Pengembangan literasi Bahasa Inggris melalui teks deskriptif, recount, naratif, dan prosedur berbasis konteks kehidupan remaja.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      41
    ),

    -- 3. IPA & Sains
    (
      'Ilmu Pengetahuan Alam untuk SMA Kelas X',
      'Ayuk Ratna Puspaningsih, Elizabeth Tjahjadarmawan, Niken Resminingpuri Krisdianti',
      'Kemendikbudristek',
      2021,
      'ipa-sains',
      'Kelas X',
      264,
      'Membahas pengukuran, virus dan peranannya, kimia hijau, hukum dasar kimia, serta pemanasan global berbasis inkuiri ilmiah.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      58
    ),
    (
      'Biologi untuk SMA/MA Kelas XI',
      'Rini Solihat, Eris Rustandi, Wandi Herpiandi, Zamzam Nursani',
      'Kemendikbudristek',
      2022,
      'ipa-sains',
      'Kelas XI',
      280,
      'Mengulas struktur sel, transpor membran, jaringan tumbuhan, sistem gerak, sirkulasi, respirasi, dan pertahanan tubuh.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      29
    ),
    (
      'Fisika untuk SMA/MA Kelas XII',
      'Lia Laela Sarah & Irma Rahma Suwarma',
      'Kemendikbudristek',
      2022,
      'ipa-sains',
      'Kelas XII',
      256,
      'Membahas listrik statis, listrik dinamis, medan magnet, induksi elektromagnetik, fisika modern, dan teknologi digital.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      24
    ),

    -- 4. Matematika
    (
      'Matematika untuk SMA/SMK Kelas X',
      'Dicky Susanto, Theja Kurniawan, Savitri K. Sihombing',
      'Kemendikbudristek',
      2021,
      'matematika',
      'Kelas X',
      272,
      'Membahas eksponen, logaritma, barisan dan deret, vektor, trigonometri dasar, sistem persamaan linear, serta statistika.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      45
    ),
    (
      'Matematika Tingkat Lanjut SMA Kelas XI',
      'Al Azhari Masta, Yosep Dwi Kristanto, Muhammad Taqiyuddin',
      'Kemendikbudristek',
      2021,
      'matematika',
      'Kelas XI',
      288,
      'Pengayaan bilangan kompleks, polinomial, matriks, transformasi geometri, serta fungsi dan pemodelannya.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      22
    ),
    (
      'Matematika untuk SMA/SMK Kelas XII',
      'Mohammad Tohir, Ahmad Choirul Anam, Ibnu Taufiq',
      'Kemendikbudristek',
      2022,
      'matematika',
      'Kelas XII',
      224,
      'Membahas transformasi fungsi, busur dan juring lingkaran, kombinatorik, serta peluang kejadian majemuk.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      27
    ),

    -- 5. IPS & Sejarah
    (
      'Ilmu Pengetahuan Sosial untuk SMA Kelas X',
      'Sari Oktafiana, Efvinggo Fasya Jaya, M. Nursa''ban',
      'Kemendikbudristek',
      2021,
      'ips-sejarah',
      'Kelas X',
      312,
      'Integrasi kajian Sejarah, Sosiologi, Ekonomi, dan Geografi untuk memahami dinamika masyarakat dan lingkungan Indonesia.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      33
    ),
    (
      'Sejarah untuk SMA/SMK Kelas XI',
      'Martina Safitry, Indah Wahyu Puji Utami, Zein Ilyas',
      'Kemendikbudristek',
      2021,
      'ips-sejarah',
      'Kelas XI',
      216,
      'Mengulas kolonialisme, perlawanan bangsa Indonesia, pergerakan nasional, hingga pendudukan Jepang dan proklamasi kemerdekaan.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      39
    ),
    (
      'Ekonomi untuk SMA Kelas XII',
      'Aisyah Nurjanah & Yeni Fitriani',
      'Kemendikbudristek',
      2022,
      'ips-sejarah',
      'Kelas XII',
      208,
      'Membahas pertumbuhan dan pembangunan ekonomi, ekonomi internasional, APBN/APBD, serta akuntansi perusahaan.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      19
    ),

    -- 6. Teknologi & Informatika
    (
      'Informatika untuk SMA Kelas X',
      'Mushthofa, Wahyono, Auzi Asfarian, Dean Apriana Ramadhan',
      'Kemendikbudristek',
      2021,
      'teknologi-informatika',
      'Kelas X',
      264,
      'Pengantar berpikir komputasional, teknologi informasi, sistem komputer, jaringan internet, analisis data, dan algoritma bahasa C.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      51
    ),
    (
      'Informatika untuk SMA Kelas XI',
      'Auzi Asfarian, Adi Mulyanto, Budiman Putra',
      'Kemendikbudristek',
      2021,
      'teknologi-informatika',
      'Kelas XI',
      248,
      'Membahas strategi algoritmik dan pemrograman, berpikir kritis dampak sosial informatika, serta rekayasa perangkat lunak.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      28
    ),
    (
      'Literasi Digital & Keamanan Siber Pelajar',
      'Tim Pengembang Literasi Digital',
      'Kemendikbudristek',
      2023,
      'teknologi-informatika',
      'Semua',
      144,
      'Panduan praktis menjaga privasi data pribadi, mengenali hoaks, etika bermedia sosial, dan pemanfaatan AI secara bijak.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      44
    ),

    -- 7. Agama & Budi Pekerti
    (
      'Pendidikan Agama Islam dan Budi Pekerti Kelas X',
      'Ahmad Taufik & Nurwastuti Setyowati',
      'Kemendikbudristek',
      2021,
      'agama-budi-pekerti',
      'Kelas X',
      296,
      'Pembinaan akhlak mulia, etika pergaulan remaja, literasi keagamaan yang moderat, dan keteladanan dalam kehidupan bermasyarakat.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      37
    ),
    (
      'Pendidikan Pancasila untuk SMA/MA Kelas XI',
      'Tedi Kholiludin, Sri Untari, Abdurrachman',
      'Kemendikbudristek',
      2023,
      'agama-budi-pekerti',
      'Kelas XI',
      200,
      'Menghayati nilai-nilai Pancasila dalam kehidupan bernegara, demokrasi, hak asasi manusia, dan kebinekaan global.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      25
    ),
    (
      'Pendidikan Karakter & Etika Pelajar Nusantara',
      'Pusat Penguatan Karakter',
      'Kemendikbudristek',
      2022,
      'agama-budi-pekerti',
      'Semua',
      160,
      'Refleksi nilai gotong royong, integritas, kemandirian, dan toleransi sebagai pelajar Pancasila di era digital.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      30
    ),

    -- 8. Persiapan SNBT & Olimpiade
    (
      'Panduan Strategis Literasi & Penalaran SNBT',
      'Tim Pembina Akademik SMAN 1 Sumberasih',
      'Pustaka Smansasih',
      2025,
      'persiapan-snbt',
      'Kelas XII',
      180,
      'Kumpulan strategi membaca cepat, penalaran umum, pemahaman bacaan dan menulis, serta latihan soal terarah untuk persiapan SNBT.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      67
    ),
    (
      'Penalaran Matematika & Kuantitatif UTBK-SNBT',
      'Tim Olimpiade Matematika SMA',
      'Pustaka Smansasih',
      2025,
      'persiapan-snbt',
      'Kelas XII',
      196,
      'Kumpulan soal HOTS penalaran matematika kontekstual, aljabar, geometri, dan statistika beserta pembahasan langkah demi langkah.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      49
    ),
    (
      'Pembinaan Olimpiade Sains Nasional (OSN) Bidang Informatika & Sains',
      'Tim Pembina OSN Smansasih',
      'Pustaka Smansasih',
      2025,
      'persiapan-snbt',
      'Semua',
      210,
      'Materi dasar logika kombinatorika, pemecahan masalah algoritmik, serta metode riset ilmiah untuk persiapan OSN tingkat kabupaten hingga nasional.',
      'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      34
    )
) as v(judul, penulis, penerbit, tahun_terbit, kategori_slug, kelas_target, jumlah_halaman, sinopsis, pdf_url, total_dibaca)
join public.kategori k on k.slug = v.kategori_slug
where not exists (
  select 1 from public.buku b where b.judul = v.judul
);
