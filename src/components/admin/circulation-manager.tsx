"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  AlertTriangle,
  BookCopy,
  BookOpen,
  CalendarPlus,
  Check,
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  fetchBukuCatalog,
  fetchBukuDetail,
  fetchPhysicalBooksList,
  getAvailablePhysicalStock,
  isMissingBukuFisikError,
} from "@/lib/queries/catalog";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { useToast } from "@/components/providers/toast-provider";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import type {
  BukuFisik,
  BukuKatalogItem,
  Profile,
  SirkulasiFisik,
  UserRole,
} from "@/types/database";

type CirculationSubTab = "cetak" | "elektronik";

const ROLE_LABELS: Record<UserRole, string> = {
  siswa: "Siswa",
  guru: "Guru",
  kepala_sekolah: "Kepala Sekolah",
  pustakawan: "Pustakawan",
  admin: "Admin",
};

function formatRoleLabel(role: UserRole): string {
  return ROLE_LABELS[role] ?? role;
}

function deriveBorrowerLabel(user: Pick<Profile, "role" | "kelas">): string {
  const roleLabel = formatRoleLabel(user.role);
  if (user.role === "siswa") {
    return user.kelas?.trim() || roleLabel;
  }
  return user.kelas?.trim() ? `${roleLabel} • ${user.kelas.trim()}` : roleLabel;
}

function sanitizePostgrestQuery(raw: string): string {
  return raw.replace(/[(),]/g, " ").replace(/[%_]/g, "\\$&").trim();
}

interface CirculationManagerProps {
  onOpenPrintCollection?: () => void;
}

export function CirculationManager({
  onOpenPrintCollection,
}: CirculationManagerProps) {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<CirculationSubTab>("cetak");
  const [showForm, setShowForm] = useState(false);

  // Picker peminjam (berbasis data pengguna terdaftar)
  const [userSearch, setUserSearch] = useState("");
  const debouncedUserSearch = useDebounce(userSearch, 250);
  const [userRoleFilter, setUserRoleFilter] = useState<string>("semua");
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);

  // Picker buku cetak (public.buku_fisik) & buku elektronik (public.buku)
  const [bookSearch, setBookSearch] = useState("");
  const debouncedBookSearch = useDebounce(bookSearch, 250);
  const [selectedPhysicalBook, setSelectedPhysicalBook] =
    useState<BukuFisik | null>(null);
  const [selectedDigitalBook, setSelectedDigitalBook] =
    useState<BukuKatalogItem | null>(null);

  const [catatan, setCatatan] = useState("");
  const [jatuhTempo, setJatuhTempo] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [saving, setSaving] = useState(false);
  const [inspectedBook, setInspectedBook] = useState<
    | { type: "cetak"; book: BukuFisik }
    | { type: "elektronik"; book: BukuKatalogItem }
    | { type: "missing"; judul: string }
    | null
  >(null);
  const [loadingInspect, setLoadingInspect] = useState(false);

  const { data, isLoading, mutate } = useSWR(
    "admin-sirkulasi",
    async () => {
      const supabase = createClient();
      const { data: rows, error } = await supabase
        .from("sirkulasi_fisik")
        .select(
          "id, buku_id, buku_fisik_id, judul_buku, peminjam_id, nama_peminjam, kelas_peminjam, tanggal_pinjam, tanggal_jatuh_tempo, tanggal_kembali, perpanjangan_ke, status, catatan, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(200);
      if (error && isMissingBukuFisikError(error)) {
        const fallback = await supabase
          .from("sirkulasi_fisik")
          .select(
            "id, buku_id, judul_buku, peminjam_id, nama_peminjam, kelas_peminjam, tanggal_pinjam, tanggal_jatuh_tempo, tanggal_kembali, perpanjangan_ke, status, catatan, created_at"
          )
          .order("created_at", { ascending: false })
          .limit(200);
        if (fallback.error) throw fallback.error;
        return (fallback.data as SirkulasiFisik[]) ?? [];
      }
      if (error) throw error;
      return (rows as SirkulasiFisik[]) ?? [];
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  // Daftar pilihan peminjam dari tabel profiles
  const { data: userOptions, isLoading: loadingUsers } = useSWR(
    showForm
      ? ["sirkulasi-user-options", debouncedUserSearch, userRoleFilter]
      : null,
    async () => {
      const supabase = createClient();
      let query = supabase
        .from("profiles")
        .select("id, nama_lengkap, nis_nip, kelas, role, avatar_url")
        .not("role", "in", "(admin,pustakawan)")
        .order("nama_lengkap", { ascending: true })
        .limit(40);

      if (userRoleFilter !== "semua") {
        query = query.eq("role", userRoleFilter);
      }

      const trimmed = debouncedUserSearch.trim();
      if (trimmed) {
        const escaped = sanitizePostgrestQuery(trimmed);
        const roleKeyword = escaped.toLowerCase().replace(/\s+/g, "_");
        if (escaped) {
          query = query.or(
            `nama_lengkap.ilike.%${escaped}%,nis_nip.ilike.%${escaped}%,kelas.ilike.%${escaped}%,role.ilike.%${roleKeyword}%`
          );
        }
      }

      const { data: rows, error } = await query;
      if (error) throw error;
      return (rows as Profile[]) ?? [];
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  // Daftar pilihan buku cetak dari tabel buku_fisik
  const {
    data: physicalBookOptions,
    isLoading: loadingPhysicalBooks,
    error: physicalBookOptionsError,
    mutate: mutatePhysicalBookOptions,
  } = useSWR(
    showForm && subTab === "cetak"
      ? ["sirkulasi-physical-book-options", debouncedBookSearch]
      : null,
    async () => {
      const supabase = createClient();
      const res = await fetchPhysicalBooksList(supabase, {
        page: 1,
        pageSize: 40,
        search: debouncedBookSearch,
      });
      return res.items;
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  // Daftar pilihan buku elektronik dari tabel buku
  const { data: digitalBookOptions, isLoading: loadingDigitalBooks } = useSWR(
    showForm && subTab === "elektronik"
      ? ["sirkulasi-digital-book-options", debouncedBookSearch]
      : null,
    async () => {
      const supabase = createClient();
      const res = await fetchBukuCatalog(supabase, {
        page: 1,
        search: debouncedBookSearch,
      });
      return res.items;
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  function switchSubTab(next: CirculationSubTab) {
    setSubTab(next);
    setBookSearch("");
    setSelectedPhysicalBook(null);
    setSelectedDigitalBook(null);
    setInspectedBook(null);
  }

  async function handleInspectLoanBook(item: SirkulasiFisik) {
    setLoadingInspect(true);
    try {
      const supabase = createClient();
      if (item.buku_id) {
        const book = await fetchBukuDetail(supabase, item.buku_id);
        if (book) {
          setInspectedBook({ type: "elektronik", book });
        } else {
          setInspectedBook({ type: "missing", judul: item.judul_buku });
        }
        return;
      }

      const res = await fetchPhysicalBooksList(supabase, {
        page: 1,
        pageSize: 10,
        search: item.judul_buku,
      });
      const matched =
        (item.buku_fisik_id
          ? res.items.find((b) => b.id === item.buku_fisik_id)
          : undefined) ??
        res.items.find(
          (b) => b.judul.toLowerCase() === item.judul_buku.toLowerCase()
        ) ??
        res.items[0];

      if (matched) {
        setInspectedBook({ type: "cetak", book: matched });
      } else {
        setInspectedBook({ type: "missing", judul: item.judul_buku });
      }
    } catch {
      showToast("Gagal memeriksa ketersediaan buku.", "error");
    } finally {
      setLoadingInspect(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) {
      showToast("Pilih peminjam dari daftar pengguna terdaftar.", "error");
      return;
    }

    const isDigital = subTab === "elektronik";
    if (isDigital) {
      if (!selectedDigitalBook) {
        showToast("Pilih judul dari daftar buku elektronik.", "error");
        return;
      }
    } else {
      if (!selectedPhysicalBook) {
        showToast("Pilih judul dari daftar buku cetak.", "error");
        return;
      }
      if (getAvailablePhysicalStock(selectedPhysicalBook) <= 0) {
        showToast("Stok buku cetak ini sedang habis (0 tersedia).", "error");
        return;
      }
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const basePayload = {
        judul_buku: isDigital
          ? selectedDigitalBook!.judul
          : selectedPhysicalBook!.judul,
        buku_id: isDigital ? selectedDigitalBook!.id : null,
        peminjam_id: selectedUser.id,
        nama_peminjam: selectedUser.nama_lengkap,
        kelas_peminjam: deriveBorrowerLabel(selectedUser),
        tanggal_jatuh_tempo: jatuhTempo,
        catatan: catatan.trim() || null,
      };

      let { error } = await supabase.from("sirkulasi_fisik").insert({
        ...basePayload,
        buku_fisik_id: isDigital ? null : selectedPhysicalBook!.id,
      });

      if (error && isMissingBukuFisikError(error)) {
        ({ error } = await supabase.from("sirkulasi_fisik").insert(basePayload));
      }

      if (error) throw error;
      showToast(
        isDigital
          ? "Peminjaman buku elektronik dicatat."
          : "Peminjaman buku cetak dicatat.",
        "success"
      );
      setSelectedUser(null);
      setSelectedPhysicalBook(null);
      setSelectedDigitalBook(null);
      setUserSearch("");
      setBookSearch("");
      setCatatan("");
      setShowForm(false);
      await Promise.all([mutate(), mutatePhysicalBookOptions()]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mencatat peminjaman.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove(item: SirkulasiFisik) {
    if (
      !window.confirm(
        `Setujui peminjaman buku cetak "${item.judul_buku}" oleh ${item.nama_peminjam}?\n\nPastikan peminjam sudah terverifikasi langsung di ruang perpustakaan.`
      )
    ) {
      return;
    }

    const today = new Date();
    const due = new Date(today);
    due.setDate(due.getDate() + 7);

    const supabase = createClient();
    const { error } = await supabase
      .from("sirkulasi_fisik")
      .update({
        status: "dipinjam",
        tanggal_pinjam: today.toISOString().slice(0, 10),
        tanggal_jatuh_tempo: due.toISOString().slice(0, 10),
        catatan: "Disetujui & diverifikasi di ruang perpustakaan sekolah",
      })
      .eq("id", item.id);
    if (error) {
      showToast("Gagal menyetujui peminjaman.", "error");
      return;
    }
    showToast(
      `Peminjaman "${item.judul_buku}" disetujui dan berstatus dipinjam.`,
      "success"
    );
    await Promise.all([mutate(), mutatePhysicalBookOptions()]);
  }

  async function handleExtend(item: SirkulasiFisik) {
    const nextDate = new Date(item.tanggal_jatuh_tempo);
    nextDate.setDate(nextDate.getDate() + 7);
    const supabase = createClient();
    const { error } = await supabase
      .from("sirkulasi_fisik")
      .update({
        tanggal_jatuh_tempo: nextDate.toISOString().slice(0, 10),
        perpanjangan_ke: item.perpanjangan_ke + 1,
      })
      .eq("id", item.id);
    if (error) {
      showToast("Gagal memperpanjang masa pinjam.", "error");
      return;
    }
    showToast("Masa pinjam diperpanjang 7 hari.", "success");
    mutate();
  }

  async function handleReturn(id: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("sirkulasi_fisik")
      .update({
        status: "kembali",
        tanggal_kembali: new Date().toISOString().slice(0, 10),
      })
      .eq("id", id);
    if (error) {
      showToast("Gagal menandai pengembalian.", "error");
      return;
    }
    showToast("Buku ditandai sudah kembali.", "success");
    await Promise.all([mutate(), mutatePhysicalBookOptions()]);
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Hapus catatan sirkulasi ini?")) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("sirkulasi_fisik")
      .delete()
      .eq("id", id);
    if (error) {
      showToast("Gagal menghapus catatan.", "error");
      return;
    }
    await Promise.all([mutate(), mutatePhysicalBookOptions()]);
  }

  const missingPhysicalTable = physicalBookOptionsError
    ? isMissingBukuFisikError(physicalBookOptionsError)
    : false;

  const allLoans = data ?? [];
  const printLoans = allLoans.filter((item) => !item.buku_id);
  const digitalLoans = allLoans.filter((item) => Boolean(item.buku_id));
  const pendingPrintCount = printLoans.filter(
    (item) => item.status === "menunggu_verifikasi"
  ).length;
  const displayedLoans = subTab === "elektronik" ? digitalLoans : printLoans;
  const isDigitalMode = subTab === "elektronik";

  const selectedPhysicalAvailable = selectedPhysicalBook
    ? getAvailablePhysicalStock(selectedPhysicalBook)
    : 0;
  const selectedPhysicalBorrowed = selectedPhysicalBook
    ? selectedPhysicalBook.dipinjam ?? 0
    : 0;
  const canBorrowSelectedBook = isDigitalMode
    ? Boolean(selectedDigitalBook)
    : Boolean(selectedPhysicalBook) && selectedPhysicalAvailable > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap rounded-xl bg-slate-200/70 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => switchSubTab("cetak")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
              subTab === "cetak"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <BookCopy className="h-3.5 w-3.5" />
            Buku Cetak ({printLoans.length})
            {pendingPrintCount > 0 && (
              <span className="rounded-full bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {pendingPrintCount} baru
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => switchSubTab("elektronik")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${
              subTab === "elektronik"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Buku Elektronik ({digitalLoans.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 self-start rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5" />
          {showForm
            ? "Tutup Form"
            : isDigitalMode
              ? "Catat Pinjam Buku Elektronik"
              : "Catat Pinjam Buku Cetak"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          {!isDigitalMode && missingPhysicalTable && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                Tabel <code>buku_fisik</code> belum tersedia di Supabase.
                Jalankan <code>supabase/upgrade_buku_fisik.sql</code> pada SQL
                Editor Supabase terlebih dahulu.
              </div>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Pilihan Peminjam dari Data Pengguna */}
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  <UserCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  Pilih Peminjam (Pengguna Terdaftar) *
                </label>
                {selectedUser && (
                  <button
                    type="button"
                    onClick={() => setSelectedUser(null)}
                    className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400"
                  >
                    Ganti Peminjam
                  </button>
                )}
              </div>

              {selectedUser ? (
                <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/80 px-3 py-2.5 dark:border-teal-800 dark:bg-teal-950/50">
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {selectedUser.nama_lengkap}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      {deriveBorrowerLabel(selectedUser)}
                      {selectedUser.nis_nip
                        ? ` • NIS/NIP: ${selectedUser.nis_nip}`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedUser(null)}
                    title="Hapus pilihan"
                    className="rounded-lg p-1 text-slate-500 hover:bg-white dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="search"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Cari nama, NIS/NIP, peran, atau kelas..."
                        className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <select
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value)}
                      aria-label="Filter peran atau jabatan peminjam"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <option value="semua">Semua Peran/Jabatan</option>
                      <option value="siswa">Siswa</option>
                      <option value="guru">Guru</option>
                      <option value="kepala_sekolah">Kepala Sekolah</option>
                    </select>
                  </div>

                  <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:divide-slate-800">
                    {loadingUsers ? (
                      <p className="p-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                        Memuat daftar pengguna...
                      </p>
                    ) : !userOptions?.length ? (
                      <p className="p-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                        Pengguna tidak ditemukan. Ubah kata kunci atau filter
                        peran.
                      </p>
                    ) : (
                      userOptions.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setSelectedUser(u)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-teal-50/70 dark:hover:bg-slate-800"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {u.nama_lengkap}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {u.nis_nip
                                ? `NIS/NIP: ${u.nis_nip}`
                                : "Tanpa NIS/NIP"}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {deriveBorrowerLabel(u)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Pilihan Judul Buku & Detail Ketersediaan */}
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isDigitalMode ? (
                    <BookOpen className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  ) : (
                    <BookCopy className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  )}
                  {isDigitalMode
                    ? "Pilih Buku Elektronik *"
                    : "Pilih Buku Cetak *"}
                </label>
                {!isDigitalMode && onOpenPrintCollection && (
                  <button
                    type="button"
                    onClick={onOpenPrintCollection}
                    className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400"
                  >
                    + Kelola Koleksi Buku Cetak
                  </button>
                )}
              </div>

              {isDigitalMode && selectedDigitalBook ? (
                <div className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/80 p-3 dark:border-teal-800 dark:bg-teal-950/50">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {selectedDigitalBook.judul}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {selectedDigitalBook.penulis}
                        {selectedDigitalBook.kategori
                          ? ` • ${selectedDigitalBook.kategori.nama}`
                          : ""}
                        {` • ${selectedDigitalBook.kelas_target}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedDigitalBook(null)}
                      title="Ganti buku"
                      className="rounded-lg p-1 text-slate-500 hover:bg-white dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-2 text-[11px] dark:bg-slate-900/70">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Status: Tersedia & Siap Dipinjam
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Format: Buku Elektronik (Tanpa Batas Eksemplar)
                    </span>
                  </div>
                </div>
              ) : !isDigitalMode && selectedPhysicalBook ? (
                <div
                  className={`space-y-2.5 rounded-xl border p-3 ${
                    selectedPhysicalAvailable > 0
                      ? "border-teal-200 bg-teal-50/80 dark:border-teal-800 dark:bg-teal-950/50"
                      : "border-rose-200 bg-rose-50/80 dark:border-rose-800 dark:bg-rose-950/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {selectedPhysicalBook.judul}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {selectedPhysicalBook.kode_inventaris
                          ? `${selectedPhysicalBook.kode_inventaris} • `
                          : ""}
                        {selectedPhysicalBook.penulis || "Tanpa penulis"}
                        {selectedPhysicalBook.rak
                          ? ` • ${selectedPhysicalBook.rak}`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedPhysicalBook(null)}
                      title="Ganti buku"
                      className="rounded-lg p-1 text-slate-500 hover:bg-white dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-white/85 px-2 py-1.5 dark:bg-slate-900/70">
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Total Stok
                      </p>
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {selectedPhysicalBook.stok} eks
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/85 px-2 py-1.5 dark:bg-slate-900/70">
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Dipinjam
                      </p>
                      <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
                        {selectedPhysicalBorrowed} eks
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/85 px-2 py-1.5 dark:bg-slate-900/70">
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Bisa Dipinjam
                      </p>
                      <p
                        className={`text-xs font-bold ${
                          selectedPhysicalAvailable > 0
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-rose-700 dark:text-rose-400"
                        }`}
                      >
                        {selectedPhysicalAvailable} eks
                      </p>
                    </div>
                  </div>

                  <p
                    className={`text-[11px] font-semibold ${
                      selectedPhysicalAvailable > 0
                        ? "text-emerald-800 dark:text-emerald-300"
                        : "text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {selectedPhysicalAvailable > 0
                      ? `Tersedia ${selectedPhysicalAvailable} eksemplar dan dapat langsung dipinjam.`
                      : "Stok tersedia 0 eksemplar — belum dapat dipinjam sebelum ada pengembalian."}
                  </p>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={bookSearch}
                      onChange={(e) => setBookSearch(e.target.value)}
                      placeholder={
                        isDigitalMode
                          ? "Cari judul atau penulis buku elektronik..."
                          : "Cari judul, kode inventaris, penulis, atau rak..."
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:divide-slate-800">
                    {isDigitalMode ? (
                      loadingDigitalBooks ? (
                        <p className="p-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                          Memuat daftar buku elektronik...
                        </p>
                      ) : !digitalBookOptions?.length ? (
                        <p className="p-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                          Buku elektronik tidak ditemukan.
                        </p>
                      ) : (
                        digitalBookOptions.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSelectedDigitalBook(b)}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-teal-50/70 dark:hover:bg-slate-800"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {b.judul}
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {b.penulis}
                                {b.kategori ? ` • ${b.kategori.nama}` : ""}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              Tersedia
                            </span>
                          </button>
                        ))
                      )
                    ) : loadingPhysicalBooks ? (
                      <p className="p-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                        Memuat daftar buku cetak...
                      </p>
                    ) : !physicalBookOptions?.length ? (
                      <div className="p-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                        <p>Belum ada data buku cetak yang cocok.</p>
                        {onOpenPrintCollection && (
                          <button
                            type="button"
                            onClick={onOpenPrintCollection}
                            className="mt-1 font-semibold text-teal-700 hover:underline dark:text-teal-400"
                          >
                            Buka Koleksi Buku Cetak untuk menambah atau impor
                            template
                          </button>
                        )}
                      </div>
                    ) : (
                      physicalBookOptions.map((b) => {
                        const available = getAvailablePhysicalStock(b);
                        const outOfStock = available <= 0;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSelectedPhysicalBook(b)}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-teal-50/70 dark:hover:bg-slate-800"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {b.judul}
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {b.kode_inventaris
                                  ? `${b.kode_inventaris} • `
                                  : ""}
                                {b.penulis || "-"}
                                {b.rak ? ` • ${b.rak}` : ""}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                outOfStock
                                  ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                  : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              }`}
                            >
                              {outOfStock
                                ? `Habis (0/${b.stok})`
                                : `Tersedia ${available}/${b.stok}`}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jatuh Tempo *
              </label>
              <input
                type="date"
                required
                value={jatuhTempo}
                onChange={(e) => setJatuhTempo(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Keterangan tambahan peminjaman..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={saving || !selectedUser || !canBorrowSelectedBook}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {saving ? "Menyimpan..." : "Simpan Peminjaman"}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">
                {isDigitalMode ? "Judul Buku Elektronik" : "Judul Buku Cetak"}
              </th>
              <th className="px-4 py-3">Peminjam</th>
              <th className="px-4 py-3">Jatuh Tempo</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  Memuat data sirkulasi...
                </td>
              </tr>
            ) : !displayedLoans.length ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  {isDigitalMode
                    ? "Belum ada catatan peminjaman buku elektronik."
                    : "Belum ada catatan peminjaman buku cetak."}
                </td>
              </tr>
            ) : (
              displayedLoans.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleInspectLoanBook(item)}
                      disabled={loadingInspect}
                      title="Klik untuk melihat ketersediaan & jumlah buku"
                      className="text-left font-semibold text-slate-900 hover:text-teal-700 hover:underline disabled:opacity-60 dark:text-slate-100 dark:hover:text-teal-400"
                    >
                      {item.judul_buku}
                    </button>
                    {item.catatan && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.catatan}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {item.nama_peminjam}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.kelas_peminjam || "-"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {formatTanggalIndonesia(item.tanggal_jatuh_tempo)}
                    {item.perpanjangan_ke > 0 && (
                      <span className="ml-1 text-[10px] text-teal-700 dark:text-teal-400">
                        (Perpanjang {item.perpanjangan_ke}x)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.status === "kembali"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : item.status === "menunggu_verifikasi"
                            ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"
                            : item.status === "terlambat"
                              ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                      }`}
                    >
                      {item.status === "menunggu_verifikasi"
                        ? "menunggu verifikasi"
                        : item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      {item.status === "menunggu_verifikasi" ? (
                        <button
                          type="button"
                          onClick={() => handleApprove(item)}
                          title="Setujui peminjaman (sudah diverifikasi di perpus)"
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Setujui
                        </button>
                      ) : item.status !== "kembali" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleExtend(item)}
                            title="Perpanjang 7 hari"
                            className="rounded-lg p-1.5 text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950"
                          >
                            <CalendarPlus className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReturn(item.id)}
                            title="Tandai kembali"
                            className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        </>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        title="Hapus catatan"
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {inspectedBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-5 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Ketersediaan Buku
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Informasi stok dan status peminjaman saat ini
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedBook(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {inspectedBook.type === "missing" ? (
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  {inspectedBook.judul}
                </p>
                <p>
                  Data master buku ini belum terhubung ke Koleksi Buku Cetak
                  atau Koleksi Buku Elektronik.
                </p>
              </div>
            ) : inspectedBook.type === "elektronik" ? (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {inspectedBook.book.judul}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {inspectedBook.book.penulis} •{" "}
                    {inspectedBook.book.kelas_target}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <strong>Status:</strong> Tersedia & bisa dipinjam (Buku
                  Elektronik tanpa batas eksemplar).
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectedBook(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubTab("elektronik");
                      setSelectedDigitalBook(inspectedBook.book);
                      setShowForm(true);
                      setInspectedBook(null);
                    }}
                    className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    Pinjam Buku Ini
                  </button>
                </div>
              </div>
            ) : (
              (() => {
                const b = inspectedBook.book;
                const available = getAvailablePhysicalStock(b);
                const borrowed = b.dipinjam ?? 0;
                return (
                  <div className="space-y-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {b.judul}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {b.kode_inventaris ? `${b.kode_inventaris} • ` : ""}
                        {b.penulis || "Tanpa penulis"}
                        {b.rak ? ` • ${b.rak}` : ""}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800">
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          Total Stok
                        </p>
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {b.stok} eks
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800">
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          Dipinjam
                        </p>
                        <p className="text-sm font-bold text-amber-700 dark:text-amber-400">
                          {borrowed} eks
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800">
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          Tersedia
                        </p>
                        <p
                          className={`text-sm font-bold ${
                            available > 0
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-rose-700 dark:text-rose-400"
                          }`}
                        >
                          {available} eks
                        </p>
                      </div>
                    </div>

                    <div
                      className={`rounded-xl border p-3 text-xs font-medium ${
                        available > 0
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                      }`}
                    >
                      {available > 0
                        ? `Tersedia ${available} eksemplar dan dapat langsung dipinjam.`
                        : "Stok habis (0 tersedia). Belum dapat dipinjam hingga ada pengembalian."}
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectedBook(null)}
                        className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                      >
                        Tutup
                      </button>
                      {available > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSubTab("cetak");
                            setSelectedPhysicalBook(b);
                            setShowForm(true);
                            setInspectedBook(null);
                          }}
                          className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          Pinjam Buku Ini
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
}
