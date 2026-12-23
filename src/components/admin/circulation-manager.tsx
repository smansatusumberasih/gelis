"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  AlertTriangle,
  BookCopy,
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
  fetchPhysicalBooksList,
  getAvailablePhysicalStock,
  isMissingBukuFisikError,
} from "@/lib/queries/catalog";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { useToast } from "@/components/providers/toast-provider";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import { PhysicalBooksManager } from "@/components/admin/physical-books-manager";
import type { BukuFisik, Profile, SirkulasiFisik, UserRole } from "@/types/database";

type CirculationSubTab = "sirkulasi" | "buku_fisik";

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

export function CirculationManager() {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<CirculationSubTab>("sirkulasi");
  const [showForm, setShowForm] = useState(false);

  // Picker peminjam (berbasis data pengguna terdaftar)
  const [userSearch, setUserSearch] = useState("");
  const debouncedUserSearch = useDebounce(userSearch, 250);
  const [userRoleFilter, setUserRoleFilter] = useState<string>("semua");
  const [selectedUser, setSelectedUser] = useState<Profile | null>(null);

  // Picker buku fisik (berbasis data master buku_fisik)
  const [bookSearch, setBookSearch] = useState("");
  const debouncedBookSearch = useDebounce(bookSearch, 250);
  const [selectedBook, setSelectedBook] = useState<BukuFisik | null>(null);

  const [catatan, setCatatan] = useState("");
  const [jatuhTempo, setJatuhTempo] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [saving, setSaving] = useState(false);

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
        .limit(100);
      if (error && isMissingBukuFisikError(error)) {
        const fallback = await supabase
          .from("sirkulasi_fisik")
          .select(
            "id, buku_id, judul_buku, peminjam_id, nama_peminjam, kelas_peminjam, tanggal_pinjam, tanggal_jatuh_tempo, tanggal_kembali, perpanjangan_ke, status, catatan, created_at"
          )
          .order("created_at", { ascending: false })
          .limit(100);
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
    showForm && subTab === "sirkulasi"
      ? ["sirkulasi-user-options", debouncedUserSearch, userRoleFilter]
      : null,
    async () => {
      const supabase = createClient();
      let query = supabase
        .from("profiles")
        .select("id, nama_lengkap, nis_nip, kelas, role, avatar_url")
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

  // Daftar pilihan buku fisik dari tabel buku_fisik
  const {
    data: bookOptions,
    isLoading: loadingBooks,
    error: bookOptionsError,
    mutate: mutateBookOptions,
  } = useSWR(
    showForm && subTab === "sirkulasi"
      ? ["sirkulasi-book-options", debouncedBookSearch]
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

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) {
      showToast("Pilih peminjam dari daftar pengguna terdaftar.", "error");
      return;
    }
    if (!selectedBook) {
      showToast("Pilih judul buku dari daftar data buku fisik.", "error");
      return;
    }
    if (getAvailablePhysicalStock(selectedBook) <= 0) {
      showToast("Stok buku fisik ini sedang habis (0 tersedia).", "error");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const basePayload = {
        judul_buku: selectedBook.judul,
        peminjam_id: selectedUser.id,
        nama_peminjam: selectedUser.nama_lengkap,
        kelas_peminjam: deriveBorrowerLabel(selectedUser),
        tanggal_jatuh_tempo: jatuhTempo,
        catatan: catatan.trim() || null,
      };

      let { error } = await supabase.from("sirkulasi_fisik").insert({
        ...basePayload,
        buku_fisik_id: selectedBook.id,
      });

      if (error && isMissingBukuFisikError(error)) {
        ({ error } = await supabase.from("sirkulasi_fisik").insert(basePayload));
      }

      if (error) throw error;
      showToast("Peminjaman buku fisik dicatat.", "success");
      setSelectedUser(null);
      setSelectedBook(null);
      setUserSearch("");
      setBookSearch("");
      setCatatan("");
      setShowForm(false);
      await Promise.all([mutate(), mutateBookOptions()]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mencatat peminjaman.",
        "error"
      );
    } finally {
      setSaving(false);
    }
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
    await Promise.all([mutate(), mutateBookOptions()]);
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
    await Promise.all([mutate(), mutateBookOptions()]);
  }

  const missingPhysicalTable = bookOptionsError
    ? isMissingBukuFisikError(bookOptionsError)
    : false;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setSubTab("sirkulasi")}
            className={`rounded-lg px-3 py-1.5 ${
              subTab === "sirkulasi"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Sirkulasi Peminjaman
          </button>
          <button
            type="button"
            onClick={() => setSubTab("buku_fisik")}
            className={`rounded-lg px-3 py-1.5 ${
              subTab === "buku_fisik"
                ? "bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-400"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Data Buku Fisik
          </button>
        </div>

        {subTab === "sirkulasi" && (
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 self-start rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 sm:self-auto"
          >
            <Plus className="h-3.5 w-3.5" />
            {showForm ? "Tutup Form" : "Catat Peminjaman"}
          </button>
        )}
      </div>

      {subTab === "buku_fisik" ? (
        <PhysicalBooksManager onBooksChanged={() => mutateBookOptions()} />
      ) : (
        <>
          {showForm && (
            <form
              onSubmit={handleCreate}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              {missingPhysicalTable && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    Tabel <code>buku_fisik</code> belum tersedia di Supabase.
                    Jalankan <code>supabase/upgrade_buku_fisik.sql</code> pada
                    SQL Editor Supabase terlebih dahulu.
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
                        className="rounded-lg p-1 text-slate-500 hover:bg-white dark:hover:bg-slate-800"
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
                          <option value="pustakawan">Pustakawan</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>

                      <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:divide-slate-800">
                        {loadingUsers ? (
                          <p className="p-3 text-center text-[11px] text-slate-500">
                            Memuat daftar pengguna...
                          </p>
                        ) : !userOptions?.length ? (
                          <p className="p-3 text-center text-[11px] text-slate-500">
                            Pengguna tidak ditemukan. Ubah kata kunci atau filter peran.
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
                                  {u.nis_nip ? `NIS/NIP: ${u.nis_nip}` : "Tanpa NIS/NIP"}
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

                {/* Pilihan Judul Buku Fisik dari Data Buku Fisik */}
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                      <BookCopy className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                      Pilih Buku Fisik *
                    </label>
                    <button
                      type="button"
                      onClick={() => setSubTab("buku_fisik")}
                      className="text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400"
                    >
                      + Tambah / Impor Buku Fisik
                    </button>
                  </div>

                  {selectedBook ? (
                    <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/80 px-3 py-2.5 dark:border-teal-800 dark:bg-teal-950/50">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                          {selectedBook.judul}
                        </p>
                        <p className="truncate text-[11px] text-slate-600 dark:text-slate-300">
                          {selectedBook.kode_inventaris
                            ? `${selectedBook.kode_inventaris} • `
                            : ""}
                          {selectedBook.penulis || "Tanpa penulis"}
                          {selectedBook.rak ? ` • ${selectedBook.rak}` : ""} •
                          Tersedia: {getAvailablePhysicalStock(selectedBook)} /{" "}
                          {selectedBook.stok} eks
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedBook(null)}
                        title="Ganti buku"
                        className="rounded-lg p-1 text-slate-500 hover:bg-white dark:hover:bg-slate-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="search"
                          value={bookSearch}
                          onChange={(e) => setBookSearch(e.target.value)}
                          placeholder="Cari judul, kode inventaris, penulis, atau rak..."
                          className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>

                      <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:divide-slate-800">
                        {loadingBooks ? (
                          <p className="p-3 text-center text-[11px] text-slate-500">
                            Memuat daftar buku fisik...
                          </p>
                        ) : !bookOptions?.length ? (
                          <div className="p-3 text-center text-[11px] text-slate-500">
                            <p>Belum ada data buku fisik yang cocok.</p>
                            <button
                              type="button"
                              onClick={() => setSubTab("buku_fisik")}
                              className="mt-1 font-semibold text-teal-700 hover:underline dark:text-teal-400"
                            >
                              Buka Data Buku Fisik untuk menambah atau impor template
                            </button>
                          </div>
                        ) : (
                          bookOptions.map((b) => {
                            const available = getAvailablePhysicalStock(b);
                            const outOfStock = available <= 0;
                            return (
                              <button
                                key={b.id}
                                type="button"
                                disabled={outOfStock}
                                onClick={() => setSelectedBook(b)}
                                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-teal-50/70 disabled:cursor-not-allowed disabled:opacity-55 dark:hover:bg-slate-800"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                                    {b.judul}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                    {b.kode_inventaris ? `${b.kode_inventaris} • ` : ""}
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
                    placeholder="Kondisi buku atau keterangan tambahan..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving || !selectedUser || !selectedBook}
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
                  <th className="px-4 py-3">Judul Buku</th>
                  <th className="px-4 py-3">Peminjam</th>
                  <th className="px-4 py-3">Jatuh Tempo</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                      Memuat data sirkulasi...
                    </td>
                  </tr>
                ) : !data?.length ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                      Belum ada catatan peminjaman buku fisik.
                    </td>
                  </tr>
                ) : (
                  data.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {item.judul_buku}
                        </p>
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
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            item.status === "kembali"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {item.status !== "kembali" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleExtend(item)}
                                title="Perpanjang 7 hari"
                                className="rounded-lg p-1.5 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950"
                              >
                                <CalendarPlus className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReturn(item.id)}
                                title="Tandai kembali"
                                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            title="Hapus catatan"
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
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
        </>
      )}
    </div>
  );
}
