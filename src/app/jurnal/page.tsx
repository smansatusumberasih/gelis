"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { Heart, NotebookPen, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import type { JurnalLiterasi } from "@/types/database";

const PAGE_SIZE = 20;

export default function JurnalPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<"publik" | "saya">("publik");
  const [page, setPage] = useState(1);

  const { data, isLoading, mutate } = useSWR(
    ["jurnal-literasi", tab, page],
    async () => {
      const supabase = createClient();
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      if (tab === "saya") {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user)
          return {
            items: [] as JurnalLiterasi[],
            total: 0,
            needsAuth: true,
            likeCounts: {} as Record<string, number>,
            likedIds: new Set<string>(),
            userId: null as string | null,
          };

        const { data: rows, count } = await supabase
          .from("jurnal_literasi")
          .select(
            "id, user_id, buku_id, judul_resensi, isi_resensi, kutipan_favorit, rating, status_verifikasi, catatan_guru, created_at, profiles:user_id(nama_lengkap, kelas), buku:buku_id(id, judul, penulis, cover_url)",
            { count: "exact" }
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .range(from, to);

        const items = (rows as unknown as JurnalLiterasi[]) ?? [];
        const jurnalIds = items.map((i) => i.id);

        const likeCounts: Record<string, number> = {};
        const likedIds = new Set<string>();

        if (jurnalIds.length > 0) {
          const { data: likes } = await supabase
            .from("jurnal_like")
            .select("jurnal_id, user_id")
            .in("jurnal_id", jurnalIds);

          for (const l of likes ?? []) {
            likeCounts[l.jurnal_id] = (likeCounts[l.jurnal_id] ?? 0) + 1;
            if (l.user_id === user.id) {
              likedIds.add(l.jurnal_id);
            }
          }
        }

        return {
          items,
          total: count ?? 0,
          needsAuth: false,
          likeCounts,
          likedIds,
          userId: user.id,
        };
      }

      const [userRes, jurnalRes] = await Promise.all([
        supabase.auth.getUser(),
        supabase
          .from("jurnal_literasi")
          .select(
            "id, user_id, buku_id, judul_resensi, isi_resensi, kutipan_favorit, rating, status_verifikasi, catatan_guru, created_at, profiles:user_id(nama_lengkap, kelas), buku:buku_id(id, judul, penulis, cover_url)",
            { count: "exact" }
          )
          .eq("status_verifikasi", "disetujui")
          .order("created_at", { ascending: false })
          .range(from, to),
      ]);

      const user = userRes.data.user;
      const items = (jurnalRes.data as unknown as JurnalLiterasi[]) ?? [];
      const jurnalIds = items.map((i) => i.id);

      const likeCounts: Record<string, number> = {};
      const likedIds = new Set<string>();

      if (jurnalIds.length > 0) {
        const { data: likes } = await supabase
          .from("jurnal_like")
          .select("jurnal_id, user_id")
          .in("jurnal_id", jurnalIds);

        for (const l of likes ?? []) {
          likeCounts[l.jurnal_id] = (likeCounts[l.jurnal_id] ?? 0) + 1;
          if (user && l.user_id === user.id) {
            likedIds.add(l.jurnal_id);
          }
        }
      }

      return {
        items,
        total: jurnalRes.count ?? 0,
        needsAuth: false,
        likeCounts,
        likedIds,
        userId: user?.id ?? null,
      };
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  async function toggleLike(jurnalId: string) {
    if (!data?.userId) {
      showToast("Silakan masuk terlebih dahulu untuk menyukai resensi.", "info");
      return;
    }
    const supabase = createClient();
    const alreadyLiked = data.likedIds.has(jurnalId);
    if (alreadyLiked) {
      const { error } = await supabase
        .from("jurnal_like")
        .delete()
        .eq("jurnal_id", jurnalId)
        .eq("user_id", data.userId);
      if (error) {
        showToast("Gagal membatalkan suka.", "error");
        return;
      }
    } else {
      const { error } = await supabase
        .from("jurnal_like")
        .insert({ jurnal_id: jurnalId, user_id: data.userId });
      if (error) {
        showToast("Gagal menyukai resensi.", "error");
        return;
      }
    }
    mutate();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            <NotebookPen className="h-6 w-6 text-teal-700 dark:text-teal-400" />
            Jurnal Literasi Siswa
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Kumpulan resensi singkat dan catatan baca warga SMA Negeri 1
            Sumberasih.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/70 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab("publik");
              setPage(1);
            }}
            className={`rounded-lg px-3.5 py-2 ${
              tab === "publik"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Terverifikasi
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("saya");
              setPage(1);
            }}
            className={`rounded-lg px-3.5 py-2 ${
              tab === "saya"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Jurnal Saya
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : data?.needsAuth ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Silakan masuk untuk melihat daftar jurnal literasi pribadimu.
          </p>
          <Link
            href="/masuk"
            prefetch={false}
            className="mt-4 inline-block rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Masuk Sekarang
          </Link>
        </div>
      ) : !data?.items.length ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          Belum ada jurnal literasi pada kategori ini.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.items.map((item) => (
            <article
              key={item.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/buku/${item.buku_id}`}
                    prefetch={false}
                    className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                  >
                    {item.buku?.judul || "Buku"}
                  </Link>
                  <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">
                    {item.judul_resensi}
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                  {item.rating}
                </span>
              </div>

              <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {item.isi_resensi}
              </p>

              {item.kutipan_favorit && (
                <blockquote className="mt-3 border-l-2 border-teal-600 pl-3 text-xs italic text-slate-600 dark:text-slate-400">
                  &ldquo;{item.kutipan_favorit}&rdquo;
                </blockquote>
              )}

              <div className="mt-auto flex items-center justify-between pt-4 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {item.profiles?.nama_lengkap || "Siswa"}{" "}
                  {item.profiles?.kelas ? `• ${item.profiles.kelas}` : ""}
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleLike(item.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                      data.likedIds.has(item.id)
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                        : "bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                    title="Sukai resensi ini"
                  >
                    <Heart
                      className={`h-3 w-3 ${
                        data.likedIds.has(item.id) ? "fill-rose-500 text-rose-500" : ""
                      }`}
                    />
                    {data.likeCounts[item.id] ?? 0}
                  </button>
                  {tab === "saya" && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        item.status_verifikasi === "disetujui"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {item.status_verifikasi === "disetujui"
                        ? "Disetujui"
                        : "Menunggu"}
                    </span>
                  )}
                  <span>{formatTanggalIndonesia(item.created_at)}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {(data?.total ?? 0) > PAGE_SIZE && (
        <div className="flex justify-center gap-2 pt-2">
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
            disabled={page * PAGE_SIZE >= (data?.total ?? 0)}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
          >
            Berikutnya
          </button>
        </div>
      )}
    </div>
  );
}
