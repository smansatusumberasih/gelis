"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { Bookmark, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { BookCard } from "@/components/catalog/book-card";
import { CatalogSkeleton } from "@/components/catalog/catalog-skeleton";
import type { BookmarkItem } from "@/types/database";

const PAGE_SIZE = 20;

export default function FavoritPage() {
  const { showToast } = useToast();
  const [page, setPage] = useState(1);

  const { data, isLoading, mutate } = useSWR(
    ["favorit-buku", page],
    async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return { signedIn: false, items: [] as BookmarkItem[], total: 0 };

      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      const { data: rows, count } = await supabase
        .from("bookmark")
        .select(
          "id, buku_id, created_at, buku:buku_id(id, judul, penulis, kategori_id, kelas_target, jumlah_halaman, cover_url, total_dibaca, status, created_at, kategori:kategori_id(id, nama, slug, warna))",
          { count: "exact" }
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .range(from, to);

      return {
        signedIn: true,
        items: (rows as unknown as BookmarkItem[]) ?? [],
        total: count ?? 0,
      };
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  async function removeBookmark(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("bookmark").delete().eq("id", id);
    if (error) {
      showToast("Gagal menghapus buku dari favorit.", "error");
      return;
    }
    showToast("Buku dihapus dari daftar favorit.", "info");
    mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
          <Bookmark className="h-6 w-6 text-amber-500" />
          Daftar Buku Favorit
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Koleksi buku pilihan yang telah kamu tandai untuk dibaca lagi.
        </p>
      </div>

      {isLoading ? (
        <CatalogSkeleton count={5} />
      ) : !data?.signedIn ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Masuk dengan akun siswa untuk melihat daftar favoritmu.
          </p>
          <Link
            href="/masuk"
            prefetch={false}
            className="mt-4 inline-block rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Masuk Sekarang
          </Link>
        </div>
      ) : data.items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Belum ada buku di daftar favorit.
          </p>
          <Link
            href="/"
            prefetch={false}
            className="mt-3 inline-block text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            Cari Buku di Katalog
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {data.items.map(
              (item) =>
                item.buku && (
                  <div key={item.id} className="relative">
                    <BookCard buku={item.buku} />
                    <button
                      type="button"
                      onClick={() => removeBookmark(item.id)}
                      title="Hapus dari favorit"
                      className="absolute top-2.5 right-2.5 rounded-full bg-white/90 p-1.5 text-rose-600 shadow-xs hover:bg-rose-50 dark:bg-slate-900/90 dark:text-rose-400 dark:hover:bg-rose-950"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )
            )}
          </div>

          {data.total > PAGE_SIZE && (
            <div className="flex justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page * PAGE_SIZE >= data.total}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                Berikutnya
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
