import Link from "next/link";
import { ArrowRight, NotebookPen, Star } from "lucide-react";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import type { JurnalLiterasi } from "@/types/database";

export function LatestJournals({ items }: { items: JurnalLiterasi[] }) {
  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
          <NotebookPen className="h-5 w-5 text-teal-700 dark:text-teal-400" />
          Sorotan Jurnal Literasi Siswa
        </h2>
        <Link
          href="/jurnal"
          prefetch={false}
          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
        >
          Lihat Semua
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-3.5 md:grid-cols-3">
        {items.map((item) => (
          <article
            key={item.id}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-2">
              {item.buku_id ? (
                <Link
                  href={`/buku/${item.buku_id}`}
                  prefetch={false}
                  className="line-clamp-1 text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400"
                >
                  {item.buku?.judul || "Koleksi GELIS"}
                </Link>
              ) : (
                <span className="line-clamp-1 text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                  {item.manual_book_title || "Buku Cetak"}
                </span>
              )}
              {item.rating ? (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                  {item.rating}
                </span>
              ) : null}
            </div>

            <h3 className="mt-1 line-clamp-1 text-sm font-bold text-slate-900 dark:text-slate-100">
              {item.judul_resensi}
            </h3>
            <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {item.isi_resensi}
            </p>

            <div className="mt-auto flex items-center justify-between pt-3 text-[11px] text-slate-400">
              <span className="truncate">
                {item.profiles?.nama_lengkap || "Siswa"}
                {item.profiles?.kelas ? ` • ${item.profiles.kelas}` : ""}
              </span>
              <span className="shrink-0">
                {formatTanggalIndonesia(item.created_at)}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
