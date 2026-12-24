"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import useSWR from "swr";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CATALOG_PAGE_SIZE,
  fetchAllKategori,
  fetchBukuCatalog,
  fetchBukuDetail,
  isMissingUrutanColumnError,
} from "@/lib/queries/catalog";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import { normalizeUserRole } from "@/lib/utils/role";
import { extractStoragePath } from "@/lib/utils/storage";
import { useToast } from "@/components/providers/toast-provider";
import type {
  BukuDetail,
  BukuKatalogItem,
  JurnalLiterasi,
  Kategori,
  LeaderboardKelas,
  UserRole,
} from "@/types/database";

// Lazy load modal, grafik, export Excel, anggota & sirkulasi di sisi browser
const BookFormModal = dynamic(
  () =>
    import("@/components/admin/book-form-modal").then((m) => m.BookFormModal),
  { ssr: false }
);

const LiteracyStatsChart = dynamic(
  () =>
    import("@/components/admin/literacy-stats-chart").then(
      (m) => m.LiteracyStatsChart
    ),
  { ssr: false }
);

const ExportRecapButton = dynamic(
  () =>
    import("@/components/admin/export-recap-button").then(
      (m) => m.ExportRecapButton
    ),
  { ssr: false }
);

const MembersManager = dynamic(
  () =>
    import("@/components/admin/members-manager").then((m) => m.MembersManager),
  { ssr: false }
);

const CirculationManager = dynamic(
  () =>
    import("@/components/admin/circulation-manager").then(
      (m) => m.CirculationManager
    ),
  { ssr: false }
);

const SystemSettings = dynamic(
  () =>
    import("@/components/admin/system-settings").then((m) => m.SystemSettings),
  { ssr: false }
);

const PhysicalBooksManager = dynamic(
  () =>
    import("@/components/admin/physical-books-manager").then(
      (m) => m.PhysicalBooksManager
    ),
  { ssr: false }
);

type AdminTab =
  | "buku"
  | "rekap"
  | "analitik"
  | "anggota"
  | "sirkulasi"
  | "pengaturan";

export default function AdminPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [currentRole, setCurrentRole] = useState<UserRole>("pustakawan");
  const [activeTab, setActiveTab] = useState<AdminTab>("buku");
  const [bookSubTab, setBookSubTab] = useState<"elektronik" | "cetak">(
    "elektronik"
  );
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 350);
  const [bookPage, setBookPage] = useState(1);
  const [jurnalPage, setJurnalPage] = useState(1);
  const [kategoriList, setKategoriList] = useState<Kategori[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingBook, setEditingBook] = useState<BukuDetail | null>(null);
  const [draftOrders, setDraftOrders] = useState<Record<string, string>>({});
  const [savingOrderIds, setSavingOrderIds] = useState<Record<string, boolean>>({});
  const [savingBulkOrder, setSavingBulkOrder] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function checkAdmin() {
      try {
        let userId: string | null = null;
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user?.id) {
          userId = user.id;
        } else {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          userId = session?.user?.id ?? null;
        }

        if (!active) return;

        if (!userId) {
          setAuthorized(false);
          return;
        }

        const [profileResult, katResult] = await Promise.allSettled([
          supabase
            .from("profiles")
            .select("role")
            .eq("id", userId)
            .maybeSingle(),
          fetchAllKategori(supabase),
        ]);

        if (!active) return;

        if (katResult.status === "fulfilled") {
          setKategoriList(katResult.value);
        }

        const rawRole =
          profileResult.status === "fulfilled"
            ? profileResult.value.data?.role
            : null;
        const role = normalizeUserRole(rawRole);

        if (role === "admin" || role === "pustakawan") {
          setCurrentRole(role);
          setAuthorized(true);
        } else if (
          profileResult.status === "fulfilled" &&
          !profileResult.value.error
        ) {
          setAuthorized(false);
        }
      } catch {
        if (active) setAuthorized(false);
      }
    }

    checkAdmin();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_OUT") {
        setAuthorized(null);
        router.replace("/");
      } else if (!session?.user) {
        if (event !== "INITIAL_SESSION") {
          setAuthorized(false);
        }
      } else {
        checkAdmin();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  const {
    data: bookData,
    mutate: mutateBooks,
    isLoading: loadingBooks,
  } = useSWR(
    authorized ? ["admin-buku", bookPage, debouncedSearch] : null,
    async () => {
      const supabase = createClient();
      return fetchBukuCatalog(supabase, {
        page: bookPage,
        search: debouncedSearch,
        includeArchived: true,
      });
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  const {
    data: recapData,
    mutate: mutateRecap,
    isLoading: loadingRecap,
  } = useSWR(
    authorized && (activeTab === "rekap" || activeTab === "analitik")
      ? ["admin-rekap", jurnalPage]
      : null,
    async () => {
      const supabase = createClient();
      const from = (jurnalPage - 1) * CATALOG_PAGE_SIZE;
      const to = from + CATALOG_PAGE_SIZE - 1;

      const [
        jurnalRes,
        progressCountRes,
        approvedCountRes,
        pendingCountRes,
        topBukuRes,
        kelasStatsRes,
      ] = await Promise.all([
        supabase
          .from("jurnal_literasi")
          .select(
            "id, user_id, buku_id, judul_resensi, isi_resensi, kutipan_favorit, rating, status_verifikasi, catatan_guru, created_at, profiles:user_id(nama_lengkap, kelas), buku:buku_id(id, judul, penulis, cover_url)",
            { count: "exact" }
          )
          .order("created_at", { ascending: false })
          .range(from, to),
        supabase
          .from("progres_baca")
          .select("id", { count: "exact", head: true }),
        supabase
          .from("jurnal_literasi")
          .select("id", { count: "exact", head: true })
          .eq("status_verifikasi", "disetujui"),
        supabase
          .from("jurnal_literasi")
          .select("id", { count: "exact", head: true })
          .eq("status_verifikasi", "menunggu"),
        supabase
          .from("buku")
          .select("id, judul, penulis, total_dibaca")
          .order("total_dibaca", { ascending: false })
          .limit(5),
        supabase.rpc("get_leaderboard_kelas"),
      ]);

      return {
        jurnals: (jurnalRes.data as unknown as JurnalLiterasi[]) ?? [],
        totalJurnals: jurnalRes.count ?? 0,
        totalDibaca: progressCountRes.count ?? 0,
        totalDisetujui: approvedCountRes.count ?? 0,
        totalMenunggu: pendingCountRes.count ?? 0,
        topBuku: (topBukuRes.data as unknown as BukuKatalogItem[]) ?? [],
        kelasStats: (kelasStatsRes.data as LeaderboardKelas[]) ?? [],
      };
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  async function handleEditBook(id: string) {
    try {
      const supabase = createClient();
      const data = await fetchBukuDetail(supabase, id);
      if (data) {
        setEditingBook(data);
        setShowModal(true);
      }
    } catch {
      showToast("Gagal memuat detail buku.", "error");
    }
  }

  function getDirtyOrderUpdates(): Array<{ id: string; urutan: number }> {
    const items = bookData?.items ?? [];
    const updates: Array<{ id: string; urutan: number }> = [];
    for (const item of items) {
      const draft = draftOrders[item.id];
      if (draft === undefined || draft.trim() === "") continue;
      const parsed = Number(draft);
      if (!Number.isFinite(parsed)) continue;
      const normalized = Math.trunc(parsed);
      if (normalized !== (item.urutan ?? 0)) {
        updates.push({ id: item.id, urutan: normalized });
      }
    }
    return updates;
  }

  async function saveBookOrders(
    updates: Array<{ id: string; urutan: number }>,
    options?: { bulk?: boolean }
  ) {
    if (updates.length === 0) return;

    if (options?.bulk) {
      setSavingBulkOrder(true);
    } else {
      setSavingOrderIds((prev) => {
        const next = { ...prev };
        for (const u of updates) next[u.id] = true;
        return next;
      });
    }

    try {
      const supabase = createClient();
      const results = await Promise.all(
        updates.map(({ id, urutan }) =>
          supabase.from("buku").update({ urutan }).eq("id", id)
        )
      );

      const firstError = results.find((r) => r.error)?.error;
      if (firstError) {
        if (isMissingUrutanColumnError(firstError)) {
          showToast(
            "Kolom urutan belum tersedia di database. Jalankan supabase/upgrade_buku_urutan.sql di SQL Editor Supabase terlebih dahulu.",
            "error"
          );
          return;
        }
        showToast("Gagal menyimpan urutan buku: " + firstError.message, "error");
        return;
      }

      setDraftOrders((prev) => {
        const next = { ...prev };
        for (const u of updates) delete next[u.id];
        return next;
      });
      await mutateBooks();
      showToast("Urutan tampil buku berhasil diperbarui.", "success");
    } finally {
      if (options?.bulk) {
        setSavingBulkOrder(false);
      } else {
        setSavingOrderIds((prev) => {
          const next = { ...prev };
          for (const u of updates) delete next[u.id];
          return next;
        });
      }
    }
  }

  async function handleSaveSingleOrder(item: BukuKatalogItem) {
    const raw = draftOrders[item.id];
    if (raw === undefined || raw.trim() === "") return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      showToast("Urutan harus berupa angka yang valid.", "error");
      return;
    }
    const normalized = Math.trunc(parsed);
    if (normalized === (item.urutan ?? 0)) {
      setDraftOrders((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      return;
    }
    await saveBookOrders([{ id: item.id, urutan: normalized }]);
  }

  async function handleMoveBookOrder(index: number, direction: -1 | 1) {
    const items = bookData?.items ?? [];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    const current = items[index];
    const neighbor = items[targetIndex];
    const currentOrder = current.urutan ?? 0;
    const neighborOrder = neighbor.urutan ?? 0;

    let updates: Array<{ id: string; urutan: number }>;
    if (currentOrder !== neighborOrder) {
      updates = [
        { id: current.id, urutan: neighborOrder },
        { id: neighbor.id, urutan: currentOrder },
      ];
    } else if (direction === -1) {
      updates = [
        { id: current.id, urutan: currentOrder },
        { id: neighbor.id, urutan: currentOrder + 1 },
      ];
    } else {
      updates = [
        { id: current.id, urutan: neighborOrder + 1 },
        { id: neighbor.id, urutan: neighborOrder },
      ];
    }

    await saveBookOrders(updates);
  }

  async function handleDeleteBook(id: string, judul: string) {
    if (!window.confirm(`Hapus buku "${judul}" secara permanen?`)) return;
    const supabase = createClient();

    // Ambil URL cover & PDF untuk membersihkan file yatim di Supabase Storage
    const { data: bookRow } = await supabase
      .from("buku")
      .select("cover_url, pdf_url, sumber_pdf")
      .eq("id", id)
      .maybeSingle();

    const { error } = await supabase.from("buku").delete().eq("id", id);
    if (error) {
      showToast("Gagal menghapus buku: " + error.message, "error");
      return;
    }

    const coverPath = extractStoragePath(bookRow?.cover_url, "covers");
    if (coverPath) {
      await supabase.storage.from("covers").remove([coverPath]);
    }
    if (bookRow?.sumber_pdf === "storage") {
      const pdfPath = extractStoragePath(bookRow?.pdf_url, "ebooks");
      if (pdfPath) {
        await supabase.storage.from("ebooks").remove([pdfPath]);
      }
    }

    showToast(`Buku "${judul}" berhasil dihapus.`, "success");
    mutateBooks();
  }

  async function handleApproveJurnal(id: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("jurnal_literasi")
      .update({ status_verifikasi: "disetujui" })
      .eq("id", id);
    if (error) {
      showToast("Gagal menyetujui jurnal: " + error.message, "error");
      return;
    }
    showToast("Jurnal literasi disetujui!", "success");
    mutateRecap();
  }

  async function handleDeleteJurnal(id: string) {
    if (!window.confirm("Hapus resensi siswa ini secara permanen?")) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("jurnal_literasi")
      .delete()
      .eq("id", id);
    if (error) {
      showToast("Gagal menghapus jurnal: " + error.message, "error");
      return;
    }
    showToast("Jurnal literasi dihapus.", "info");
    mutateRecap();
  }

  if (authorized === null) {
    return (
      <div className="h-64 animate-pulse rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
    );
  }

  if (!authorized) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center dark:border-amber-800/60 dark:bg-amber-950/40">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-600 dark:text-amber-400" />
        <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Akses Terbatas — Panel Pustakawan
        </h1>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          Halaman ini hanya dapat diakses oleh akun dengan peran{" "}
          <strong>admin</strong> atau <strong>pustakawan</strong>.
        </p>
        <Link
          href="/"
          prefetch={false}
          className="mt-4 inline-block rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white"
        >
          Kembali ke Katalog
        </Link>
      </div>
    );
  }

  const isAdmin = currentRole === "admin";
  const baseTabs = [
    { id: "buku", label: "Koleksi Buku" },
    { id: "sirkulasi", label: "Sirkulasi Buku" },
    { id: "rekap", label: "Moderasi & Rekap" },
    { id: "analitik", label: "Analitik" },
    { id: "anggota", label: "Anggota" },
  ] as const;
  const visibleTabs = isAdmin
    ? ([...baseTabs, { id: "pengaturan", label: "Pengaturan Sistem" }] as const)
    : baseTabs;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="h-6 w-6 text-amber-600 dark:text-amber-400" />
            {isAdmin ? "Panel Administrator Sistem" : "Panel Pustakawan"}
          </h1>
          {!isAdmin && (
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Kelola koleksi buku, sirkulasi peminjaman buku, moderasi &amp; rekap
              jurnal, analitik, dan anggota.
            </p>
          )}
        </div>

        <div className="inline-flex flex-wrap rounded-xl bg-slate-200/70 p-1 text-xs font-semibold dark:bg-slate-800">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-lg px-3 py-2 ${
                activeTab === t.id
                  ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "buku" && (() => {
        const dirtyUpdates = getDirtyOrderUpdates();
        const bookItems = bookData?.items ?? [];
        return (
        <section className="space-y-4">
          <div className="inline-flex flex-wrap rounded-xl bg-slate-200/70 p-1 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setBookSubTab("elektronik")}
              className={`rounded-lg px-3.5 py-2 ${
                bookSubTab === "elektronik"
                  ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Koleksi Buku Elektronik
            </button>
            <button
              type="button"
              onClick={() => setBookSubTab("cetak")}
              className={`rounded-lg px-3.5 py-2 ${
                bookSubTab === "cetak"
                  ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Koleksi Buku Cetak
            </button>
          </div>

          {bookSubTab === "cetak" ? (
            <PhysicalBooksManager />
          ) : (
            <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setBookPage(1);
                }}
                placeholder="Cari judul atau penulis..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-4 pl-10 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {dirtyUpdates.length > 0 && (
                <button
                  type="button"
                  disabled={savingBulkOrder}
                  onClick={() => saveBookOrders(dirtyUpdates, { bulk: true })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-teal-700 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
                >
                  {savingBulkOrder ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Simpan Urutan ({dirtyUpdates.length})
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setEditingBook(null);
                  setShowModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <Plus className="h-4 w-4" />
                Tambah Buku
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Atur angka pada kolom <strong>Urutan</strong> atau gunakan tombol panah untuk menentukan urutan tampil di katalog (angka lebih kecil tampil lebih awal).
          </p>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="w-40 px-4 py-3">Urutan</th>
                  <th className="px-4 py-3">Judul & Penulis</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loadingBooks ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Memuat daftar koleksi...
                    </td>
                  </tr>
                ) : !bookItems.length ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Belum ada koleksi buku.
                    </td>
                  </tr>
                ) : (
                  bookItems.map((item, idx) => {
                    const currentOrder = item.urutan ?? 0;
                    const draftVal = draftOrders[item.id];
                    const displayVal = draftVal ?? String(currentOrder);
                    const parsedDraft = Number(displayVal);
                    const isDirty =
                      draftVal !== undefined &&
                      draftVal.trim() !== "" &&
                      Number.isFinite(parsedDraft) &&
                      Math.trunc(parsedDraft) !== currentOrder;
                    const isRowSaving = Boolean(savingOrderIds[item.id]) || savingBulkOrder;

                    return (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            aria-label={`Urutan tampil ${item.judul}`}
                            value={displayVal}
                            disabled={isRowSaving}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftOrders((prev) => ({ ...prev, [item.id]: val }));
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleSaveSingleOrder(item);
                              } else if (e.key === "Escape") {
                                setDraftOrders((prev) => {
                                  const next = { ...prev };
                                  delete next[item.id];
                                  return next;
                                });
                              }
                            }}
                            className={`w-16 rounded-lg border px-2 py-1 text-center text-xs font-semibold focus:border-teal-600 focus:outline-none disabled:opacity-50 dark:bg-slate-800 dark:text-slate-100 ${
                              isDirty
                                ? "border-teal-600 bg-teal-50/60 dark:border-teal-500 dark:bg-teal-950/40"
                                : "border-slate-200 bg-white dark:border-slate-700"
                            }`}
                          />

                          <div className="flex flex-col">
                            <button
                              type="button"
                              disabled={idx === 0 || isRowSaving}
                              onClick={() => handleMoveBookOrder(idx, -1)}
                              title="Naikkan urutan"
                              aria-label={`Naikkan urutan ${item.judul}`}
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === bookItems.length - 1 || isRowSaving}
                              onClick={() => handleMoveBookOrder(idx, 1)}
                              title="Turunkan urutan"
                              aria-label={`Turunkan urutan ${item.judul}`}
                              className="rounded p-0.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </div>

                          {isDirty && (
                            <button
                              type="button"
                              disabled={isRowSaving}
                              onClick={() => handleSaveSingleOrder(item)}
                              title="Simpan urutan baris ini"
                              aria-label={`Simpan urutan ${item.judul}`}
                              className="rounded-lg bg-teal-700 p-1 text-white hover:bg-teal-800 disabled:opacity-50"
                            >
                              {savingOrderIds[item.id] ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/buku/${item.id}`}
                          prefetch={false}
                          className="font-semibold text-slate-900 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-400"
                        >
                          {item.judul}
                        </Link>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{item.penulis}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {item.kategori?.nama || "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {item.kelas_target}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            item.status === "tersedia"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditBook(item.id)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="Edit buku"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteBook(item.id, item.judul)}
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950"
                              title="Hapus buku"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {(bookData?.total ?? 0) > CATALOG_PAGE_SIZE && (
            <div className="flex justify-center gap-2">
              <button
                type="button"
                disabled={bookPage <= 1}
                onClick={() => setBookPage((p) => p - 1)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={bookPage * CATALOG_PAGE_SIZE >= (bookData?.total ?? 0)}
                onClick={() => setBookPage((p) => p + 1)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                Berikutnya
              </button>
            </div>
          )}
            </>
          )}
        </section>
        );
      })()}

      {activeTab === "rekap" && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Rekap & Verifikasi Jurnal Literasi
            </h2>
            <ExportRecapButton totalCount={recapData?.totalJurnals ?? 0} />
          </div>

          <LiteracyStatsChart
            totalBuku={bookData?.total ?? 0}
            totalDibaca={recapData?.totalDibaca ?? 0}
            totalJurnalDisetujui={recapData?.totalDisetujui ?? 0}
            totalJurnalMenunggu={recapData?.totalMenunggu ?? 0}
          />

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Buku & Resensi</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Verifikasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loadingRecap ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Memuat rekap literasi...
                    </td>
                  </tr>
                ) : !recapData?.jurnals.length ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Belum ada jurnal literasi masuk.
                    </td>
                  </tr>
                ) : (
                  recapData.jurnals.map((j) => (
                    <tr key={j.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {j.profiles?.nama_lengkap || "Siswa"}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {j.profiles?.kelas || "-"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                          {j.buku?.judul || "Buku"}
                        </p>
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          {j.judul_resensi}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {formatTanggalIndonesia(j.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            j.status_verifikasi === "disetujui"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {j.status_verifikasi}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {j.status_verifikasi !== "disetujui" && (
                            <button
                              type="button"
                              onClick={() => handleApproveJurnal(j.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Setujui
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDeleteJurnal(j.id)}
                              title="Hapus resensi"
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {(recapData?.totalJurnals ?? 0) > CATALOG_PAGE_SIZE && (
            <div className="flex justify-center gap-2">
              <button
                type="button"
                disabled={jurnalPage <= 1}
                onClick={() => setJurnalPage((p) => p - 1)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={
                  jurnalPage * CATALOG_PAGE_SIZE >=
                  (recapData?.totalJurnals ?? 0)
                }
                onClick={() => setJurnalPage((p) => p + 1)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
              >
                Berikutnya
              </button>
            </div>
          )}
        </section>
      )}

      {activeTab === "analitik" && (
        <section className="space-y-5">
          <LiteracyStatsChart
            totalBuku={bookData?.total ?? 0}
            totalDibaca={recapData?.totalDibaca ?? 0}
            totalJurnalDisetujui={recapData?.totalDisetujui ?? 0}
            totalJurnalMenunggu={recapData?.totalMenunggu ?? 0}
          />

          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Buku Paling Sering Dibaca
              </h3>
              <div className="mt-3 space-y-2.5">
                {!(recapData?.topBuku ?? []).length ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">Belum ada data baca.</p>
                ) : (
                  (recapData?.topBuku ?? []).map((b, i) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {i + 1}. {b.judul}
                      </span>
                      <span className="shrink-0 rounded-full bg-teal-50 px-2.5 py-0.5 font-bold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                        {b.total_dibaca}x
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Progres Literasi per Kelas
              </h3>
              <div className="mt-3 space-y-2.5">
                {!(recapData?.kelasStats ?? []).length ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Belum ada progres per kelas.
                  </p>
                ) : (
                  (recapData?.kelasStats ?? []).slice(0, 8).map((k) => (
                    <div
                      key={k.kelas}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Kelas {k.kelas}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {k.buku_selesai} selesai • {k.total_jurnal} jurnal
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {activeTab === "anggota" && (
        <MembersManager currentRole={currentRole} />
      )}

      {activeTab === "sirkulasi" && (
        <CirculationManager
          onOpenPrintCollection={() => {
            setActiveTab("buku");
            setBookSubTab("cetak");
          }}
        />
      )}

      {activeTab === "pengaturan" && isAdmin && <SystemSettings />}

      {showModal && (
        <BookFormModal
          kategoriList={kategoriList}
          editingBook={editingBook}
          onClose={() => setShowModal(false)}
          onSaved={() => mutateBooks()}
        />
      )}
    </div>
  );
}
