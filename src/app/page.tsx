import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookCopy,
  BookMarked,
  BookOpen,
  Compass,
  Layers,
  Newspaper,
  NotebookPen,
} from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { fetchAllKategori, fetchBukuCatalog } from "@/lib/queries/catalog";
import { BookCard } from "@/components/catalog/book-card";
import { CatalogSkeleton } from "@/components/catalog/catalog-skeleton";
import { LatestJournals } from "@/components/catalog/latest-journals";
import { QuickResumeBanner } from "@/components/catalog/quick-resume-banner";
import type {
  BukuKatalogItem,
  JurnalLiterasi,
  Kategori,
} from "@/types/database";

export const dynamic = "force-dynamic";

async function BerandaContent() {
  let latestBooks: BukuKatalogItem[] = [];
  let initialTotal = 0;
  let initialKategori: Kategori[] = [];
  let favoriteIds = new Set<string>();
  let latestJurnals: JurnalLiterasi[] = [];
  let totalJurnal = 0;

  try {
    const supabase = await createServerSupabaseClient();
    const [catalogRes, kategoriRes, favRes, jurnalRes] = await Promise.all([
      fetchBukuCatalog(supabase, { page: 1 }),
      fetchAllKategori(supabase),
      supabase
        .from("buku")
        .select("id")
        .eq("status", "tersedia")
        .gt("total_dibaca", 0)
        .order("total_dibaca", { ascending: false })
        .limit(5),
      supabase
        .from("jurnal_literasi")
        .select(
          "id, user_id, buku_id, judul_resensi, isi_resensi, kutipan_favorit, rating, status_verifikasi, catatan_guru, created_at, profiles:user_id(nama_lengkap, kelas), buku:buku_id(id, judul, penulis, cover_url)",
          { count: "exact" }
        )
        .eq("status_verifikasi", "disetujui")
        .order("created_at", { ascending: false })
        .limit(3),
    ]);
    latestBooks = catalogRes.items.slice(0, 6);
    initialTotal = catalogRes.total;
    initialKategori = kategoriRes;
    favoriteIds = new Set(
      ((favRes.data as { id: string }[] | null) ?? []).map((b) => b.id)
    );
    latestJurnals = (jurnalRes.data as unknown as JurnalLiterasi[]) ?? [];
    totalJurnal = jurnalRes.count ?? 0;
  } catch {
    // Tetap render halaman dengan state kosong jika env Supabase belum diisi saat build/preview
  }

  const layananList = [
    {
      href: "/koleksi?mode=digital",
      title: "Buku Digital (E-Book)",
      desc: "Baca koleksi buku pelajaran, sastra, dan referensi langsung dari perangkat Anda kapan saja.",
      icon: BookOpen,
      cardClass:
        "border-teal-200/80 bg-teal-50/60 hover:border-teal-300 dark:border-teal-900/70 dark:bg-teal-950/30 dark:hover:border-teal-700",
      iconWrapClass: "bg-teal-700 text-white",
      linkClass: "text-teal-800 dark:text-teal-300",
    },
    {
      href: "/koleksi?mode=fisik",
      title: "Buku Cetak Perpustakaan",
      desc: "Jelajahi daftar koleksi buku fisik yang tersedia di ruang perpustakaan sekolah.",
      icon: BookCopy,
      cardClass:
        "border-amber-200/80 bg-amber-50/60 hover:border-amber-300 dark:border-amber-900/70 dark:bg-amber-950/30 dark:hover:border-amber-700",
      iconWrapClass: "bg-amber-600 text-white",
      linkClass: "text-amber-800 dark:text-amber-300",
    },
    {
      href: "/koleksi?mode=majalah",
      title: "Majalah Sekolah",
      desc: "Nikmati edisi majalah literasi dan buletin karya siswa SMA Negeri 1 Sumberasih.",
      icon: Newspaper,
      cardClass:
        "border-indigo-200/80 bg-indigo-50/60 hover:border-indigo-300 dark:border-indigo-900/70 dark:bg-indigo-950/30 dark:hover:border-indigo-700",
      iconWrapClass: "bg-indigo-600 text-white",
      linkClass: "text-indigo-800 dark:text-indigo-300",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero Beranda Responsif */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-800 px-5 py-7 text-white shadow-sm sm:px-8 sm:py-10">
        <div className="relative z-10 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-teal-50">
              <Compass className="h-3.5 w-3.5 text-amber-300" />
              Gerakan Literasi Sekolah (GLS)
            </span>
            <h1 className="text-2xl leading-tight font-bold tracking-tight sm:text-3xl lg:text-4xl">
              Selamat Datang di GELIS SMA Negeri 1 Sumberasih
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-teal-50/95 sm:text-base">
              Platform perpustakaan digital untuk mendukung Gerakan Literasi
              Sekolah dengan memudahkan akses koleksi bacaan dan berbagi resensi
              bagi seluruh warga sekolah.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/koleksi"
                prefetch={false}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition-colors hover:bg-amber-300"
              >
                <BookOpen className="h-4 w-4" />
                Koleksi Buku
              </Link>
              <Link
                href="/tentang-gls"
                prefetch={false}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
              >
                Tentang Gelis
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur sm:p-4">
              <BookOpen className="mb-1.5 h-4 w-4 text-amber-300 sm:h-5 sm:w-5" />
              <p className="text-lg font-bold sm:text-2xl">{initialTotal}</p>
              <p className="text-[11px] text-teal-100 sm:text-xs">
                Koleksi Buku
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur sm:p-4">
              <Layers className="mb-1.5 h-4 w-4 text-amber-300 sm:h-5 sm:w-5" />
              <p className="text-lg font-bold sm:text-2xl">
                {initialKategori.length}
              </p>
              <p className="text-[11px] text-teal-100 sm:text-xs">
                Kategori Mapel
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur sm:p-4">
              <NotebookPen className="mb-1.5 h-4 w-4 text-amber-300 sm:h-5 sm:w-5" />
              <p className="text-lg font-bold sm:text-2xl">{totalJurnal}</p>
              <p className="text-[11px] text-teal-100 sm:text-xs">
                Jurnal Siswa
              </p>
            </div>
          </div>
        </div>
        <BookMarked className="pointer-events-none absolute -right-4 -bottom-4 h-36 w-36 text-white/10 sm:h-48 sm:w-48" />
      </section>

      <QuickResumeBanner />

      {/* Layanan Koleksi */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Jelajahi Layanan Perpustakaan
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {layananList.map(
            ({ href, title, desc, icon: Icon, cardClass, iconWrapClass, linkClass }) => (
              <Link
                key={href}
                href={href}
                prefetch={false}
                className={`group flex flex-col rounded-2xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-sm ${cardClass}`}
              >
                <div
                  className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl ${iconWrapClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {title}
                </h3>
                <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                  {desc}
                </p>
                <span
                  className={`mt-4 inline-flex items-center gap-1 text-xs font-semibold ${linkClass}`}
                >
                  Buka Koleksi
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            )
          )}
        </div>
      </section>

      {/* Pratinjau Koleksi Terbaru */}
      {latestBooks.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              <BookOpen className="h-5 w-5 text-teal-700 dark:text-teal-400" />
              Koleksi Terbaru
            </h2>
            <Link
              href="/koleksi"
              prefetch={false}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-teal-700 hover:underline sm:text-sm dark:text-teal-400"
            >
              Lihat Semua
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
            {latestBooks.map((buku, idx) => (
              <BookCard
                key={buku.id}
                buku={buku}
                priority={idx < 4}
                isFavorite={favoriteIds.has(buku.id)}
              />
            ))}
          </div>
        </section>
      )}

      <LatestJournals items={latestJurnals} />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<CatalogSkeleton count={6} />}>
      <BerandaContent />
    </Suspense>
  );
}
