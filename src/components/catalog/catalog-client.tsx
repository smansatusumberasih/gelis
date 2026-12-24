"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import {
  BookCopy,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Newspaper,
  Search,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CATALOG_PAGE_SIZE,
  fetchAllKategori,
  fetchBukuCatalog,
} from "@/lib/queries/catalog";
import { getMasterCache, setMasterCache } from "@/lib/cache/local-master";
import { useDebounce } from "@/lib/hooks/use-debounce";
import type { BukuKatalogItem, Kategori } from "@/types/database";
import { BookCard } from "./book-card";
import { CatalogSkeleton } from "./catalog-skeleton";
import { PhysicalCatalogSection } from "./physical-catalog-section";
import { MagazineCatalogSection } from "./magazine-catalog-section";

interface CatalogClientProps {
  initialItems: BukuKatalogItem[];
  initialTotal: number;
  initialKategori: Kategori[];
  favoriteIds?: string[];
  initialMode?: "digital" | "fisik" | "majalah";
}

export function CatalogClient({
  initialItems,
  initialTotal,
  initialKategori,
  favoriteIds = [],
  initialMode = "digital",
}: CatalogClientProps) {
  const favoriteSet = new Set(favoriteIds);
  const [catalogMode, setCatalogMode] = useState<"digital" | "fisik" | "majalah">(initialMode);
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 350);
  const [selectedKategori, setSelectedKategori] = useState("semua");
  const [selectedKelas, setSelectedKelas] = useState("Semua");
  const [page, setPage] = useState(1);
  const [kategoriList, setKategoriList] = useState<Kategori[]>(initialKategori);

  // Sinkronkan master kategori ke localStorage dengan TTL harian
  useEffect(() => {
    let active = true;
    if (initialKategori.length > 0) {
      setMasterCache("kategori", initialKategori);
      Promise.resolve().then(() => {
        if (active) setKategoriList(initialKategori);
      });
      return () => {
        active = false;
      };
    }

    const cached = getMasterCache<Kategori[]>("kategori");
    if (cached && cached.length > 0) {
      Promise.resolve().then(() => {
        if (active) setKategoriList(cached);
      });
      return () => {
        active = false;
      };
    }

    const supabase = createClient();
    fetchAllKategori(supabase)
      .then((rows) => {
        if (active) setKategoriList(rows);
        setMasterCache("kategori", rows);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [initialKategori]);

  const isDefaultView =
    page === 1 &&
    debouncedSearch.trim() === "" &&
    selectedKategori === "semua" &&
    selectedKelas === "Semua";

  const { data, isLoading, error } = useSWR(
    ["katalog-buku", page, debouncedSearch, selectedKategori, selectedKelas],
    async () => {
      const supabase = createClient();
      return fetchBukuCatalog(supabase, {
        page,
        search: debouncedSearch,
        kategoriId: selectedKategori,
        kelas: selectedKelas,
      });
    },
    {
      fallbackData: isDefaultView
        ? { items: initialItems, total: initialTotal }
        : undefined,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE));

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <button
          type="button"
          onClick={() => setCatalogMode("digital")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition-all sm:gap-2 sm:px-5 sm:py-3 sm:text-sm ${
            catalogMode === "digital"
              ? "border-teal-700 bg-teal-700 text-white shadow-md shadow-teal-700/25 ring-2 ring-teal-700/20 dark:border-teal-500 dark:bg-teal-600 dark:ring-teal-500/30"
              : "border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-800/80 dark:bg-teal-950/50 dark:text-teal-300 dark:hover:bg-teal-900/60"
          }`}
        >
          <BookOpen className="h-4 w-4 shrink-0" />
          <span className="truncate">Buku Digital</span>
        </button>
        <button
          type="button"
          onClick={() => setCatalogMode("fisik")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition-all sm:gap-2 sm:px-5 sm:py-3 sm:text-sm ${
            catalogMode === "fisik"
              ? "border-amber-600 bg-amber-600 text-white shadow-md shadow-amber-600/25 ring-2 ring-amber-600/20 dark:border-amber-500 dark:bg-amber-600 dark:ring-amber-500/30"
              : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/80 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/60"
          }`}
        >
          <BookCopy className="h-4 w-4 shrink-0" />
          <span className="truncate">Buku Cetak</span>
        </button>
        <button
          type="button"
          onClick={() => setCatalogMode("majalah")}
          className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold transition-all sm:gap-2 sm:px-5 sm:py-3 sm:text-sm ${
            catalogMode === "majalah"
              ? "border-indigo-600 bg-indigo-600 text-white shadow-md shadow-indigo-600/25 ring-2 ring-indigo-600/20 dark:border-indigo-500 dark:bg-indigo-600 dark:ring-indigo-500/30"
              : "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800/80 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
          }`}
        >
          <Newspaper className="h-4 w-4 shrink-0" />
          <span className="truncate">Majalah</span>
        </button>
      </div>

      {catalogMode === "fisik" ? (
        <PhysicalCatalogSection />
      ) : catalogMode === "majalah" ? (
        <MagazineCatalogSection />
      ) : (
        <>
          {/* Bar Pencarian & Filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Cari judul buku atau nama penulis..."
              aria-label="Cari judul buku atau nama penulis"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
            />
          </div>

          <select
            value={selectedKelas}
            onChange={(e) => {
              setSelectedKelas(e.target.value);
              setPage(1);
            }}
            aria-label="Filter tingkat kelas"
            className="hidden rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 focus:border-teal-600 focus:bg-white focus:outline-none sm:block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="Semua">Semua Kelas</option>
            <option value="Kelas X">Kelas X</option>
            <option value="Kelas XI">Kelas XI</option>
            <option value="Kelas XII">Kelas XII</option>
            <option value="Umum">Umum</option>
          </select>
        </div>

        {/* Filter Kategori & Kelas Ringkas (Mobile) */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:hidden">
          <select
            value={selectedKategori}
            onChange={(e) => {
              setSelectedKategori(e.target.value);
              setPage(1);
            }}
            aria-label="Filter kategori buku"
            className="w-full truncate rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="semua">Semua Kategori</option>
            {kategoriList.map((kat) => (
              <option key={kat.id} value={kat.id}>
                {kat.nama}
              </option>
            ))}
          </select>

          <select
            value={selectedKelas}
            onChange={(e) => {
              setSelectedKelas(e.target.value);
              setPage(1);
            }}
            aria-label="Filter tingkat kelas"
            className="w-full truncate rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="Semua">Semua Kelas</option>
            <option value="Kelas X">Kelas X</option>
            <option value="Kelas XI">Kelas XI</option>
            <option value="Kelas XII">Kelas XII</option>
            <option value="Umum">Umum</option>
          </select>
        </div>

        {/* Filter Kategori (Desktop - 1 baris) */}
        <div className="scrollbar-none mt-3 hidden flex-nowrap items-center gap-1 overflow-x-auto pb-0.5 sm:flex">
          <button
            type="button"
            onClick={() => {
              setSelectedKategori("semua");
              setPage(1);
            }}
            className={`shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-[9.5px] font-medium tracking-tight transition-colors ${
              selectedKategori === "semua"
                ? "bg-teal-700 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            }`}
          >
            Semua Kategori
          </button>
          {kategoriList.map((kat) => (
            <button
              key={kat.id}
              type="button"
              onClick={() => {
                setSelectedKategori(kat.id);
                setPage(1);
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-[9.5px] font-medium tracking-tight transition-colors ${
                selectedKategori === kat.id
                  ? "bg-teal-700 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {kat.nama}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Buku */}
      {isLoading ? (
        <CatalogSkeleton count={10} />
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300">
          <p className="font-semibold">
            Gagal memuat katalog buku. Pastikan konfigurasi Supabase sudah benar.
          </p>
          <p className="mt-1 text-xs text-rose-600/90 dark:text-rose-300/90">
            Detail:{" "}
            {error instanceof Error
              ? error.message
              : typeof error === "object" && error !== null && "message" in error
                ? String((error as { message: unknown }).message)
                : JSON.stringify(error)}
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <BookOpen className="mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Belum ada buku yang sesuai dengan pencarian.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Coba ubah kata kunci atau pilih kategori lain.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Menampilkan <strong>{items.length}</strong> dari{" "}
              <strong>{total}</strong> koleksi buku
            </span>
            <span>
              Halaman {page} dari {totalPages}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {items.map((buku, idx) => (
              <BookCard
                key={buku.id}
                buku={buku}
                priority={idx < 5}
                isFavorite={favoriteSet.has(buku.id)}
              />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-4 w-4" />
                Sebelumnya
              </button>
              <span className="px-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}
        </>
      )}
    </section>
  );
}
