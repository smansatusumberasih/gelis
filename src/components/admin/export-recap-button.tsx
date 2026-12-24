"use client";

import { useState } from "react";
import { Download, Loader2, Printer } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import type { JurnalLiterasi } from "@/types/database";

export function ExportRecapButton({ totalCount }: { totalCount: number }) {
  const { showToast } = useToast();
  const [exporting, setExporting] = useState(false);

  async function handleExportExcel() {
    setExporting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("jurnal_literasi")
        .select(
          "id, manual_book_title, book_type, read_date, page_start, page_end, duration_minutes, reading_status, judul_resensi, key_lesson, rating, status_verifikasi, catatan_guru, created_at, profiles:user_id(nama_lengkap, kelas), buku:buku_id(judul)"
        )
        .order("created_at", { ascending: false })
        .limit(5000);

      if (error) throw error;

      const rows = (data as unknown as JurnalLiterasi[]) ?? [];
      if (rows.length === 0) {
        showToast("Belum ada data jurnal untuk diekspor.", "info");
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
        "Judul Resensi": r.judul_resensi,
        "Pesan Moral / Wawasan": r.key_lesson || "-",
        Rating: r.rating ?? "-",
        Status:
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
      XLSX.utils.book_append_sheet(wb, ws, "Rekap Literasi");
      XLSX.writeFile(
        wb,
        `rekap-literasi-gelis-${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      showToast(`Berhasil mengekspor ${rows.length} data jurnal.`, "success");
    } catch {
      showToast("Gagal mengekspor data rekap literasi.", "error");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleExportExcel}
        disabled={totalCount === 0 || exporting}
        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
      >
        {exporting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
        Export Excel (.xlsx)
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <Printer className="h-3.5 w-3.5" />
        Cetak / PDF
      </button>
    </div>
  );
}
