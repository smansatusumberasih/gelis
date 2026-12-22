"use client";

import { useState } from "react";
import useSWR from "swr";
import { Award, BookCheck, NotebookPen, Trophy, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { LeaderboardKelas, LeaderboardReader } from "@/types/database";

export default function PeringkatPage() {
  const [tab, setTab] = useState<"pembaca" | "kelas">("pembaca");

  const { data, isLoading } = useSWR(
    "leaderboard-gelis",
    async () => {
      const supabase = createClient();
      const [readersRes, kelasRes] = await Promise.all([
        supabase.rpc("get_leaderboard", { p_limit: 20 }),
        supabase.rpc("get_leaderboard_kelas"),
      ]);
      return {
        readers: (readersRes.data as LeaderboardReader[]) ?? [],
        kelas: (kelasRes.data as LeaderboardKelas[]) ?? [],
      };
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            <Trophy className="h-6 w-6 text-amber-500" />
            Papan Peringkat Literasi
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Apresiasi pembaca dan kelas teraktif dalam Gerakan Literasi Sekolah.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/70 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab("pembaca")}
            className={`rounded-lg px-3.5 py-2 ${
              tab === "pembaca"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Pembaca Teraktif
          </button>
          <button
            type="button"
            onClick={() => setTab("kelas")}
            className={`rounded-lg px-3.5 py-2 ${
              tab === "kelas"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Kelas Teraktif
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : tab === "pembaca" ? (
        !data?.readers.length ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
            Belum ada data aktivitas pembaca untuk ditampilkan di papan peringkat.
          </div>
        ) : (
          <div className="space-y-2.5">
            {data.readers.map((r, idx) => (
              <div
                key={r.user_id}
                className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                      idx === 0
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                        : idx === 1
                          ? "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200"
                          : idx === 2
                            ? "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                    }`}
                  >
                    #{idx + 1}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                      {r.nama_lengkap}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {r.role === "kepala_sekolah"
                        ? "Kepala Sekolah"
                        : r.role === "guru"
                          ? "Guru"
                          : r.kelas || "Siswa"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <span className="hidden items-center gap-1 text-slate-600 sm:inline-flex dark:text-slate-300">
                    <BookCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    {r.buku_selesai} selesai
                  </span>
                  <span className="hidden items-center gap-1 text-slate-600 sm:inline-flex dark:text-slate-300">
                    <NotebookPen className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    {r.total_jurnal} jurnal
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 font-bold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    <Award className="h-3.5 w-3.5" />
                    {r.skor} poin
                  </span>
                </div>
              </div>
            ))}
          </div>
        )
      ) : !data?.kelas.length ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          Belum ada data aktivitas kelas untuk ditampilkan.
        </div>
      ) : (
        <div className="space-y-2.5">
          {data.kelas.map((k, idx) => (
            <div
              key={k.kelas}
              className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-sm font-bold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  #{idx + 1}
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Kelas {k.kelas}
                  </p>
                  <p className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                    <Users className="h-3 w-3" />
                    {k.total_pembaca} pembaca terdaftar
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {k.buku_selesai} buku selesai
                </span>
                <span className="rounded-full bg-sky-100 px-3 py-1 font-semibold text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                  {k.total_jurnal} jurnal
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
