import Link from "next/link";
import {
  BookOpenCheck,
  CheckCircle2,
  Compass,
  FileCheck2,
  ShieldCheck,
  Target,
} from "lucide-react";

export default function TentangGlsPage() {
  const tujuanList = [
    "Menumbuhkan budaya membaca dan menulis bagi seluruh siswa dan guru SMA Negeri 1 Sumberasih.",
    "Menyediakan akses koleksi buku digital pelajaran, sastra, dan referensi secara cepat dan fleksibel 24/7.",
    "Memantau progres membaca siswa secara terukur melalui target literasi semester dan lencana pencapaian.",
    "Melatih kemampuan berpikir kritis dan merangkum bacaan melalui Jurnal Literasi & Resensi.",
  ];

  const panduanList = [
    {
      step: "1. Masuk Akun Anggota",
      desc: "Gunakan akun siswa atau guru untuk membuka pembaca e-book, menyimpan bookmark, dan mencatat progres baca.",
    },
    {
      step: "2. Pilih & Baca Koleksi",
      desc: "Cari buku di Katalog berdasarkan kategori atau jenjang kelas. Posisi halaman terakhir tersimpan otomatis.",
    },
    {
      step: "3. Kelola Rak Bukuku",
      desc: "Kelompokkan bacaan pada status Ingin Dibaca, Sedang Dibaca, dan Selesai Dibaca.",
    },
    {
      step: "4. Tulis Jurnal Literasi",
      desc: "Setelah selesai membaca, tuliskan ringkasan atau kutipan favorit untuk diverifikasi oleh guru/pustakawan.",
    },
  ];

  const tataTertib = [
    "Gunakan koleksi e-book secara bijak hanya untuk keperluan pendidikan dan pengayaan literasi.",
    "Tulis resensi dan komentar dengan bahasa yang santun, jujur, serta bebas dari plagiarisme.",
    "Jaga kerahasiaan akun pribadi dan laporkan kendala akses koleksi kepada pustakawan sekolah.",
    "Untuk peminjaman buku cetak di perpustakaan fisik, patuhi jadwal pengembalian dan perpanjangan yang berlaku.",
  ];

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-800 px-6 py-8 text-white shadow-sm sm:px-8">
        <div className="max-w-3xl space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-50">
            <Compass className="h-3.5 w-3.5 text-amber-300" />
            Gerakan Literasi Sekolah (GLS)
          </span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Tentang GELIS SMA Negeri 1 Sumberasih
          </h1>
          <p className="text-sm leading-relaxed text-teal-50/90">
            GELIS adalah platform perpustakaan digital sekolah untuk mendukung
            Gerakan Literasi Sekolah dengan memudahkan akses koleksi bacaan,
            pemantauan progres, dan berbagi resensi bagi seluruh warga sekolah.
          </p>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
            <Target className="h-5 w-5 text-teal-700 dark:text-teal-400" />
            Tujuan Program GLS
          </h2>
          <ul className="mt-4 space-y-3">
            {tujuanList.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            Tata Tertib & Etika Literasi
          </h2>
          <ul className="mt-4 space-y-3">
            {tataTertib.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
              >
                <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
          <BookOpenCheck className="h-5 w-5 text-teal-700 dark:text-teal-400" />
          Panduan Singkat Penggunaan
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {panduanList.map((p) => (
            <div
              key={p.step}
              className="rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60"
            >
              <h3 className="text-sm font-bold text-teal-800 dark:text-teal-400">
                {p.step}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {p.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/"
            prefetch={false}
            className="rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Jelajahi Katalog Buku
          </Link>
          <Link
            href="/masuk"
            prefetch={false}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Masuk Akun Anggota
          </Link>
        </div>
      </section>
    </div>
  );
}
