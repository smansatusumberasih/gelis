"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { BookOpen, CheckCircle2, Clock, History } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import type { ProgresBaca } from "@/types/database";

const PAGE_SIZE = 20;

export default function RiwayatPage() {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useSWR(
    ["riwayat-baca", page],
    async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return { signedIn: false, items: [] as ProgresBaca[], total: 0 };

      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      const { data: rows, count } = await supabase
        .from("progres_baca")
        .select(
          "id, user_id, buku_id, halaman_terakhir, total_halaman, persentase, status, terakhir_dibaca_at, buku:buku_id(id, judul, penulis, cover_url, jumlah_halaman)",
          { count: "exact" }
        )
        .eq("user_id", user.id)
        .order("terakhir_dibaca_at", { ascending: false })
        .range(from, to);

      return {
        signedIn: true,
        items: (rows as unknown as ProgresBaca[]) ?? [],
        total: count ?? 0,
      };
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <History className="h-6 w-6 text-teal-700" />
          Riwayat & Progres Baca
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Lanjutkan membaca dari halaman terakhir yang kamu simpan.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : !data?.signedIn ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            Masuk dengan akun siswa untuk melihat riwayat membaca.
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
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto mb-2 h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-700">
            Belum ada riwayat membaca.
          </p>
          <Link
            href="/"
            prefetch={false}
            className="mt-3 inline-block text-sm font-semibold text-teal-700 hover:underline"
          >
            Jelajahi Katalog Buku
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((item) => (
            <Link
              key={item.id}
              href={`/buku/${item.buku_id}`}
              prefetch={false}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-teal-300"
            >
              <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                {item.buku?.cover_url ? (
                  <Image
                    src={item.buku.cover_url}
                    alt={item.buku.judul}
                    fill
                    unoptimized
                    loading="lazy"
                    decoding="async"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-teal-700 text-white">
                    <BookOpen className="h-5 w-5" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="truncate text-sm font-bold text-slate-900">
                    {item.buku?.judul || "Buku"}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      item.status === "selesai"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {item.status === "selesai" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {item.status === "selesai" ? "Selesai" : "Sedang Dibaca"}
                  </span>
                </div>

                <p className="text-xs text-slate-500">
                  {item.buku?.penulis || "-"}
                </p>

                <div className="mt-2.5 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-teal-600"
                      style={{ width: `${item.persentase}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-700">
                    {item.persentase}% (Hlm {item.halaman_terakhir})
                  </span>
                </div>

                <p className="mt-1 text-[11px] text-slate-400">
                  Terakhir dibaca {formatTanggalIndonesia(item.terakhir_dibaca_at)}
                </p>
              </div>
            </Link>
          ))}

          {totalPages > 1 && (
            <div className="flex justify-center gap-2 pt-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
