"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import useSWR from "swr";
import {
  Award,
  BookCopy,
  BookMarked,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  PenTool,
  Sparkles,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getMasterCache, setMasterCache } from "@/lib/cache/local-master";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import { useToast } from "@/components/providers/toast-provider";
import type {
  BookmarkItem,
  InfoSekolah,
  ProgresBaca,
  SirkulasiFisik,
} from "@/types/database";

type ShelfTab = "sedang" | "ingin" | "selesai" | "fisik";
const DEFAULT_TARGET_SEMESTER = 4;

export default function RakBukukuPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<ShelfTab>("sedang");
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

  const { data, isLoading, mutate } = useSWR(
    "rak-bukuku",
    async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return {
          signedIn: false,
          progresList: [] as ProgresBaca[],
          bookmarks: [] as BookmarkItem[],
          physicalLoans: [] as SirkulasiFisik[],
          approvedJurnals: 0,
        };
      }

      const [progRes, bmRes, jurnalRes, fisikRes] = await Promise.all([
        supabase
          .from("progres_baca")
          .select(
            "id, user_id, buku_id, halaman_terakhir, total_halaman, persentase, status, terakhir_dibaca_at, buku:buku_id(id, judul, penulis, cover_url, jumlah_halaman)"
          )
          .eq("user_id", user.id)
          .order("terakhir_dibaca_at", { ascending: false })
          .limit(100),
        supabase
          .from("bookmark")
          .select(
            "id, buku_id, created_at, buku:buku_id(id, judul, penulis, kategori_id, kelas_target, jumlah_halaman, cover_url, total_dibaca, status, created_at, kategori:kategori_id(id, nama, slug, warna))"
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("jurnal_literasi")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("status_verifikasi", "disetujui"),
        supabase
          .from("sirkulasi_fisik")
          .select(
            "id, buku_id, judul_buku, peminjam_id, nama_peminjam, kelas_peminjam, tanggal_pinjam, tanggal_jatuh_tempo, tanggal_kembali, perpanjangan_ke, status, catatan, created_at"
          )
          .eq("peminjam_id", user.id)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      return {
        signedIn: true,
        progresList: (progRes.data as unknown as ProgresBaca[]) ?? [],
        bookmarks: (bmRes.data as unknown as BookmarkItem[]) ?? [],
        physicalLoans: (fisikRes.data as unknown as SirkulasiFisik[]) ?? [],
        approvedJurnals: jurnalRes.count ?? 0,
      };
    },
    {
      dedupingInterval: 0,
      revalidateOnMount: true,
      revalidateOnFocus: true,
      revalidateOnReconnect: false,
    }
  );

  async function handleRemoveBookmark(id: string) {
    const supabase = createClient();
    const { error } = await supabase.from("bookmark").delete().eq("id", id);
    if (error) {
      showToast("Gagal menghapus buku dari daftar Ingin Dibaca.", "error");
      return;
    }
    showToast("Dihapus dari daftar Ingin Dibaca.", "info");
    mutate();
  }

  const sedangDibaca = (data?.progresList ?? []).filter(
    (p) => p.status === "sedang_dibaca"
  );
  const selesaiDibaca = (data?.progresList ?? []).filter(
    (p) => p.status === "selesai"
  );
  const inginDibaca = data?.bookmarks ?? [];
  const pinjamanFisik = data?.physicalLoans ?? [];

  const completed = selesaiDibaca.length;
  const totalRead = (data?.progresList ?? []).length;
  const approvedJurnals = data?.approvedJurnals ?? 0;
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
          <BookMarked className="h-6 w-6 text-teal-700 dark:text-teal-400" />
          Rak Buku & Dasbor Literasi
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Kelola daftar ingin dibaca, pantau progres membaca, dan lihat target
          literasi semestermu.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : !data?.signedIn ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Masuk dengan akun anggota untuk mengakses Rak Buku dan Dasbor
            Literasi.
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
          {/* Dasbor Target & Lencana */}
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
                  {approvedJurnals} jurnal disetujui • {inginDibaca.length}{" "}
                  tersimpan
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

          {/* Tab Rak Buku */}
          <div className="inline-flex flex-wrap rounded-xl bg-slate-200/70 p-1 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab("sedang")}
              className={`rounded-lg px-3.5 py-2 ${
                tab === "sedang"
                  ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Sedang Dibaca ({sedangDibaca.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("ingin")}
              className={`rounded-lg px-3.5 py-2 ${
                tab === "ingin"
                  ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Ingin Dibaca ({inginDibaca.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("selesai")}
              className={`rounded-lg px-3.5 py-2 ${
                tab === "selesai"
                  ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Selesai Dibaca ({selesaiDibaca.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("fisik")}
              className={`rounded-lg px-3.5 py-2 ${
                tab === "fisik"
                  ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Pinjaman Buku ({pinjamanFisik.length})
            </button>
          </div>

          {tab === "fisik" ? (
            pinjamanFisik.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
                <BookCopy className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Belum ada catatan peminjaman buku.
                </p>
                <Link
                  href="/"
                  prefetch={false}
                  className="mt-3 inline-block text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                >
                  Lihat Katalog Buku
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {pinjamanFisik.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {item.buku_id ? "Buku Elektronik" : "Buku Cetak"}
                        </span>
                      </div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {item.judul_buku}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Pinjam: {formatTanggalIndonesia(item.tanggal_pinjam)} •
                        Jatuh tempo:{" "}
                        {formatTanggalIndonesia(item.tanggal_jatuh_tempo)}
                        {item.perpanjangan_ke > 0
                          ? ` (Perpanjang ${item.perpanjangan_ke}x)`
                          : ""}
                      </p>
                      {item.tanggal_kembali && (
                        <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                          Dikembalikan{" "}
                          {formatTanggalIndonesia(item.tanggal_kembali)}
                        </p>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.status === "kembali"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : item.status === "terlambat"
                            ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                      }`}
                    >
                      {item.status === "kembali"
                        ? "Sudah Kembali"
                        : item.status === "terlambat"
                          ? "Terlambat"
                          : "Sedang Dipinjam"}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : tab === "ingin" ? (
            inginDibaca.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
                <Bookmark className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Belum ada buku yang ditandai ingin dibaca.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {inginDibaca.map(
                  (item) =>
                    item.buku && (
                      <div
                        key={item.id}
                        className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                      >
                        <Link
                          href={`/buku/${item.buku_id}`}
                          prefetch={false}
                          className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800"
                        >
                          {item.buku.cover_url ? (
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
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/buku/${item.buku_id}`}
                            prefetch={false}
                            className="line-clamp-1 text-sm font-bold text-slate-900 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-400"
                          >
                            {item.buku.judul}
                          </Link>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {item.buku.penulis}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            Disimpan {formatTanggalIndonesia(item.created_at)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveBookmark(item.id)}
                          title="Hapus dari daftar"
                          className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )
                )}
              </div>
            )
          ) : (
            (() => {
              const list = tab === "sedang" ? sedangDibaca : selesaiDibaca;
              if (list.length === 0) {
                return (
                  <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
                    <BookOpen className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {tab === "sedang"
                        ? "Belum ada buku yang sedang dibaca."
                        : "Belum ada buku yang selesai dibaca."}
                    </p>
                    <Link
                      href="/"
                      prefetch={false}
                      className="mt-3 inline-block text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                    >
                      Jelajahi Katalog Buku
                    </Link>
                  </div>
                );
              }
              return (
                <div className="space-y-3">
                  {list.map((item) => (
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
                            {item.status === "selesai"
                              ? "Selesai"
                              : "Sedang Dibaca"}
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
                </div>
              );
            })()
          )}
        </>
      )}
    </div>
  );
}
