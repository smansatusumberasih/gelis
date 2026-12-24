"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import {
  CheckCircle2,
  Download,
  Loader2,
  MessageSquareWarning,
  Printer,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { useToast } from "@/components/providers/toast-provider";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import type { JurnalLiterasi, VerificationStatus } from "@/types/database";

const PAGE_SIZE = 20;
const KELAS_OPTIONS = [
  "X-A",
  "X-B",
  "X-C",
  "XI-A",
  "XI-B",
  "XI-C",
  "XII-A",
  "XII-B",
];

const JURNAL_VERIFY_COLUMNS =
  "id, user_id, buku_id, manual_book_title, manual_book_author, book_type, read_date, page_start, page_end, duration_minutes, reading_status, judul_resensi, isi_resensi, key_lesson, kutipan_favorit, rating, status_verifikasi, catatan_guru, verified_at, created_at, profiles:user_id(nama_lengkap, kelas), buku:buku_id(id, judul, penulis, cover_url)";

interface JournalVerificationPanelProps {
  reviewerId: string | null;
  canDelete?: boolean;
  onChanged?: () => void;
}

export function JournalVerificationPanel({
  reviewerId,
  canDelete = false,
  onChanged,
}: JournalVerificationPanelProps) {
  const { showToast } = useToast();
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState<"semua" | VerificationStatus>("semua");
  const [kelasFilter, setKelasFilter] = useState("semua");
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);

  const [reviewingItem, setReviewingItem] = useState<{
    id: string;
    action: "disetujui" | "revisi";
    judul: string;
    siswa: string;
  } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [savingReview, setSavingReview] = useState(false);
  const [exporting, setExporting] = useState(false);

  const { data, isLoading, error, mutate } = useSWR(
    [
      "verifikasi-jurnal",
      page,
      statusFilter,
      kelasFilter,
      dateFilter,
      debouncedSearch,
    ],
    async () => {
      const supabase = createClient();
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      let query = supabase
        .from("jurnal_literasi")
        .select(JURNAL_VERIFY_COLUMNS, { count: "exact" })
        .order("created_at", { ascending: false });

      if (statusFilter !== "semua") {
        query = query.eq("status_verifikasi", statusFilter);
      }
      if (dateFilter) {
        query = query.eq("read_date", dateFilter);
      }

      const trimmed = debouncedSearch.trim();
      if (trimmed) {
        const sanitized = trimmed.replace(/[(),]/g, " ").replace(/[%_]/g, "\\$&").trim();
        if (sanitized) {
          query = query.or(
            `judul_resensi.ilike.%${sanitized}%,manual_book_title.ilike.%${sanitized}%,isi_resensi.ilike.%${sanitized}%`
          );
        }
      }

      const { data: rows, count, error: qErr } = await query.range(from, to);
      if (qErr) throw qErr;

      let items = (rows as unknown as JurnalLiterasi[]) ?? [];
      if (kelasFilter !== "semua") {
        items = items.filter((j) => j.profiles?.kelas === kelasFilter);
      }

      return {
        items,
        total: kelasFilter !== "semua" ? items.length : (count ?? 0),
      };
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  async function handleSubmitVerification(
    id: string,
    status: "disetujui" | "revisi",
    note: string
  ) {
    setSavingReview(true);
    try {
      const supabase = createClient();
      const { error: uErr } = await supabase
        .from("jurnal_literasi")
        .update({
          status_verifikasi: status,
          reviewer_id: reviewerId,
          catatan_guru: note.trim() || null,
          verified_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (uErr) throw uErr;

      showToast(
        status === "disetujui"
          ? "Jurnal berhasil diverifikasi!"
          : "Permintaan revisi dikirim ke siswa.",
        "success"
      );
      setReviewingItem(null);
      setReviewNote("");
      await mutate();
      onChanged?.();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal memperbarui status jurnal.",
        "error"
      );
    } finally {
      setSavingReview(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Hapus jurnal literasi ini secara permanen?")) return;
    const supabase = createClient();
    const { error: dErr } = await supabase
      .from("jurnal_literasi")
      .delete()
      .eq("id", id);
    if (dErr) {
      showToast("Gagal menghapus jurnal: " + dErr.message, "error");
      return;
    }
    showToast("Jurnal berhasil dihapus.", "success");
    await mutate();
    onChanged?.();
  }

  async function handleExportExcel() {
    setExporting(true);
    try {
      const supabase = createClient();
      let query = supabase
        .from("jurnal_literasi")
        .select(JURNAL_VERIFY_COLUMNS)
        .order("created_at", { ascending: false })
        .limit(5000);

      if (statusFilter !== "semua") {
        query = query.eq("status_verifikasi", statusFilter);
      }
      if (dateFilter) {
        query = query.eq("read_date", dateFilter);
      }

      const { data: rowsData, error: eErr } = await query;
      if (eErr) throw eErr;

      let rows = (rowsData as unknown as JurnalLiterasi[]) ?? [];
      if (kelasFilter !== "semua") {
        rows = rows.filter((r) => r.profiles?.kelas === kelasFilter);
      }
      if (!rows.length) {
        showToast("Tidak ada data jurnal untuk diekspor.", "info");
        return;
      }

      const formatted = rows.map((r, idx) => ({
        No: idx + 1,
        "Tanggal Baca": r.read_date || formatTanggalIndonesia(r.created_at),
        "Nama Siswa": r.profiles?.nama_lengkap || "-",
        Kelas: r.profiles?.kelas || "-",
        "Judul Buku": r.buku?.judul || r.manual_book_title || "-",
        Jenis: r.book_type === "cetak" ? "Cetak" : "Digital",
        Halaman: `${r.page_start ?? 1}-${r.page_end ?? 1}`,
        "Durasi (Menit)": r.duration_minutes ?? "-",
        "Status Baca":
          r.reading_status === "selesai" ? "Selesai" : "Sedang Dibaca",
        "Judul Jurnal": r.judul_resensi,
        "Pesan Moral / Wawasan": r.key_lesson || "-",
        Rating: r.rating ?? "-",
        "Status Verifikasi":
          r.status_verifikasi === "disetujui"
            ? "Terverifikasi"
            : r.status_verifikasi === "revisi"
              ? "Perlu Revisi"
              : "Menunggu",
        "Catatan Guru": r.catatan_guru || "-",
      }));

      const XLSX = await import("xlsx");
      const ws = XLSX.utils.json_to_sheet(formatted);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Rekap Jurnal");
      XLSX.writeFile(
        wb,
        `rekap-jurnal-gelis-${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      showToast(`Berhasil mengekspor ${rows.length} data jurnal.`, "success");
    } catch {
      showToast("Gagal mengekspor data jurnal.", "error");
    } finally {
      setExporting(false);
    }
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      {/* Bar Filter & Export */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.5fr_140px_140px_150px]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Cari judul jurnal / buku..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <select
            value={kelasFilter}
            onChange={(e) => {
              setKelasFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter kelas"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="semua">Semua Kelas</option>
            {KELAS_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "semua" | VerificationStatus);
              setPage(1);
            }}
            aria-label="Filter status verifikasi"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="semua">Semua Status</option>
            <option value="menunggu">Menunggu</option>
            <option value="disetujui">Terverifikasi</option>
            <option value="revisi">Perlu Revisi</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter tanggal baca"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Menampilkan <strong>{items.length}</strong> dari{" "}
            <strong>{total}</strong> jurnal literasi
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exporting || total === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Export Excel
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak / PDF
            </button>
          </div>
        </div>
      </div>

      {/* Tabel / Daftar Verifikasi */}
      {error ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          Gagal memuat kolom jurnal terbaru. Pastikan file migrasi{" "}
          <code>supabase/migrations_reading_journals.sql</code> sudah dijalankan
          di SQL Editor Supabase.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Siswa</th>
                <th className="px-4 py-3">Buku &amp; Ringkasan</th>
                <th className="px-4 py-3">Tanggal &amp; Hlm</th>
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
                    Memuat jurnal masuk...
                  </td>
                </tr>
              ) : !items.length ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Belum ada jurnal literasi sesuai filter yang dipilih.
                  </td>
                </tr>
              ) : (
                items.map((j) => {
                  const bookTitle =
                    j.buku?.judul || j.manual_book_title || "Buku";
                  return (
                    <tr
                      key={j.id}
                      className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {j.profiles?.nama_lengkap || "Siswa"}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {j.profiles?.kelas || "-"}
                        </p>
                      </td>
                      <td className="max-w-md px-4 py-3">
                        <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
                          {j.buku_id ? (
                            <Link
                              href={`/buku/${j.buku_id}`}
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
                            {j.book_type === "cetak" ? "Cetak" : "Digital"}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {j.judul_resensi}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                          {j.isi_resensi}
                        </p>
                        {j.key_lesson && (
                          <p className="mt-1 line-clamp-1 text-[11px] text-teal-700 dark:text-teal-400">
                            <strong>Wawasan:</strong> {j.key_lesson}
                          </p>
                        )}
                        {j.catatan_guru && (
                          <p className="mt-1 text-[11px] italic text-amber-700 dark:text-amber-300">
                            Catatan: {j.catatan_guru}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-600 dark:text-slate-300">
                        <p>
                          {j.read_date
                            ? formatTanggalIndonesia(j.read_date)
                            : formatTanggalIndonesia(j.created_at)}
                        </p>
                        <p className="text-slate-400">
                          Hlm {j.page_start ?? 1}–{j.page_end ?? 1}
                          {j.duration_minutes ? ` • ${j.duration_minutes} mnt` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            j.status_verifikasi === "disetujui"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : j.status_verifikasi === "revisi"
                                ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {j.status_verifikasi === "disetujui"
                            ? "Terverifikasi"
                            : j.status_verifikasi === "revisi"
                              ? "Perlu Revisi"
                              : "Menunggu"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {j.status_verifikasi !== "disetujui" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleSubmitVerification(j.id, "disetujui", "")
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Verifikasi
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setReviewingItem({
                                id: j.id,
                                action: "revisi",
                                judul: j.judul_resensi,
                                siswa: j.profiles?.nama_lengkap || "Siswa",
                              });
                              setReviewNote(j.catatan_guru || "");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                          >
                            <MessageSquareWarning className="h-3.5 w-3.5" />
                            Revisi
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(j.id)}
                              title="Hapus jurnal"
                              className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950"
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
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900"
          >
            Sebelumnya
          </button>
          <span className="px-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {page} / {totalPages}
          </span>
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

      {/* Modal Catatan Revisi / Verifikasi */}
      {reviewingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-5 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Minta Revisi Jurnal
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {reviewingItem.judul} • {reviewingItem.siswa}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewingItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Catatan singkat untuk siswa
              </label>
              <textarea
                rows={3}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Contoh: Mohon lengkapi pesan moral dari bab yang dibaca..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewingItem(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingReview}
                onClick={() =>
                  handleSubmitVerification(
                    reviewingItem.id,
                    reviewingItem.action,
                    reviewNote
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {savingReview && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Kirim Permintaan Revisi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
