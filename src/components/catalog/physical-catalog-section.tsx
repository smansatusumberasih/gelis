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
  isMissingBukuFisikError,
} from "@/lib/queries/catalog";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { isManagerRole, normalizeUserRole } from "@/lib/utils/role";
import { useToast } from "@/components/providers/toast-provider";
import type { BukuFisik, SirkulasiStatus, UserRole } from "@/types/database";

const PAGE_SIZE = 24;

export function PhysicalCatalogSection() {
  const { showToast } = useToast();
  const { mutate: globalMutate } = useSWRConfig();
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);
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
    ["katalog-buku-fisik", page, debouncedSearch],
    async () => {
      const supabase = createClient();
      return fetchPhysicalBooksList(supabase, {
        page,
        pageSize: PAGE_SIZE,
        search: debouncedSearch,
      });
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
        `Ajukan peminjaman buku cetak "${book.judul}"?\n\nPeminjaman buku cetak harus diverifikasi terlebih dahulu secara langsung di ruang perpustakaan sekolah oleh admin atau pustakawan.`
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
        err instanceof Error ? err.message : "Gagal mengajukan peminjaman buku cetak.",
        "error"
      );
    } finally {
      setBorrowingId(null);
    }
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul buku cetak, kode inventaris, penulis, atau lokasi rak..."
            aria-label="Cari buku cetak perpustakaan"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="aspect-[3/4] w-full animate-pulse bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-2 p-2.5">
                <div className="h-3.5 w-5/6 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
                <div className="h-7 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          {isMissingBukuFisikError(error)
            ? "Katalog buku cetak sedang disiapkan oleh administrator."
            : "Gagal memuat daftar buku cetak."}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <BookCopy className="mb-3 h-10 w-10 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {debouncedSearch.trim()
              ? "Tidak ada buku cetak yang sesuai pencarian."
              : "Belum ada data buku cetak yang terdaftar."}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Coba ubah kata kunci pencarian.
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Menampilkan <strong>{items.length}</strong> dari{" "}
              <strong>{total}</strong> judul buku cetak
            </span>
            {totalPages > 1 && (
              <span>
                Halaman {page} dari {totalPages}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {items.map((book) => {
              const loanStatus = activeLoanStatuses?.get(book.id);
              const isPendingVerification = loanStatus === "menunggu_verifikasi";
              const alreadyBorrowed = Boolean(loanStatus);
              const isBorrowing = borrowingId === book.id;

              return (
                <article
                  key={book.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-700"
                >
                  <div className="book-stage relative aspect-[3/4] w-full overflow-hidden bg-gradient-to-b from-slate-100 to-slate-200/70 p-2.5 dark:from-slate-800/90 dark:to-slate-900">
                    <div className="book-3d h-full w-full">
                      <div aria-hidden="true" className="book-pages" />
                      <div className="book-cover h-full w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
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
                          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-700 to-emerald-900 p-3 text-center text-white">
                            <BookCopy className="mb-1.5 h-7 w-7 opacity-85" />
                            <span className="line-clamp-3 text-[11px] font-semibold opacity-95">
                              {book.judul}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-2.5">
                    {book.kategori && (
                      <div className="mb-1">
                        <span className="inline-block max-w-full truncate rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {book.kategori}
                        </span>
                      </div>
                    )}

                    <h3 className="line-clamp-2 text-xs font-bold leading-snug text-slate-900 group-hover:text-teal-700 dark:text-slate-100 dark:group-hover:text-teal-400">
                      {book.judul}
                    </h3>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {book.penulis || "Tanpa penulis"}
                    </p>

                    {(book.rak || book.kode_inventaris) && (
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                        {book.rak && (
                          <span className="inline-flex min-w-0 items-center gap-0.5 truncate text-teal-700 dark:text-teal-400">
                            <MapPin className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">{book.rak}</span>
                          </span>
                        )}
                        {book.kode_inventaris && (
                          <span className="truncate font-mono text-[10px] text-slate-400 dark:text-slate-500">
                            {book.kode_inventaris}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-auto pt-2.5">
                      {alreadyBorrowed ? (
                        <Link
                          href="/rak"
                          prefetch={false}
                          className={`inline-flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                            isPendingVerification
                              ? "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300"
                              : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300"
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {isPendingVerification
                              ? "Verifikasi"
                              : "Dipinjam"}
                          </span>
                        </Link>
                      ) : !userId ? (
                        <Link
                          href="/masuk"
                          prefetch={false}
                          className="inline-flex w-full items-center justify-center rounded-lg border border-teal-200 bg-teal-50 px-2 py-1.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300"
                        >
                          Masuk &amp; Pinjam
                        </Link>
                      ) : isManagerRole(userRole) ? (
                        <Link
                          href="/admin"
                          prefetch={false}
                          className="inline-flex w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          Sirkulasi
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={isBorrowing}
                          onClick={() => handleBorrowBook(book)}
                          className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-teal-700 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                        >
                          {isBorrowing ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <BookCopy className="h-3 w-3" />
                          )}
                          {isBorrowing ? "Mengajukan..." : "Pinjam"}
                        </button>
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
