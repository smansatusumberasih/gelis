"use client";

import * as XLSX from "xlsx";
import { Download, Printer } from "lucide-react";
import type { JurnalLiterasi } from "@/types/database";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";

export function ExportRecapButton({ rows }: { rows: JurnalLiterasi[] }) {
  function handleExportExcel() {
    const formatted = rows.map((r, idx) => ({
      No: idx + 1,
      Tanggal: formatTanggalIndonesia(r.created_at),
      "Nama Siswa": r.profiles?.nama_lengkap || "-",
      Kelas: r.profiles?.kelas || "-",
      "Judul Buku": r.buku?.judul || "-",
      "Judul Resensi": r.judul_resensi,
      Rating: r.rating,
      Status: r.status_verifikasi,
    }));

    const ws = XLSX.utils.json_to_sheet(formatted);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Literasi");
    XLSX.writeFile(
      wb,
      `rekap-literasi-gelis-${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleExportExcel}
        disabled={rows.length === 0}
        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
      >
        <Download className="h-3.5 w-3.5" />
        Export Excel (.xlsx)
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        <Printer className="h-3.5 w-3.5" />
        Cetak / PDF
      </button>
    </div>
  );
}
