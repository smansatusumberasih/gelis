"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import useSWR from "swr";
import {
  CheckCircle2,
  Heart,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Star,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { useToast } from "@/components/providers/toast-provider";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import { isManagerRole, normalizeUserRole } from "@/lib/utils/role";
import { ReadingJournalForm } from "@/components/journal/reading-journal-form";
import { JournalVerificationPanel } from "@/components/journal/journal-verification-panel";
import type { JurnalLiterasi, UserRole } from "@/types/database";

const PAGE_SIZE = 20;

type JournalTab = "publik" | "saya" | "verifikasi";
type MyJournalFilter = "semua" | "sedang_dibaca" | "selesai" | "disetujui" | "revisi";

const JURNAL_LIST_COLUMNS =
  "id, user_id, buku_id, manual_book_title, manual_book_author, book_type, read_date, page_start, page_end, duration_minutes, reading_status, judul_resensi, isi_resensi, key_lesson, kutipan_favorit, quote_page, new_vocabulary, personal_reflection, rating, status_verifikasi, catatan_guru, verified_at, created_at, profiles:user_id(nama_lengkap, kelas), buku:buku_id(id, judul, penulis, cover_url)";

export default function JurnalPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<JournalTab>("publik");
  const [myFilter, setMyFilter] = useState<MyJournalFilter>("semua");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 350);
  const [page, setPage] = useState(1);

  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingJournal, setEditingJournal] = useState<JurnalLiterasi | null>(null);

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
        const normalized = normalizeUserRole(prof?.role);
        setUserRole(normalized);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const isManager = isManagerRole(userRole);
  const canVerify =
    userRole === "guru" || userRole === "pustakawan" || userRole === "admin";

  const { data, isLoading, mutate } = useSWR(
    tab === "verifikasi"
      ? null
      : ["jurnal-literasi", tab, myFilter, debouncedSearch, page],
    async () => {
      const supabase = createClient();
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const trimmed = debouncedSearch.trim();
      const sanitized = trimmed
        ? trimmed.replace(/[(),]/g, " ").replace(/[%_]/g, "\\$&").trim()
        : "";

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

        let query = supabase
          .from("jurnal_literasi")
          .select(JURNAL_LIST_COLUMNS, { count: "exact" })
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (myFilter === "sedang_dibaca" || myFilter === "selesai") {
          query = query.eq("reading_status", myFilter);
        } else if (myFilter === "disetujui" || myFilter === "revisi") {
          query = query.eq("status_verifikasi", myFilter);
        }

        if (sanitized) {
          query = query.or(
            `judul_resensi.ilike.%${sanitized}%,manual_book_title.ilike.%${sanitized}%,isi_resensi.ilike.%${sanitized}%`
          );
        }

        const { data: rows, count } = await query.range(from, to);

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

      let publicQuery = supabase
        .from("jurnal_literasi")
        .select(JURNAL_LIST_COLUMNS, { count: "exact" })
        .eq("status_verifikasi", "disetujui")
        .order("created_at", { ascending: false });

      if (sanitized) {
        publicQuery = publicQuery.or(
          `judul_resensi.ilike.%${sanitized}%,manual_book_title.ilike.%${sanitized}%,isi_resensi.ilike.%${sanitized}%`
        );
      }

      const [userRes, jurnalRes] = await Promise.all([
        supabase.auth.getUser(),
        publicQuery.range(from, to),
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
            Catat ringkasan bacaan, pesan moral, dan resensi warga SMA Negeri 1
            Sumberasih.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {userId && !isManager && (
            <button
              type="button"
              onClick={() => {
                setEditingJournal(null);
                setShowCreateModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Tulis Jurnal
            </button>
          )}

          <div className="inline-flex rounded-xl bg-slate-200/70 p-1 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setTab("publik");
                setPage(1);
              }}
              className={`rounded-lg px-3 py-2 ${
                tab === "publik"
                  ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Semua Jurnal
            </button>
            {!isManager && (
              <button
                type="button"
                onClick={() => {
                  setTab("saya");
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-2 ${
                  tab === "saya"
                    ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Jurnal Saya
              </button>
            )}
            {canVerify && (
              <button
                type="button"
                onClick={() => {
                  setTab("verifikasi");
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 ${
                  tab === "verifikasi"
                    ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verifikasi
              </button>
            )}
          </div>
        </div>
      </div>

      {tab === "verifikasi" && canVerify ? (
        <JournalVerificationPanel
          reviewerId={userId}
          canDelete={userRole === "admin"}
        />
      ) : (
        <>
          {/* Pencarian & Filter Status Jurnal Saya */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari judul buku, judul jurnal, atau isi ringkasan..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {tab === "saya" && (
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: "semua", label: "Semua" },
                    { key: "sedang_dibaca", label: "Sedang Dibaca" },
                    { key: "selesai", label: "Selesai" },
                    { key: "disetujui", label: "Terverifikasi" },
                    { key: "revisi", label: "Revisi" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => {
                      setMyFilter(f.key);
                      setPage(1);
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      myFilter === f.key
                        ? "bg-teal-700 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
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
              {data.items.map((item) => {
                const bookTitle =
                  item.buku?.judul || item.manual_book_title || "Buku";
                const canEdit =
                  tab === "saya" && item.status_verifikasi !== "disetujui";

                return (
                  <article
                    key={item.id}
                    className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.buku_id ? (
                            <Link
                              href={`/buku/${item.buku_id}`}
                              prefetch={false}
                              className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                            >
                              {bookTitle}
                            </Link>
                          ) : (
                            <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                              {bookTitle}
                            </span>
                          )}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {item.book_type === "cetak" ? "Cetak" : "Digital"}
                          </span>
                        </div>
                        <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">
                          {item.judul_resensi}
                        </h2>
                      </div>
                      {item.rating ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                          {item.rating}
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {item.isi_resensi}
                    </p>

                    {item.key_lesson && (
                      <p className="mt-2 text-xs text-teal-800 dark:text-teal-300">
                        <strong>Pesan Moral / Wawasan:</strong> {item.key_lesson}
                      </p>
                    )}

                    {item.kutipan_favorit && (
                      <blockquote className="mt-2.5 border-l-2 border-teal-600 pl-3 text-xs italic text-slate-600 dark:text-slate-400">
                        &ldquo;{item.kutipan_favorit}&rdquo;
                        {item.quote_page ? ` (hlm ${item.quote_page})` : ""}
                      </blockquote>
                    )}

                    {tab === "saya" && item.catatan_guru && (
                      <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                        <strong>Catatan Guru:</strong> {item.catatan_guru}
                      </div>
                    )}

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        {item.profiles?.nama_lengkap || "Siswa"}{" "}
                        {item.profiles?.kelas ? `• ${item.profiles.kelas}` : ""}
                        {item.page_start && item.page_end
                          ? ` • Hlm ${item.page_start}–${item.page_end}`
                          : ""}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingJournal(item);
                              setShowCreateModal(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-200 dark:bg-sky-950 dark:text-sky-300"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                        )}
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
                              data.likedIds.has(item.id)
                                ? "fill-rose-500 text-rose-500"
                                : ""
                            }`}
                          />
                          {data.likeCounts[item.id] ?? 0}
                        </button>
                        {tab === "saya" && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              item.status_verifikasi === "disetujui"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : item.status_verifikasi === "revisi"
                                  ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                  : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {item.status_verifikasi === "disetujui"
                              ? "Terverifikasi"
                              : item.status_verifikasi === "revisi"
                                ? "Perlu Revisi"
                                : "Menunggu"}
                          </span>
                        )}
                        <span>
                          {formatTanggalIndonesia(
                            item.read_date || item.created_at
                          )}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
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
        </>
      )}

      {/* Modal Tambah / Edit Jurnal Buku */}
      {showCreateModal && userId && !isManager && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl dark:border dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
                <NotebookPen className="h-5 w-5 text-teal-700 dark:text-teal-400" />
                {editingJournal
                  ? "Edit Jurnal Literasi"
                  : "Tulis Jurnal Buku Baru"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowCreateModal(false);
                  setEditingJournal(null);
                }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Tutup form jurnal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ReadingJournalForm
              userId={userId}
              editingJournal={editingJournal}
              onCancel={() => {
                setShowCreateModal(false);
                setEditingJournal(null);
              }}
              onSaved={() => {
                setShowCreateModal(false);
                setEditingJournal(null);
                setTab("saya");
                void mutate();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
