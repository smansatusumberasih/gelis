"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  BookCopy,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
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
import { isManagerRole, normalizeUserRole } from "@/lib/utils/role";
import { useToast } from "@/components/providers/toast-provider";
import type { BukuFisik, SirkulasiStatus, UserRole } from "@/types/database";

const PAGE_SIZE = 20;

export function PhysicalCatalogSection() {
  const { showToast } = useToast();
  const { mutate: globalMutate } = useSWRConfig();
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "semua" | "tersedia"
  >("semua");
  const [page, setPage] = useState(1);

  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [borrowingId, setBorrowingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!active || !user) return;
      setUserId(user.id);
      const { data: prof } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      if (active) {
        setUserRole(normalizeUserRole(prof?.role) ?? null);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session?.user) {
        setUserId(null);
        setUserRole(null);
      } else {
        setUserId(session.user.id);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const { data: activeLoanStatuses, mutate: mutateActiveLoans } = useSWR(
    userId ? ["my-active-physical-loans", userId] : null,
    async () => {
      const supabase = createClient();
      const { data: rows } = await supabase
        .from("sirkulasi_fisik")
        .select("buku_fisik_id, status")
        .eq("peminjam_id", userId!)
        .neq("status", "kembali")
        .not("buku_fisik_id", "is", null);

      const statusMap = new Map<string, SirkulasiStatus>();
      for (const r of rows ?? []) {
        const id = r.buku_fisik_id as string | null;
        if (id) {
          statusMap.set(id, r.status as SirkulasiStatus);
        }
      }
      return statusMap;
    },
    { dedupingInterval: 0, revalidateOnMount: true }
  );

  const { data, isLoading, error, mutate } = useSWR(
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

  async function handleBorrowBook(book: BukuFisik) {
    if (!userId) {
      showToast("Silakan masuk terlebih dahulu untuk meminjam buku.", "info");
      return;
    }
    if (isManagerRole(userRole)) {
      showToast(
        "Akun admin/pustakawan berperan sebagai pengelola, bukan peminjam. Gunakan panel Sirkulasi Buku.",
        "info"
      );
      return;
    }
    if (
      !window.confirm(
        `Ajukan peminjaman buku cetak "${book.judul}"?\n\nPeminjaman buku fisik harus diverifikasi terlebih dahulu secara langsung di ruang perpustakaan sekolah oleh admin atau pustakawan.`
      )
    ) {
      return;
    }

    setBorrowingId(book.id);
    try {
      const supabase = createClient();
      const { error: rpcError } = await supabase.rpc("pinjam_buku_fisik", {
        p_buku_fisik_id: book.id,
      });
      if (rpcError) {
        throw new Error(rpcError.message);
      }

      showToast(
        `Pengajuan "${book.judul}" dikirim. Silakan verifikasi langsung di ruang perpustakaan sekolah.`,
        "success"
      );
      await Promise.all([
        mutate(),
        mutateActiveLoans(),
        globalMutate("rak-bukuku"),
      ]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mengajukan peminjaman buku fisik.",
        "error"
      );
    } finally {
      setBorrowingId(null);
    }
  }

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
          Berbeda dengan buku elektronik, peminjaman buku cetak harus{" "}
          <strong>diverifikasi secara langsung di ruang perpustakaan sekolah</strong>{" "}
          oleh admin atau pustakawan sebelum buku dapat dibawa pulang.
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
              const loanStatus = activeLoanStatuses?.get(book.id);
              const isPendingVerification = loanStatus === "menunggu_verifikasi";
              const alreadyBorrowed = Boolean(loanStatus);
              const isBorrowing = borrowingId === book.id;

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

                  <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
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

                    {alreadyBorrowed ? (
                      <Link
                        href="/rak"
                        prefetch={false}
                        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                          isPendingVerification
                            ? "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300"
                            : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300"
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isPendingVerification
                          ? "Menunggu Verifikasi • Lihat di Rak"
                          : "Sedang Dipinjam • Lihat di Rak"}
                      </Link>
                    ) : !isAvailable ? (
                      <button
                        type="button"
                        disabled
                        className="inline-flex w-full items-center justify-center rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                      >
                        Stok Habis
                      </button>
                    ) : !userId ? (
                      <Link
                        href="/masuk"
                        prefetch={false}
                        className="inline-flex w-full items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
                      >
                        Masuk untuk Pinjam Buku
                      </Link>
                    ) : isManagerRole(userRole) ? (
                      <Link
                        href="/admin"
                        prefetch={false}
                        className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        Kelola di Sirkulasi Pengelola
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={isBorrowing}
                        onClick={() => handleBorrowBook(book)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                      >
                        {isBorrowing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <BookCopy className="h-3.5 w-3.5" />
                        )}
                        {isBorrowing ? "Mengajukan..." : "Pinjam Buku"}
                      </button>
                    )}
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
