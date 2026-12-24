"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { BookOpen, Eye, FileText, Flame } from "lucide-react";
import type { BukuKatalogItem } from "@/types/database";

export function BookCard({
  buku,
  priority = false,
  isFavorite = false,
}: {
  buku: BukuKatalogItem;
  priority?: boolean;
  isFavorite?: boolean;
}) {
  const [imgError, setImgError] = useState(false);
  const showCover = Boolean(buku.cover_url) && !imgError;

  return (
    <Link
      href={`/buku/${buku.id}`}
      prefetch={false}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-700"
    >
      <div
        onContextMenu={(e) => e.preventDefault()}
        className="book-stage relative aspect-[3/4] w-full select-none overflow-hidden bg-gradient-to-b from-slate-100 to-slate-200/70 p-3 sm:p-3.5 dark:from-slate-800/90 dark:to-slate-900"
      >
        {isFavorite && (
          <span className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
            <Flame className="h-3 w-3" />
            Favorit
          </span>
        )}
        <div className="book-3d h-full w-full">
          {/* Inner stacked pages revealed when the cover opens */}
          <div aria-hidden="true" className="book-pages" />

          {/* Front cover that swings open on hover/touch */}
          <div className="book-cover h-full w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
            {showCover && buku.cover_url ? (
              <Image
                src={buku.cover_url}
                alt={`Sampul ${buku.judul}`}
                fill
                unoptimized
                priority={priority}
                loading={priority ? "eager" : "lazy"}
                fetchPriority={priority ? "high" : "auto"}
                decoding="async"
                draggable={false}
                onError={() => setImgError(true)}
                className="object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-700 to-emerald-900 p-4 text-center text-white">
                <BookOpen className="mb-2 h-10 w-10 opacity-85" />
                <span className="line-clamp-3 text-xs font-semibold opacity-95">
                  {buku.judul}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        {buku.kategori && (
          <div className="mb-1.5">
            <span
              className="inline-block max-w-full truncate rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-white"
              style={{ backgroundColor: buku.kategori.warna || "#0f766e" }}
            >
              {buku.kategori.nama}
            </span>
          </div>
        )}
        <h3 className="line-clamp-2 text-sm font-bold text-slate-900 group-hover:text-teal-700 dark:text-slate-100 dark:group-hover:text-teal-400">
          {buku.judul}
        </h3>
        <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
          {buku.penulis}
        </p>

        <div className="mt-auto flex items-center justify-between pt-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <FileText className="h-3.5 w-3.5 text-slate-400" />
            {buku.jumlah_halaman > 0 ? `${buku.jumlah_halaman} hlm` : "E-Book"}
          </span>
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5 text-slate-400" />
            {buku.total_dibaca}x
          </span>
        </div>
      </div>
    </Link>
  );
}
