import Image from "next/image";
import Link from "next/link";
import { BookOpen, Eye, Flame } from "lucide-react";
import type { BukuKatalogItem } from "@/types/database";

export function PopularShelf({ items }: { items: BukuKatalogItem[] }) {
  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
          <Flame className="h-5 w-5 text-amber-500" />
          Buku Terpopuler
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Geser untuk melihat &rarr;
        </span>
      </div>

      <div className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2">
        {items.map((buku, idx) => (
          <Link
            key={buku.id}
            href={`/buku/${buku.id}`}
            prefetch={false}
            className="group relative flex w-36 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md sm:w-44 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
              {buku.cover_url ? (
                <Image
                  src={buku.cover_url}
                  alt={`Sampul ${buku.judul}`}
                  fill
                  unoptimized
                  loading="lazy"
                  decoding="async"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-teal-700 to-emerald-900 p-3 text-center text-white">
                  <BookOpen className="mb-1.5 h-8 w-8 opacity-85" />
                  <span className="line-clamp-3 text-[11px] font-semibold">
                    {buku.judul}
                  </span>
                </div>
              )}

              <span className="absolute top-2 left-2 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur">
                #{idx + 1}
              </span>
            </div>

            <div className="flex flex-1 flex-col p-2.5">
              <h3 className="line-clamp-2 text-xs font-bold text-slate-900 group-hover:text-teal-700 dark:text-slate-100 dark:group-hover:text-teal-400">
                {buku.judul}
              </h3>
              <div className="mt-auto flex items-center justify-between pt-2 text-[10px] text-slate-500 dark:text-slate-400">
                <span className="truncate">{buku.penulis}</span>
                <span className="ml-1 inline-flex shrink-0 items-center gap-0.5">
                  <Eye className="h-3 w-3" />
                  {buku.total_dibaca}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
