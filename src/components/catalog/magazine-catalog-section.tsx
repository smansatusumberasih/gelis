"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import useSWR from "swr";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Newspaper,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useDebounce } from "@/lib/hooks/use-debounce";
import {
  formatTanggalIndonesia,
  getGoogleDriveThumbnailFallbackUrl,
  normalizeGoogleDriveImageUrl,
} from "@/lib/utils/pdf-url";
import type { Majalah } from "@/types/database";

const PAGE_SIZE = 20;
const MAJALAH_COLUMNS =
  "id, judul, edisi, deskripsi, kategori, image_url, tanggal_terbit, status, urutan, created_at";

function isMissingMajalahTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; message?: unknown };
  const code = typeof err.code === "string" ? err.code : "";
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  return code === "42P01" || code === "PGRST205" || msg.includes("majalah");
}

export function MagazineCatalogSection() {
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);
  const [page, setPage] = useState(1);
  const [activeMagazine, setActiveMagazine] = useState<Majalah | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, number>>({});

  // Tutup pembaca majalah dengan tombol Escape
  useEffect(() => {
    if (!activeMagazine) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setActiveMagazine(null);
        setZoomed(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeMagazine]);

  const { data, isLoading, error } = useSWR(
    ["katalog-majalah", page, debouncedSearch],
    async () => {
      const supabase = createClient();
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      let query = supabase
        .from("majalah")
        .select(MAJALAH_COLUMNS, { count: "exact" })
        .eq("status", "tersedia")
        .order("urutan", { ascending: true })
        .order("tanggal_terbit", { ascending: false })
        .order("created_at", { ascending: false })
        .range(from, to);

      const trimmed = debouncedSearch.trim();
      if (trimmed) {
        const escaped = trimmed
          .replace(/[(),]/g, " ")
          .replace(/[%_]/g, "\\$&")
          .trim();
        if (escaped) {
          query = query.or(
            `judul.ilike.%${escaped}%,edisi.ilike.%${escaped}%,kategori.ilike.%${escaped}%`
          );
        }
      }

      const { data: rows, count, error: qErr } = await query;
      if (qErr) throw qErr;
      return {
        items: (rows as unknown as Majalah[]) ?? [],
        total: count ?? 0,
      };
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul majalah, edisi, atau kategori..."
            aria-label="Cari majalah sekolah"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
          Koleksi majalah &amp; buletin sekolah terbuka untuk umum —{" "}
          <strong>langsung baca tanpa perlu login</strong>. Klik gambar untuk
          memperbesar.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[3/4] animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          {isMissingMajalahTableError(error)
            ? "Koleksi majalah sedang disiapkan oleh administrator."
            : "Gagal memuat daftar majalah."}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <Newspaper className="mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Belum ada edisi majalah yang diterbitkan.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Admin atau pustakawan dapat mengunggah flyer majalah melalui Panel
            Pengelola.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Menampilkan <strong>{items.length}</strong> dari{" "}
              <strong>{total}</strong> edisi majalah
            </span>
            {totalPages > 1 && (
              <span>
                Halaman {page} dari {totalPages}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveMagazine(item);
                  setZoomed(false);
                }}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-700"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  {(() => {
                    const failStage = failedImages[item.id] ?? 0;
                    const primarySrc = normalizeGoogleDriveImageUrl(item.image_url, 600);
                    const fallbackSrc = getGoogleDriveThumbnailFallbackUrl(item.image_url, 600);
                    const imgSrc =
                      failStage === 1 && fallbackSrc ? fallbackSrc : primarySrc;

                    if (failStage >= 2 || (failStage === 1 && !fallbackSrc)) {
                      return (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-700 to-emerald-900 p-4 text-center text-white">
                          <Newspaper className="mb-2 h-8 w-8 opacity-85" />
                          <span className="line-clamp-3 text-xs font-semibold">
                            {item.judul}
                          </span>
                          <span className="mt-1 text-[10px] text-teal-100/80">
                            Cek izin akses gambar GDrive
                          </span>
                        </div>
                      );
                    }

                    return (
                      <Image
                        src={imgSrc}
                        alt={`Majalah ${item.judul}`}
                        fill
                        unoptimized
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [item.id]: (prev[item.id] ?? 0) + 1,
                          }))
                        }
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    );
                  })()}
                  {item.edisi && (
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-teal-700/90 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                      {item.edisi}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  {item.kategori && (
                    <span className="mb-1 inline-block w-fit rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {item.kategori}
                    </span>
                  )}
                  <h3 className="line-clamp-2 text-sm font-bold text-slate-900 group-hover:text-teal-700 dark:text-slate-100 dark:group-hover:text-teal-400">
                    {item.judul}
                  </h3>
                  <div className="mt-auto flex items-center gap-1 pt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <Calendar className="h-3 w-3 text-slate-400" />
                    {formatTanggalIndonesia(item.tanggal_terbit)}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}

      {/* Modal Pembaca Flyer Majalah 1 Halaman (Terbuka Tanpa Login) */}
      {activeMagazine && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeMagazine.judul}
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 backdrop-blur-xs"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/95 px-4 py-3 text-white">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold sm:text-base">
                {activeMagazine.judul}
              </h2>
              <p className="truncate text-[11px] text-slate-400">
                {activeMagazine.edisi ? `${activeMagazine.edisi} • ` : ""}
                {formatTanggalIndonesia(activeMagazine.tanggal_terbit)}
                {activeMagazine.kategori ? ` • ${activeMagazine.kategori}` : ""}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700"
                title={zoomed ? "Perkecil tampilan" : "Perbesar tampilan"}
              >
                {zoomed ? (
                  <>
                    <ZoomOut className="h-4 w-4" />
                    <span className="hidden sm:inline">Normal</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="h-4 w-4" />
                    <span className="hidden sm:inline">Perbesar</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveMagazine(null);
                  setZoomed(false);
                }}
                className="rounded-lg bg-rose-600 p-1.5 text-white hover:bg-rose-500"
                aria-label="Tutup pembaca majalah"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-3 sm:p-6">
            <div
              className={`mx-auto flex flex-col items-center gap-3 ${
                zoomed ? "max-w-none" : "max-w-3xl"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  (failedImages[`modal-${activeMagazine.id}`] ?? 0) === 1
                    ? (getGoogleDriveThumbnailFallbackUrl(activeMagazine.image_url, 1400) ??
                        normalizeGoogleDriveImageUrl(activeMagazine.image_url, 1400))
                    : normalizeGoogleDriveImageUrl(activeMagazine.image_url, 1400)
                }
                alt={`Flyer ${activeMagazine.judul}`}
                referrerPolicy="no-referrer"
                onError={() => {
                  const key = `modal-${activeMagazine.id}`;
                  if ((failedImages[key] ?? 0) < 1) {
                    setFailedImages((prev) => ({ ...prev, [key]: 1 }));
                  }
                }}
                onClick={() => setZoomed((z) => !z)}
                className={`cursor-zoom-in rounded-xl bg-white shadow-2xl transition-all ${
                  zoomed
                    ? "w-[150%] max-w-none cursor-zoom-out sm:w-[125%]"
                    : "max-h-[82dvh] w-auto object-contain"
                }`}
              />
              {activeMagazine.deskripsi && (
                <p className="max-w-2xl text-center text-xs leading-relaxed text-slate-300">
                  {activeMagazine.deskripsi}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
