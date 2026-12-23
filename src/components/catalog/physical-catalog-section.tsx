"use client";

import Image from "next/image";
import { useState } from "react";
import useSWR from "swr";
import {
  BookCopy,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  fetchPhysicalBooksList,
  getAvailablePhysicalStock,
  isMissingBukuFisikError,
} from "@/lib/queries/catalog";
import { useDebounce } from "@/lib/hooks/use-debounce";

const PAGE_SIZE = 20;

export function PhysicalCatalogSection() {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "semua" | "tersedia"
  >("semua");
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useSWR(
    ["katalog-buku-fisik", page, debouncedSearch, availabilityFilter],
    async () => {
      const supabase = createClient();
      const res = await fetchPhysicalBooksList(supabase, {
        page: availabilityFilter === "tersedia" ? 1 : page,
        pageSize: availabilityFilter === "tersedia" ? 100 : PAGE_SIZE,
        search: debouncedSearch,
      });

      if (availabilityFilter === "tersedia") {
        const availableItems = res.items.filter(
          (b) => getAvailablePhysicalStock(b) > 0
        );
        return {
          items: availableItems,
          total: availableItems.length,
        };
      }

      return res;
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages =
    availabilityFilter === "tersedia"
      ? 1
      : Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-5">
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
              placeholder="Cari judul buku cetak, kode inventaris, penulis, atau lokasi rak..."
              aria-label="Cari buku fisik perpustakaan"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <select
            value={availabilityFilter}
            onChange={(e) => {
              setAvailabilityFilter(e.target.value as "semua" | "tersedia");
              setPage(1);
            }}
            aria-label="Filter ketersediaan buku fisik"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="semua">Semua Status Stok</option>
            <option value="tersedia">Hanya yang Tersedia</option>
          </select>
        </div>

        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Cek ketersediaan stok buku cetak di perpustakaan sekolah sebelum
          meminjam ke pustakawan.
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          {isMissingBukuFisikError(error)
            ? "Katalog buku fisik sedang disiapkan oleh administrator."
            : "Gagal memuat daftar ketersediaan buku fisik."}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <BookCopy className="mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {availabilityFilter === "tersedia"
              ? "Tidak ada buku fisik tersedia yang sesuai pencarian."
              : "Belum ada data buku fisik yang terdaftar."}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Coba ubah kata kunci atau pilih filter status stok lainnya.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Menampilkan <strong>{items.length}</strong> dari{" "}
              <strong>{total}</strong> judul buku fisik
            </span>
            {totalPages > 1 && (
              <span>
                Halaman {page} dari {totalPages}
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((book) => {
              const available = getAvailablePhysicalStock(book);
              const borrowed = book.dipinjam ?? 0;
              const isAvailable = available > 0;

              return (
                <article
                  key={book.id}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-700"
                >
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isAvailable
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                        }`}
                      >
                        {isAvailable
                          ? `Tersedia • ${available} eks`
                          : "Sedang Dipinjam Semua"}
                      </span>

                      {book.kode_inventaris && (
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {book.kode_inventaris}
                        </span>
                      )}
                    </div>

                    <div className="flex gap-3">
                      <div className="book-stage relative h-24 w-16 shrink-0 p-0.5">
                        <div className="book-3d h-full w-full">
                          <div aria-hidden="true" className="book-pages" />
                          <div className="book-cover h-full w-full overflow-hidden border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                            {book.cover_url ? (
                              <Image
                                src={book.cover_url}
                                alt={`Sampul ${book.judul}`}
                                fill
                                unoptimized
                                loading="lazy"
                                decoding="async"
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-teal-700 to-emerald-900 text-white/85">
                                <BookCopy className="h-6 w-6" />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="line-clamp-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                          {book.judul}
                        </h3>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                          {book.penulis || "Tanpa penulis"}
                          {book.penerbit ? ` • ${book.penerbit}` : ""}
                          {book.tahun_terbit ? ` (${book.tahun_terbit})` : ""}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Stok: {available} / {book.stok} tersedia
                      </span>
                      {borrowed > 0 && <span>{borrowed} sedang dipinjam</span>}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {book.kategori && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {book.kategori}
                        </span>
                      )}
                      {book.rak && (
                        <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400">
                          <MapPin className="h-3 w-3" />
                          {book.rak}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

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
    </div>
  );
}
