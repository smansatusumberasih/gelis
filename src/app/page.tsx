import Link from "next/link";
import { Suspense } from "react";
import {
  BookMarked,
  BookOpen,
  Flame,
  Layers,
  NotebookPen,
} from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  BUKU_KATALOG_COLUMNS,
  fetchAllKategori,
  fetchBukuCatalog,
} from "@/lib/queries/catalog";
import { BookCard } from "@/components/catalog/book-card";
import { CatalogClient } from "@/components/catalog/catalog-client";
import { CatalogSkeleton } from "@/components/catalog/catalog-skeleton";
import { LatestJournals } from "@/components/catalog/latest-journals";
import { QuickResumeBanner } from "@/components/catalog/quick-resume-banner";
import type {
  BukuKatalogItem,
  JurnalLiterasi,
  Kategori,
} from "@/types/database";

export const dynamic = "force-dynamic";

async function KatalogContent() {
  let initialItems: BukuKatalogItem[] = [];
  let initialTotal = 0;
  let initialKategori: Kategori[] = [];
  let favoriteBooks: BukuKatalogItem[] = [];
  let latestJurnals: JurnalLiterasi[] = [];
  let totalJurnal = 0;
  let isLoggedIn = false;

  try {
    const supabase = await createServerSupabaseClient();
    const [catalogRes, kategoriRes, favRes, jurnalRes, userRes] =
      await Promise.all([
        fetchBukuCatalog(supabase, { page: 1 }),
        fetchAllKategori(supabase),
        supabase
          .from("buku")
          .select(BUKU_KATALOG_COLUMNS)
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
        supabase.auth.getUser(),
      ]);
    initialItems = catalogRes.items;
    initialTotal = catalogRes.total;
    initialKategori = kategoriRes;
    favoriteBooks = (favRes.data as unknown as BukuKatalogItem[]) ?? [];
    latestJurnals = (jurnalRes.data as unknown as JurnalLiterasi[]) ?? [];
    totalJurnal = jurnalRes.count ?? 0;
    isLoggedIn = Boolean(userRes.data.user);
  } catch {
    // Tetap render halaman dengan state kosong jika env Supabase belum diisi saat build/preview
  }

  return (
    <div className="space-y-7">
      {/* Hero Modern dengan Statistik Ringkas */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-800 px-6 py-7 text-white shadow-sm sm:px-8">
        <div className="relative z-10 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div className="space-y-3">
            <p className="max-w-xl text-base leading-relaxed font-medium text-teal-50/95 sm:text-lg">
              Platform perpustakaan digital untuk mendukung Gerakan Literasi
              Sekolah dengan memudahkan akses koleksi bacaan dan berbagi resensi
              bagi seluruh warga sekolah.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href="/jurnal"
                prefetch={false}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-teal-800 shadow-xs hover:bg-teal-50"
              >
                <NotebookPen className="h-3.5 w-3.5" />
                Baca Jurnal Siswa
              </Link>
              {!isLoggedIn && (
                <Link
                  href="/masuk"
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur hover:bg-white/20"
                >
                  Masuk Anggota
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur">
              <BookOpen className="mb-1.5 h-4 w-4 text-amber-300" />
              <p className="text-xl font-bold">{initialTotal}</p>
              <p className="text-[11px] text-teal-100">Koleksi Buku</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur">
              <Layers className="mb-1.5 h-4 w-4 text-amber-300" />
              <p className="text-xl font-bold">{initialKategori.length}</p>
              <p className="text-[11px] text-teal-100">Kategori Mapel</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur">
              <NotebookPen className="mb-1.5 h-4 w-4 text-amber-300" />
              <p className="text-xl font-bold">{totalJurnal}</p>
              <p className="text-[11px] text-teal-100">Jurnal Siswa</p>
            </div>
          </div>
        </div>
        <BookMarked className="pointer-events-none absolute -right-4 -bottom-4 h-36 w-36 text-white/10" />
      </section>

      <QuickResumeBanner />

      {favoriteBooks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              <Flame className="h-5 w-5 text-amber-500" />
              Buku Favorit &amp; Sering Dibaca
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Berdasarkan jumlah pembaca terbanyak
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {favoriteBooks.map((book) => (
              <BookCard key={book.id} buku={book} isFavorite />
            ))}
          </div>
        </section>
      )}

      <CatalogClient
        initialItems={initialItems}
        initialTotal={initialTotal}
        initialKategori={initialKategori}
        favoriteIds={favoriteBooks.map((b) => b.id)}
      />
      <LatestJournals items={latestJurnals} />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<CatalogSkeleton count={10} />}>
      <KatalogContent />
    </Suspense>
  );
}
