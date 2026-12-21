import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const ROOT = process.cwd();
const COVERS_DIR = path.join(ROOT, "public", "covers");
const BOOKS_DIR = path.join(ROOT, "public", "books");

fs.mkdirSync(COVERS_DIR, { recursive: true });
fs.mkdirSync(BOOKS_DIR, { recursive: true });

/**
 * 12 Buku Digital Siap Baca (Lokal & Legal) untuk GELIS SMA Negeri 1 Sumberasih
 */
export const SEED_BOOKS = [
  // 1. Sastra & Fiksi (3 buku)
  {
    slug: "jejak-aksara-di-kaki-bromo",
    judul: "Jejak Aksara di Kaki Bromo",
    penulis: "Rarasati Putri",
    penerbit: "Pustaka Smansasih",
    tahun: 2024,
    isbn: "978-623-8101-01-4",
    kategoriSlug: "fiksi-sastra",
    kategoriLabel: "Sastra & Fiksi",
    kelasTarget: "Semua",
    jumlahHalaman: 5,
    gradFrom: "#0f766e",
    gradTo: "#134e4a",
    accent: "#fbbf24",
    sinopsis:
      "Kisah perjalanan dua sahabat SMA di Probolinggo yang menghidupkan kembali taman baca desa di lereng Gunung Bromo melalui kekuatan cerita dan gotong royong.",
    bab: [
      {
        judul: "Bab 1: Pagi di Perpustakaan Sekolah",
        isi: "Kabut tipis masih menyelimuti halaman SMA Negeri 1 Sumberasih ketika Arga dan Nisa membuka pintu ruang literasi. Di rak paling sudut, mereka menemukan kotak kayu berisi buku-buku sastra lama yang disumbangkan alumni puluhan tahun lalu. Dari lembar-lembar kertas yang menguning itu, lahir gagasan untuk mendigitalkan cerita rakyat setempat agar bisa dibaca siswa lintas generasi. Mereka percaya bahwa setiap kisah yang dirawat akan menumbuhkan empati dan keberanian bermimpi.",
      },
      {
        judul: "Bab 2: Membaca Desa, Menulis Harapan",
        isi: "Setiap Sabtu sore, Arga dan Nisa membawa tas berisi buku bacaan menuju balai dusun di kaki pegunungan. Awalnya hanya lima anak yang datang duduk melingkar. Namun setelah Nisa membacakan dongeng dengan ekspresif dan mengajak mereka menggambar tokoh favoritnya, jumlah peserta bertambah dua kali lipat. Membaca ternyata bukan kegiatan sunyi yang membosankan, melainkan ruang perjumpaan hangat antara imajinasi dan kehidupan nyata.",
      },
      {
        judul: "Bab 3: Aksara yang Tetap Menyala",
        isi: "Menjelang kelulusan, taman baca kecil itu telah memiliki ratusan koleksi dan puluhan penulis muda yang berani mengirimkan cerpen ke majalah dinding sekolah. Arga menyadari bahwa gerakan literasi tidak harus dimulai dari gedung megah. Cukup satu buku yang dibaca dengan hati terbuka, lalu dibagikan kepada teman di sebelah kita, maka jejak aksara akan terus menyala melampaui waktu.",
      },
    ],
  },
  {
    slug: "antologi-puisi-senja-probolinggo",
    judul: "Antologi Puisi Senja Probolinggo",
    penulis: "Tim Sastra Smansasih",
    penerbit: "Pustaka Smansasih",
    tahun: 2025,
    isbn: "978-623-8101-02-1",
    kategoriSlug: "fiksi-sastra",
    kategoriLabel: "Sastra & Fiksi",
    kelasTarget: "Semua",
    jumlahHalaman: 5,
    gradFrom: "#be123c",
    gradTo: "#881337",
    accent: "#fde047",
    sinopsis:
      "Kumpulan puisi karya pelajar tentang alam pesisir utara, angin gending, persahabatan di bangku sekolah, dan cita-cita generasi muda.",
    bab: [
      {
        judul: "Bagian 1: Angin Gending dan Halaman Sekolah",
        isi: "Puisi adalah cara paling jujur untuk merekam detik yang sering terlewat oleh kesibukan harian. Di bawah pohon trembesi halaman sekolah, angin gending berembus membawa aroma laut dan dedaunan kering. Para penulis muda belajar menangkap bunyi bel istirahat, tawa di koridor, hingga doa diam-diam sebelum ujian sebagai bait-bait yang sederhana namun menggetarkan rasa.",
      },
      {
        judul: "Bagian 2: Teknik Memilih Diksi dan Rima",
        isi: "Dalam menulis puisi modern, kekuatan utama bukan terletak pada kata-kata yang sulit dimengerti, melainkan pada ketepatan citraan. Gunakan panca indera saat menyusun larik: apa yang terlihat di warna senja, suara ombak yang terdengar dari kejauhan, atau rasa hangat secangkir teh selepas hujan. Diksi yang konkret membantu pembaca ikut masuk ke dalam suasana batin penyair.",
      },
      {
        judul: "Bagian 3: Menjadikan Puisi Suara Zaman",
        isi: "Setiap generasi memiliki kegelisahan dan harapannya masing-masing. Melalui antologi ini, siswa diajak untuk tidak ragu menuliskan kepedulian terhadap lingkungan, budaya daerah, serta semangat persaudaraan. Membaca dan menulis puisi melatih kepekaan bahasa sekaligus menjaga kelenturan nurani di tengah derasnya arus informasi digital.",
      },
    ],
  },
  {
    slug: "hikayat-penjaga-lentera-ilmu",
    judul: "Hikayat Penjaga Lentera Ilmu",
    penulis: "Bagus Prakoso",
    penerbit: "Balai Aksara Nusantara",
    tahun: 2023,
    isbn: "978-623-8101-03-8",
    kategoriSlug: "fiksi-sastra",
    kategoriLabel: "Sastra & Fiksi",
    kelasTarget: "Kelas X",
    jumlahHalaman: 5,
    gradFrom: "#0369a1",
    gradTo: "#0c4a6e",
    accent: "#5eead4",
    sinopsis:
      "Cerita inspiratif bertema petualangan pelajar dalam memecahkan teka-teki manuskrip kuno di perpustakaan tua yang mengajarkan nilai kejujuran dan ketekunan.",
    bab: [
      {
        judul: "Bab 1: Peta di Balik Sampul Kulit",
        isi: "Saat membantu pustakawan menata rak arsip lama, Tari menemukan selembar catatan lipat terselip di balik sampul buku sejarah maritim. Catatan itu memuat tiga petunjuk tentang ruang baca rahasia yang konon menyimpan koleksi buku langka milik pendiri sekolah. Rasa ingin tahu Tari membawanya pada petualangan intelektual yang menuntut ketelitian membaca setiap indeks dan katalog.",
      },
      {
        judul: "Bab 2: Ujian Ketelitian dan Kerja Sama",
        isi: "Petunjuk pertama mengarah pada daftar klasifikasi buku, sedangkan petunjuk kedua menuntut pemahaman tentang tahun terbit dan nama pengarang. Tari mengajak dua temannya untuk berbagi tugas mencatat dan memverifikasi sumber. Mereka belajar bahwa mencari ilmu yang benar membutuhkan verifikasi, kesabaran, dan kesediaan mendengar pendapat orang lain.",
      },
      {
        judul: "Bab 3: Lentera yang Sebenarnya",
        isi: "Di akhir pencarian, kotak kayu berukir itu tidak berisi emas atau permata, melainkan puluhan buku catatan riset siswa angkatan pertama lengkap dengan pesan: 'Ilmu adalah lentera; ia tidak pernah berkurang cahayanya saat dibagikan kepada sesama.' Sejak hari itu, Tari memahami makna sejati menjadi penjaga perpustakaan sekolah.",
      },
    ],
  },

  // 2. Sejarah & Kebangsaan (2 buku)
  {
    slug: "jejak-pergerakan-pemuda-nusantara",
    judul: "Jejak Pergerakan Pemuda Nusantara",
    penulis: "Drs. Hendra Wijaya",
    penerbit: "Cakrawala Sejarah",
    tahun: 2023,
    isbn: "978-623-8102-01-1",
    kategoriSlug: "ips-sejarah",
    kategoriLabel: "Sejarah & Kebangsaan",
    kelasTarget: "Kelas XI",
    jumlahHalaman: 5,
    gradFrom: "#b45309",
    gradTo: "#78350f",
    accent: "#fef08a",
    sinopsis:
      "Mengulas peran strategis pelajar dan organisasi pemuda sejak 1908 hingga Sumpah Pemuda 1928 dalam merajut persatuan bangsa Indonesia.",
    bab: [
      {
        judul: "Bab 1: Lahirnya Kesadaran Terpelajar",
        isi: "Awal abad ke-20 menandai pergeseran penting dalam perjuangan bangsa Indonesia. Kaum muda terpelajar mulai menyadari bahwa persatuan nasional jauh lebih kuat daripada perlawanan yang bersifat kedaerahan. Melalui surat kabar, perkumpulan diskusi, dan sekolah, gagasan tentang kemerdekaan dan martabat bangsa menyebar cepat ke berbagai wilayah Nusantara.",
      },
      {
        judul: "Bab 2: Kongres Pemuda dan Ikrar Satu Bangsa",
        isi: "Pada 28 Oktober 1928, wakil-wakil organisasi pemuda dari berbagai daerah berkumpul dan merumuskan Sumpah Pemuda. Pengakuan atas satu tanah air, satu bangsa, dan bahasa persatuan Bahasa Indonesia menjadi tonggak sejarah yang melampaui perbedaan suku dan agama. Para pemuda membuktikan bahwa dialog dan visi bersama mampu melahirkan fondasi negara modern.",
      },
      {
        judul: "Bab 3: Makna Kebangsaan bagi Pelajar Masa Kini",
        isi: "Di era digital, semangat pergerakan pemuda diterjemahkan melalui prestasi akademik, literasi informasi, serta kepedulian sosial di lingkungan sekitar. Pelajar SMA memegang peran penting dalam menjaga ruang publik tetap sehat, menolak perpecahan, dan berkontribusi nyata bagi kemajuan daerah serta bangsa Indonesia.",
      },
    ],
  },
  {
    slug: "wawasan-pancasila-dan-kewargaan-digital",
    judul: "Wawasan Pancasila dan Kewargaan Digital",
    penulis: "Siti Aminah, M.Pd.",
    penerbit: "Pustaka Civic Edu",
    tahun: 2024,
    isbn: "978-623-8102-02-8",
    kategoriSlug: "ips-sejarah",
    kategoriLabel: "Sejarah & Kebangsaan",
    kelasTarget: "Semua",
    jumlahHalaman: 5,
    gradFrom: "#dc2626",
    gradTo: "#7f1d1d",
    accent: "#fed7aa",
    sinopsis:
      "Panduan praktis mengamalkan nilai-nilai Pancasila, etika berinternet, serta sikap toleran di tengah masyarakat multikultural.",
    bab: [
      {
        judul: "Bab 1: Pancasila sebagai Kompas Moral",
        isi: "Pancasila bukan sekadar hafalan lima sila dalam upacara bendera, melainkan pedoman hidup sehari-hari. Nilai ketuhanan, kemanusiaan, persatuan, musyawarah, dan keadilan sosial harus tampak dalam cara siswa menghormati guru, menolong teman yang kesulitan, serta menjaga kebersihan fasilitas umum sekolah.",
      },
      {
        judul: "Bab 2: Etika Bermedia Sosial bagi Pelajar",
        isi: "Setiap komentar dan unggahan di media sosial mencerminkan karakter penggunanya. Sebagai warga digital yang bertanggung jawab, pelajar perlu membiasakan prinsip saring sebelum berbagi: periksa kebenaran sumber berita, hindari ujaran kebencian atau perundungan siber, dan hormati privasi orang lain.",
      },
      {
        judul: "Bab 3: Merawat Kebinekaan di Lingkungan Sekolah",
        isi: "Keberagaman latar belakang siswa merupakan kekayaan yang memperluas sudut pandang. Melalui diskusi kelas yang sehat dan kegiatan ekstrakurikuler yang inklusif, sekolah menjadi laboratorium demokrasi kecil tempat pelajar berlatih mendengar, berempati, dan mengambil keputusan bersama secara adil.",
      },
    ],
  },

  // 3. Sains & Teknologi (3 buku)
  {
    slug: "algoritma-dan-logika-pemrograman-dasar",
    judul: "Algoritma dan Logika Pemrograman Dasar",
    penulis: "Rizky Pratama, S.Kom.",
    penerbit: "Tekno Edukasi",
    tahun: 2024,
    isbn: "978-623-8103-01-8",
    kategoriSlug: "teknologi-informatika",
    kategoriLabel: "Sains & Teknologi",
    kelasTarget: "Kelas X",
    jumlahHalaman: 5,
    gradFrom: "#1d4ed8",
    gradTo: "#1e3a8a",
    accent: "#93c5fd",
    sinopsis:
      "Pengenalan berpikir komputasional, penyusunan diagram alir, struktur percabangan, perulangan, serta penerapan algoritma dalam kehidupan sehari-hari.",
    bab: [
      {
        judul: "Bab 1: Berpikir Komputasional",
        isi: "Berpikir komputasional adalah metode memecahkan masalah kompleks secara sistematis agar mudah dipahami manusia maupun komputer. Empat pilar utamanya meliputi dekomposisi (memecah masalah besar menjadi bagian kecil), pengenalan pola, abstraksi (menyaring informasi penting), dan perancangan algoritma langkah demi langkah.",
      },
      {
        judul: "Bab 2: Struktur Dasar Algoritma",
        isi: "Sebuah algoritma dibangun dari tiga struktur kendali utama: urutan (sequence), percabangan (selection seperti if-else), dan perulangan (iteration seperti for dan while). Dengan menguasai ketiga pola ini, siswa dapat merancang solusi untuk berbagai persoalan, mulai dari menghitung rata-rata nilai rapor hingga menyusun sistem pencarian katalog buku.",
      },
      {
        judul: "Bab 3: Dari Pseudocode ke Kode Nyata",
        isi: "Sebelum menulis kode dalam bahasa pemrograman tertentu, biasakan menuliskan logika dalam bentuk pseudocode atau diagram alir. Cara ini membantu menemukan kesalahan logika lebih awal. Konsistensi berlatih menyelesaikan soal-soal kecil setiap hari akan membentuk pola pikir analitis yang sangat berguna di masa depan.",
      },
    ],
  },
  {
    slug: "ekosistem-hijau-dan-transisi-energi",
    judul: "Ekosistem Hijau dan Transisi Energi",
    penulis: "Dr. Lestari Handayani",
    penerbit: "Sains Nusantara",
    tahun: 2024,
    isbn: "978-623-8103-02-5",
    kategoriSlug: "ipa-sains",
    kategoriLabel: "Sains & Teknologi",
    kelasTarget: "Kelas XI",
    jumlahHalaman: 5,
    gradFrom: "#059669",
    gradTo: "#064e3b",
    accent: "#a7f3d0",
    sinopsis:
      "Membahas prinsip fisika dan biologi di balik energi surya, angin, pengelolaan sampah sekolah, dan mitigasi perubahan iklim global.",
    bab: [
      {
        judul: "Bab 1: Mengapa Transisi Energi Mendesak?",
        isi: "Pembakaran bahan bakar fosil secara besar-besaran meningkatkan konsentrasi gas rumah kaca di atmosfer, yang memicu kenaikan suhu rata-rata bumi dan cuaca ekstrem. Transisi menuju energi terbarukan seperti tenaga surya, angin, dan mikrohidro menjadi langkah ilmiah penting untuk menjaga keseimbangan ekosistem bagi generasi mendatang.",
      },
      {
        judul: "Bab 2: Cara Kerja Panel Surya dan Efisiensi",
        isi: "Panel surya memanfaatkan efek fotovoltaik, yakni proses ketika foton dari cahaya matahari membebaskan elektron pada material semikonduktor silikon sehingga menghasilkan arus listrik searah. Di wilayah tropis seperti Indonesia yang kaya sinar matahari sepanjang tahun, pemanfaatan energi surya di atap gedung sekolah sangat potensial.",
      },
      {
        judul: "Bab 3: Aksi Nyata Sekolah Ramah Lingkungan",
        isi: "Perubahan besar dimulai dari kebiasaan harian di sekolah: mematikan lampu dan pendingin ruangan saat kelas kosong, memilah sampah organik untuk kompos, serta mengurangi penggunaan plastik sekali pakai. Sains mengajarkan kita memahami alam agar kita mampu merawatnya dengan bijaksana.",
      },
    ],
  },
  {
    slug: "mengenal-kecerdasan-buatan-secara-bijak",
    judul: "Mengenal Kecerdasan Buatan Secara Bijak",
    penulis: "Fajar Nugroho, M.T.",
    penerbit: "Tekno Edukasi",
    tahun: 2025,
    isbn: "978-623-8103-03-2",
    kategoriSlug: "teknologi-informatika",
    kategoriLabel: "Sains & Teknologi",
    kelasTarget: "Semua",
    jumlahHalaman: 5,
    gradFrom: "#4338ca",
    gradTo: "#312e81",
    accent: "#c4b5fd",
    sinopsis:
      "Penjelasan mudah mengenai cara kerja machine learning, kecerdasan buatan generatif, serta etika akademik penggunaannya bagi pelajar SMA.",
    bab: [
      {
        judul: "Bab 1: Apa Itu Kecerdasan Buatan?",
        isi: "Kecerdasan buatan (Artificial Intelligence/AI) adalah bidang ilmu komputer yang merancang sistem agar mampu mengenali pola, memprediksi, dan membantu pengambilan keputusan berdasarkan data. Dalam kehidupan sehari-hari, AI hadir pada sistem rekomendasi video, penerjemah bahasa otomatis, hingga pendeteksi penyakit pada citra medis.",
      },
      {
        judul: "Bab 2: Cara Kerja Model Bahasa dan Batasannya",
        isi: "AI generatif belajar memprediksi kata atau informasi berikutnya berdasarkan miliaran teks latih. Namun, AI tidak memiliki kesadaran atau pemahaman kebenaran mutlak. Terkadang sistem dapat menghasilkan jawaban yang terdengar meyakinkan padahal keliru. Oleh karena itu, kemampuan membaca kritis dan verifikasi fakta tetap menjadi kunci utama.",
      },
      {
        judul: "Bab 3: Etika Belajar dengan Bantuan AI",
        isi: "Gunakan teknologi sebagai mitra belajar untuk memahami konsep sulit, bukan untuk menyalin tugas secara instan. Ketika siswa jujur mencantumkan sumber, tetap melatih daya pikir mandiri, dan memverifikasi referensi ilmiah, teknologi akan menjadi penguat kecerdasan manusia, bukan penggantinya.",
      },
    ],
  },

  // 4. Pengembangan Diri & Motivasi (2 buku)
  {
    slug: "kebiasaan-kecil-prestasi-besar",
    judul: "Kebiasaan Kecil Prestasi Besar",
    penulis: "Nadia Kusuma",
    penerbit: "Inspirasi Pelajar",
    tahun: 2024,
    isbn: "978-623-8104-01-5",
    kategoriSlug: "pengembangan-diri",
    kategoriLabel: "Pengembangan Diri & Motivasi",
    kelasTarget: "Semua",
    jumlahHalaman: 5,
    gradFrom: "#d97706",
    gradTo: "#92400e",
    accent: "#fef3c7",
    sinopsis:
      "Strategi membangun konsistensi belajar 15 menit per hari, mengelola rasa malas, dan merancang target pribadi pelajar SMA.",
    bab: [
      {
        judul: "Bab 1: Kekuatan Konsistensi Harian",
        isi: "Banyak pelajar menunda belajar karena membayangkan target yang terlalu berat sekaligus. Padahal, kemajuan jangka panjang lahir dari kebiasaan kecil yang diulang setiap hari. Membaca 10 halaman buku atau mengerjakan 5 soal latihan secara rutin jauh lebih efektif daripada belajar semalam suntuk menjelang ujian.",
      },
      {
        judul: "Bab 2: Mengatur Lingkungan Bebas Distraksi",
        isi: "Konsentrasi sering terpecah oleh notifikasi gawai. Cobalah teknik sederhana: letakkan ponsel di mode senyap saat sesi belajar 25 menit, siapkan meja yang rapi, dan tentukan satu tujuan spesifik sebelum mulai. Lingkungan yang tertata mengurangi hambatan mental untuk memulai pekerjaan.",
      },
      {
        judul: "Bab 3: Merayakan Proses, Bukan Hanya Nilai",
        isi: "Kegagalan dalam satu ulangan bukanlah akhir perjalanan, melainkan umpan balik untuk memperbaiki metode belajar. Catat perkembangan kecil setiap minggu di jurnal pribadi. Ketika kamu menghargai proses bertumbuh, motivasi akan muncul secara alami dari dalam diri.",
      },
    ],
  },
  {
    slug: "manajemen-waktu-dan-kesehatan-mental-remaja",
    judul: "Manajemen Waktu dan Kesehatan Mental Remaja",
    penulis: "Dr. Ratna Sari, M.Psi.",
    penerbit: "Inspirasi Pelajar",
    tahun: 2025,
    isbn: "978-623-8104-02-2",
    kategoriSlug: "pengembangan-diri",
    kategoriLabel: "Pengembangan Diri & Motivasi",
    kelasTarget: "Semua",
    jumlahHalaman: 5,
    gradFrom: "#7c3aed",
    gradTo: "#4c1d95",
    accent: "#ddd6fe",
    sinopsis:
      "Panduan menyeimbangkan tugas sekolah, kegiatan organisasi, waktu istirahat, dan pengelolaan stres secara sehat bagi siswa SMA.",
    bab: [
      {
        judul: "Bab 1: Membedakan Penting dan Mendesak",
        isi: "Pelajar aktif sering merasa kewalahan karena semua kegiatan tampak mendesak. Gunakan matriks prioritas sederhana: selesaikan tugas penting yang mendekati tenggat lebih dahulu, jadwalkan waktu khusus untuk persiapan proyek jangka panjang, dan kurangi aktivitas yang hanya menghabiskan waktu tanpa manfaat.",
      },
      {
        judul: "Bab 2: Menjaga Tidur dan Keseimbangan Emosi",
        isi: "Kurang tidur menurunkan daya ingat, fokus, dan kestabilan emosi. Remaja membutuhkan waktu tidur yang cukup agar otak dapat mengonsolidasikan materi pelajaran yang dipelajari sepanjang hari. Jangan mengorbankan jam istirahat secara terus-menerus demi menunda pekerjaan.",
      },
      {
        judul: "Bab 3: Berani Bercerita dan Meminta Dukungan",
        isi: "Kesehatan mental sama pentingnya dengan kesehatan fisik. Saat beban pikiran terasa berat, berbicaralah dengan orang tua, teman tepercaya, atau guru Bimbingan Konseling (BK) di sekolah. Meminta bantuan bukanlah tanda kelemahan, melainkan langkah bijak untuk menjaga diri tetap tangguh.",
      },
    ],
  },

  // 5. Referensi & Keterampilan Belajar (2 buku)
  {
    slug: "teknik-membaca-kritis-dan-mencatat-efektif",
    judul: "Teknik Membaca Kritis dan Mencatat Efektif",
    penulis: "Prof. Bambang Suryadi",
    penerbit: "Akademika Belajar",
    tahun: 2023,
    isbn: "978-623-8105-01-2",
    kategoriSlug: "referensi-belajar",
    kategoriLabel: "Referensi & Keterampilan Belajar",
    kelasTarget: "Semua",
    jumlahHalaman: 5,
    gradFrom: "#0284c7",
    gradTo: "#075985",
    accent: "#bae6fd",
    sinopsis:
      "Menguasai metode SQ3R, teknik mencatat Cornell, dan pemetaan pikiran (mind mapping) untuk memahami buku pelajaran lebih cepat.",
    bab: [
      {
        judul: "Bab 1: Membaca Aktif dengan Metode SQ3R",
        isi: "Metode SQ3R (Survey, Question, Read, Recite, Review) membantu siswa membaca buku teks secara terarah. Mulailah dengan memindai judul bab dan ringkasan (Survey), ubah subjudul menjadi pertanyaan (Question), baca untuk mencari jawaban (Read), ungkapkan kembali dengan kata sendiri (Recite), lalu ulangi inti materi secara berkala (Review).",
      },
      {
        judul: "Bab 2: Teknik Mencatat Cornell dan Mind Map",
        isi: "Dalam metode Cornell, bagi halaman catatan menjadi tiga bagian: kolom kata kunci di kiri, catatan utama di kanan, dan ringkasan singkat di bagian bawah. Sementara itu, peta pikiran (mind map) sangat efektif untuk melihat hubungan antar konsep pada mata pelajaran Biologi, Sejarah, maupun Ekonomi.",
      },
      {
        judul: "Bab 3: Menguji Pemahaman Sebelum Ujian",
        isi: "Cara terbaik memastikan kita benar-benar paham adalah mencoba menjelaskan materi tersebut kepada teman sebangku tanpa melihat buku. Teknik ini segera menunjukkan bagian mana yang sudah dikuasai dan bagian mana yang masih perlu diperdalam kembali.",
      },
    ],
  },
  {
    slug: "panduan-riset-mini-dan-menulis-karya-ilmiah",
    judul: "Panduan Riset Mini dan Menulis Karya Ilmiah",
    penulis: "Dr. Eko Prasetyo",
    penerbit: "Akademika Belajar",
    tahun: 2024,
    isbn: "978-623-8105-02-9",
    kategoriSlug: "referensi-belajar",
    kategoriLabel: "Referensi & Keterampilan Belajar",
    kelasTarget: "Kelas XII",
    jumlahHalaman: 5,
    gradFrom: "#334155",
    gradTo: "#0f172a",
    accent: "#38bdf8",
    sinopsis:
      "Langkah praktis merumuskan masalah penelitian, mencari referensi kredibel, menyusun kutipan bebas plagiarisme, dan menulis makalah ilmiah SMA.",
    bab: [
      {
        judul: "Bab 1: Merumuskan Masalah Penelitian",
        isi: "Penelitian ilmiah yang baik selalu berawal dari rasa ingin tahu terhadap fenomena nyata di sekitar kita. Pilih topik yang spesifik, terukur, dan dapat diamati dalam waktu yang tersedia. Rumuskan pertanyaan penelitian secara jelas agar proses pengumpulan data tetap fokus dan tidak melebar.",
      },
      {
        judul: "Bab 2: Memilih Referensi dan Menghindari Plagiarisme",
        isi: "Pastikan sumber pustaka berasal dari buku teks, jurnal ilmiah, atau lembaga resmi yang kredibel. Saat mengutip gagasan penulis lain, lakukan parafrasa dengan bahasa sendiri dan cantumkan sumber rujukan secara konsisten. Kejujuran akademik adalah fondasi utama integritas seorang pelajar.",
      },
      {
        judul: "Bab 3: Menyusun Kesimpulan Berbasis Data",
        isi: "Kesimpulan karya ilmiah harus menjawab rumusan masalah berdasarkan bukti dan data yang telah dianalisis, bukan sekadar opini pribadi. Sajikan tabel atau grafik secara rapi, lalu tutup dengan saran praktis yang dapat ditindaklanjuti oleh peneliti atau pembaca berikutnya.",
      },
    ],
  },
];

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapTextLines(text, maxCharsPerLine) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= maxCharsPerLine) {
      current = (current + " " + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function generateCoverSvg(book) {
  const titleLines = wrapTextLines(book.judul, 18).slice(0, 4);
  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="36" y="${210 + idx * 38}" font-family="system-ui, -apple-system, sans-serif" font-size="28" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`
    )
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" width="400" height="600">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${book.gradFrom}"/>
      <stop offset="100%" stop-color="${book.gradTo}"/>
    </linearGradient>
  </defs>
  <rect width="400" height="600" rx="18" fill="url(#bg)"/>
  <circle cx="350" cy="80" r="90" fill="#ffffff" opacity="0.07"/>
  <circle cx="50" cy="520" r="110" fill="#ffffff" opacity="0.06"/>
  <rect x="36" y="42" width="12" height="516" rx="6" fill="${book.accent}" opacity="0.85"/>
  <rect x="64" y="44" width="210" height="28" rx="14" fill="#ffffff" opacity="0.18"/>
  <text x="78" y="63" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" fill="#ffffff">${escapeXml(book.kategoriLabel.toUpperCase())}</text>
  <g transform="translate(28, 0)">
    ${titleSvg}
  </g>
  <line x1="64" y1="395" x2="160" y2="395" stroke="${book.accent}" stroke-width="4" stroke-linecap="round"/>
  <text x="64" y="430" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="600" fill="#f8fafc" opacity="0.95">${escapeXml(book.penulis)}</text>
  <text x="64" y="454" font-family="system-ui, -apple-system, sans-serif" font-size="12" fill="#e2e8f0" opacity="0.85">${escapeXml(book.penerbit)} (${book.tahun})</text>
  <rect x="64" y="512" width="272" height="36" rx="10" fill="#0f172a" opacity="0.35"/>
  <text x="200" y="535" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" fill="#ffffff">GELIS - SMAN 1 Sumberasih</text>
</svg>
`;
}

function hexToRgb01(hex) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

async function generateBookPdf(book) {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(book.judul);
  pdfDoc.setAuthor(book.penulis);
  pdfDoc.setSubject(book.kategoriLabel);
  pdfDoc.setCreator("GELIS SMA NEGERI 1 SUMBERASIH");

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const primaryColor = hexToRgb01(book.gradFrom);
  const darkText = rgb(0.1, 0.14, 0.2);
  const mutedText = rgb(0.38, 0.44, 0.52);

  // Halaman 1: Sampul & Identitas Buku
  const p1 = pdfDoc.addPage([595, 842]);
  p1.drawRectangle({ x: 0, y: 580, width: 595, height: 262, color: primaryColor });
  p1.drawText("GELIS - GERAKAN LITERASI SEKOLAH", {
    x: 56,
    y: 790,
    size: 11,
    font: fontBold,
    color: rgb(0.95, 0.98, 1),
  });
  p1.drawText("SMA NEGERI 1 SUMBERASIH", {
    x: 56,
    y: 772,
    size: 10,
    font: fontRegular,
    color: rgb(0.85, 0.94, 0.93),
  });

  const titleLines = wrapTextLines(book.judul, 30);
  titleLines.forEach((line, idx) => {
    p1.drawText(line, {
      x: 56,
      y: 705 - idx * 32,
      size: 24,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
  });

  p1.drawText(`Kategori: ${book.kategoriLabel} | Target: ${book.kelasTarget}`, {
    x: 56,
    y: 525,
    size: 12,
    font: fontBold,
    color: primaryColor,
  });
  p1.drawText(`Penulis  : ${book.penulis}`, {
    x: 56,
    y: 490,
    size: 12,
    font: fontRegular,
    color: darkText,
  });
  p1.drawText(`Penerbit : ${book.penerbit} (${book.tahun})`, {
    x: 56,
    y: 468,
    size: 12,
    font: fontRegular,
    color: darkText,
  });
  p1.drawText(`ISBN     : ${book.isbn}`, {
    x: 56,
    y: 446,
    size: 12,
    font: fontRegular,
    color: darkText,
  });

  p1.drawText("Sinopsis:", {
    x: 56,
    y: 395,
    size: 13,
    font: fontBold,
    color: darkText,
  });
  const sinopsisLines = wrapTextLines(book.sinopsis, 72);
  sinopsisLines.forEach((line, idx) => {
    p1.drawText(line, {
      x: 56,
      y: 372 - idx * 20,
      size: 11,
      font: fontRegular,
      color: mutedText,
    });
  });

  p1.drawText("Halaman 1 dari 5", {
    x: 255,
    y: 42,
    size: 10,
    font: fontRegular,
    color: mutedText,
  });

  // Halaman 2: Kata Pengantar & Daftar Isi
  const p2 = pdfDoc.addPage([595, 842]);
  p2.drawText("Kata Pengantar", {
    x: 56,
    y: 770,
    size: 18,
    font: fontBold,
    color: primaryColor,
  });
  const pengantar =
    "Puji syukur ke hadirat Tuhan Yang Maha Esa atas tersusunnya bahan bacaan digital ini untuk mendukung program Gerakan Literasi Sekolah (GELIS) di SMA Negeri 1 Sumberasih. Bacaan ini disusun secara ringkas dan terstruktur agar mudah dipelajari siswa kapan saja melalui perangkat ponsel maupun komputer.";
  wrapTextLines(pengantar, 74).forEach((line, idx) => {
    p2.drawText(line, {
      x: 56,
      y: 735 - idx * 20,
      size: 11.5,
      font: fontRegular,
      color: darkText,
    });
  });

  p2.drawText("Daftar Isi", {
    x: 56,
    y: 590,
    size: 16,
    font: fontBold,
    color: primaryColor,
  });
  const toc = [
    "Halaman 1 ... Sampul & Identitas Buku",
    "Halaman 2 ... Kata Pengantar & Daftar Isi",
    ...book.bab.map((b, i) => `Halaman ${i + 3} ... ${b.judul}`),
  ];
  toc.forEach((row, idx) => {
    p2.drawText(row, {
      x: 56,
      y: 555 - idx * 26,
      size: 11.5,
      font: fontRegular,
      color: darkText,
    });
  });

  p2.drawText("Halaman 2 dari 5", {
    x: 255,
    y: 42,
    size: 10,
    font: fontRegular,
    color: mutedText,
  });

  // Halaman 3 - 5: Isi Bacaan Edukatif
  book.bab.forEach((bab, idx) => {
    const pageNum = idx + 3;
    const p = pdfDoc.addPage([595, 842]);
    p.drawText(`${book.judul} - GELIS SMAN 1 Sumberasih`, {
      x: 56,
      y: 800,
      size: 9.5,
      font: fontRegular,
      color: mutedText,
    });
    p.drawText(bab.judul, {
      x: 56,
      y: 748,
      size: 17,
      font: fontBold,
      color: primaryColor,
    });

    const bodyLines = wrapTextLines(bab.isi, 72);
    bodyLines.forEach((line, lineIdx) => {
      p.drawText(line, {
        x: 56,
        y: 708 - lineIdx * 22,
        size: 12,
        font: fontRegular,
        color: darkText,
      });
    });

    p.drawText(
      "Tips Literasi: Catat poin penting dari bab ini ke dalam Jurnal Literasi GELIS.",
      {
        x: 56,
        y: 120,
        size: 10.5,
        font: fontBold,
        color: primaryColor,
      }
    );

    p.drawText(`Halaman ${pageNum} dari 5`, {
      x: 255,
      y: 42,
      size: 10,
      font: fontRegular,
      color: mutedText,
    });
  });

  return pdfDoc.save();
}

async function main() {
  let totalCoverBytes = 0;
  let totalPdfBytes = 0;

  for (const book of SEED_BOOKS) {
    const coverPath = path.join(COVERS_DIR, `${book.slug}.svg`);
    const svg = generateCoverSvg(book);
    fs.writeFileSync(coverPath, svg, "utf8");
    totalCoverBytes += Buffer.byteLength(svg, "utf8");

    const pdfPath = path.join(BOOKS_DIR, `${book.slug}.pdf`);
    const pdfBytes = await generateBookPdf(book);
    fs.writeFileSync(pdfPath, pdfBytes);
    totalPdfBytes += pdfBytes.length;
  }

  console.log(
    `Berhasil membuat ${SEED_BOOKS.length} cover SVG (${(totalCoverBytes / 1024).toFixed(1)} KB) dan ${SEED_BOOKS.length} file PDF (${(totalPdfBytes / 1024).toFixed(1)} KB).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
