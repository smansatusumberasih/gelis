"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import useSWR from "swr";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  History,
  PenTool,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getMasterCache, setMasterCache } from "@/lib/cache/local-master";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import type { InfoSekolah, ProgresBaca } from "@/types/database";

const PAGE_SIZE = 20;
const DEFAULT_TARGET_SEMESTER = 4;

export default function RiwayatPage() {
  const [page, setPage] = useState(1);
  const [targetSemester, setTargetSemester] = useState(DEFAULT_TARGET_SEMESTER);

  useEffect(() => {
    let active = true;
    const cached = getMasterCache<InfoSekolah>("info_sekolah");
    if (cached?.target_baca_semester) {
      Promise.resolve().then(() => {
        if (active) setTargetSemester(cached.target_baca_semester);
      });
      return () => {
        active = false;
      };
    }

    const supabase = createClient();
    supabase
      .from("pengaturan_umum")
      .select("nilai")
      .eq("kunci", "info_sekolah")
      .maybeSingle()
      .then(({ data }) => {
        const info = data?.nilai as InfoSekolah | undefined;
        if (active && info?.target_baca_semester) {
          setTargetSemester(info.target_baca_semester);
          setMasterCache("info_sekolah", info);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const { data, isLoading } = useSWR(
    ["riwayat-baca", page],
    async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return {
          signedIn: false,
          items: [] as ProgresBaca[],
          total: 0,
          completedCount: 0,
          approvedJurnalCount: 0,
        };
      }

      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      const [rowsRes, completedRes, jurnalRes] = await Promise.all([
        supabase
          .from("progres_baca")
          .select(
            "id, user_id, buku_id, halaman_terakhir, total_halaman, persentase, status, terakhir_dibaca_at, buku:buku_id(id, judul, penulis, cover_url, jumlah_halaman)",
            { count: "exact" }
          )
          .eq("user_id", user.id)
          .order("terakhir_dibaca_at", { ascending: false })
          .range(from, to),
        supabase
          .from("progres_baca")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("status", "selesai"),
        supabase
          .from("jurnal_literasi")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("status_verifikasi", "disetujui"),
      ]);

      return {
        signedIn: true,
        items: (rowsRes.data as unknown as ProgresBaca[]) ?? [],
        total: rowsRes.count ?? 0,
        completedCount: completedRes.count ?? 0,
        approvedJurnalCount: jurnalRes.count ?? 0,
      };
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  const completed = data?.completedCount ?? 0;
  const totalRead = data?.total ?? 0;
  const approvedJurnals = data?.approvedJurnalCount ?? 0;
  const targetPct = Math.min(
    100,
    Math.round((completed / targetSemester) * 100)
  );

  const badges = [
    {
      label: "Pembaca Pemula",
      desc: "Selesaikan 1 buku",
      unlocked: completed >= 1,
      icon: Sparkles,
    },
    {
      label: "Pembaca Tekun",
      desc: "Baca minimal 3 buku",
      unlocked: totalRead >= 3,
      icon: Flame,
    },
    {
      label: "Bintang Literasi",
      desc: `Capai target ${targetSemester} buku`,
      unlocked: completed >= targetSemester,
      icon: Award,
    },
    {
      label: "Pengulas Aktif",
      desc: "1+ jurnal disetujui",
      unlocked: approvedJurnals >= 1,
      icon: PenTool,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
          <History className="h-6 w-6 text-teal-700 dark:text-teal-400" />
          Riwayat & Target Literasi
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Pantau progres membaca, target semester, dan lencana literasimu.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : !data?.signedIn ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Masuk dengan akun siswa untuk melihat riwayat membaca & target
            literasi.
          </p>
          <Link
            href="/masuk"
            prefetch={false}
            className="mt-4 inline-block rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Masuk Sekarang
          </Link>
        </div>
      ) : (
        <>
          {/* Kartu Target & Lencana Literasi */}
          <section className="grid gap-4 md:grid-cols-[1fr_1.5fr]">
            <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                <svg className="h-20 w-20 -rotate-90" viewBox="0 0 36 36">
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    className="text-slate-200 dark:text-slate-800"
                  />
                  <path
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeDasharray={`${targetPct}, 100`}
                    strokeLinecap="round"
                    className="text-teal-600 dark:text-teal-400"
                  />
                </svg>
                <span className="absolute text-sm font-bold text-slate-900 dark:text-slate-100">
                  {targetPct}%
                </span>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                  Target Semester
                </p>
                <p className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {completed} / {targetSemester} Buku Selesai
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {approvedJurnals} jurnal literasi telah disetujui
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {badges.map(({ label, desc, unlocked, icon: Icon }) => (
                <div
                  key={label}
                  className={`flex flex-col items-center justify-center rounded-2xl border p-3 text-center transition-all ${
                    unlocked
                      ? "border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
                      : "border-slate-200 bg-slate-50/60 text-slate-400 opacity-70 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-500"
                  }`}
                >
                  <Icon
                    className={`mb-1.5 h-6 w-6 ${
                      unlocked ? "text-amber-500" : "text-slate-400"
                    }`}
                  />
                  <span className="text-xs font-bold leading-tight">
                    {label}
                  </span>
                  <span className="mt-0.5 text-[10px] leading-tight">
                    {desc}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {data.items.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <BookOpen className="mx-auto mb-2 h-10 w-10 text-slate-300" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Belum ada riwayat membaca.
              </p>
              <Link
                href="/koleksi"
                prefetch={false}
                className="mt-3 inline-block text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400"
              >
                Jelajahi Koleksi Buku
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {data.items.map((item) => (
                <Link
                  key={item.id}
                  href={`/buku/${item.buku_id}`}
                  prefetch={false}
                  className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-700"
                >
                  <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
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
                      <h2 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {item.buku?.judul || "Buku"}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.status === "selesai"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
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

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.buku?.penulis || "-"}
                    </p>

                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-teal-600 dark:bg-teal-400"
                          style={{ width: `${item.persentase}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {item.persentase}% (Hlm {item.halaman_terakhir})
                      </span>
                    </div>

                    <p className="mt-1 text-[11px] text-slate-400">
                      Terakhir dibaca{" "}
                      {formatTanggalIndonesia(item.terakhir_dibaca_at)}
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
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
                  >
                    Berikutnya
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
