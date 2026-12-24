import { Suspense } from "react";
import { BookOpen } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { fetchAllKategori, fetchBukuCatalog } from "@/lib/queries/catalog";
import { CatalogClient } from "@/components/catalog/catalog-client";
import { CatalogSkeleton } from "@/components/catalog/catalog-skeleton";
import type { BukuKatalogItem, Kategori } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Koleksi Buku",
  description:
    "Jelajahi koleksi buku digital (e-book), buku cetak, dan majalah sekolah GELIS SMA Negeri 1 Sumberasih.",
};

type CatalogMode = "digital" | "fisik" | "majalah";

function parseMode(value?: string): CatalogMode {
  if (value === "fisik" || value === "majalah") return value;
  return "digital";
}

async function KoleksiContent({ mode }: { mode: CatalogMode }) {
  let initialItems: BukuKatalogItem[] = [];
  let initialTotal = 0;
  let initialKategori: Kategori[] = [];
  let favoriteIds: string[] = [];

  try {
    const supabase = await createServerSupabaseClient();
    const [catalogRes, kategoriRes, favRes] = await Promise.all([
      fetchBukuCatalog(supabase, { page: 1 }),
      fetchAllKategori(supabase),
      supabase
        .from("buku")
        .select("id")
        .eq("status", "tersedia")
        .gt("total_dibaca", 0)
        .order("total_dibaca", { ascending: false })
        .limit(5),
    ]);
    initialItems = catalogRes.items;
    initialTotal = catalogRes.total;
    initialKategori = kategoriRes;
    favoriteIds = ((favRes.data as { id: string }[] | null) ?? []).map(
      (b) => b.id
    );
  } catch {
    // Tetap render halaman dengan state kosong jika env Supabase belum diisi saat build/preview
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white px-5 py-5 shadow-xs sm:px-7 sm:py-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
              <BookOpen className="h-6 w-6 text-teal-700 dark:text-teal-400" />
              Koleksi Buku
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              Temukan buku digital, buku cetak perpustakaan, dan majalah sekolah
              SMA Negeri 1 Sumberasih.
            </p>
          </div>
          <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
            {initialTotal} koleksi digital tersedia
          </div>
        </div>
      </section>

      <CatalogClient
        initialItems={initialItems}
        initialTotal={initialTotal}
        initialKategori={initialKategori}
        favoriteIds={favoriteIds}
        initialMode={mode}
      />
    </div>
  );
}

export default async function KoleksiPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const mode = parseMode(params?.mode);

  return (
    <Suspense fallback={<CatalogSkeleton count={10} />}>
      <KoleksiContent mode={mode} />
    </Suspense>
  );
}
