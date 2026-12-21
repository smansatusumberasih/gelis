import { Suspense } from "react";
import { BookMarked, Sparkles } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  fetchAllKategori,
  fetchBukuCatalog,
  fetchPopularBuku,
} from "@/lib/queries/catalog";
import { CatalogClient } from "@/components/catalog/catalog-client";
import { CatalogSkeleton } from "@/components/catalog/catalog-skeleton";
import { PopularShelf } from "@/components/catalog/popular-shelf";
import { QuickResumeBanner } from "@/components/catalog/quick-resume-banner";
import type { BukuKatalogItem, Kategori } from "@/types/database";

export const dynamic = "force-dynamic";

async function KatalogContent() {
  let initialItems: BukuKatalogItem[] = [];
  let initialTotal = 0;
  let initialKategori: Kategori[] = [];
  let popularItems: BukuKatalogItem[] = [];

  try {
    const supabase = await createServerSupabaseClient();
    const [catalogRes, kategoriRes, popularRes] = await Promise.all([
      fetchBukuCatalog(supabase, { page: 1 }),
      fetchAllKategori(supabase),
      fetchPopularBuku(supabase, 6),
    ]);
    initialItems = catalogRes.items;
    initialTotal = catalogRes.total;
    initialKategori = kategoriRes;
    popularItems = popularRes;
  } catch {
    // Tetap render halaman dengan state kosong jika env Supabase belum diisi saat build/preview
  }

  return (
    <div className="space-y-6">
      <QuickResumeBanner />
      <PopularShelf items={popularItems} />
      <CatalogClient
        initialItems={initialItems}
        initialTotal={initialTotal}
        initialKategori={initialKategori}
      />
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="space-y-6">
      {/* Hero Ringkas */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-800 px-6 py-7 text-white shadow-sm sm:px-8">
        <div className="relative z-10 max-w-2xl space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-teal-50 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            Gerakan Literasi Sekolah — SMA Negeri 1 Sumberasih
          </span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Perpustakaan Digital GELIS
          </h1>
          <p className="text-sm leading-relaxed text-teal-50/90">
            Jelajahi koleksi e-book pelajaran dan bacaan fiksi, catat progres
            membaca, serta tulis jurnal literasimu kapan saja dari HP maupun
            laptop.
          </p>
        </div>
        <BookMarked className="pointer-events-none absolute -right-4 -bottom-4 h-36 w-36 text-white/10" />
      </section>

      <Suspense fallback={<CatalogSkeleton count={10} />}>
        <KatalogContent />
      </Suspense>
    </div>
  );
}
