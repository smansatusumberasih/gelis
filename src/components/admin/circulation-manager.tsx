"use client";

import { useState } from "react";
import useSWR from "swr";
import { CalendarPlus, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatTanggalIndonesia } from "@/lib/utils/pdf-url";
import type { SirkulasiFisik } from "@/types/database";

export function CirculationManager() {
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [judulBuku, setJudulBuku] = useState("");
  const [namaPeminjam, setNamaPeminjam] = useState("");
  const [kelasPeminjam, setKelasPeminjam] = useState("");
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
          "id, buku_id, judul_buku, peminjam_id, nama_peminjam, kelas_peminjam, tanggal_pinjam, tanggal_jatuh_tempo, tanggal_kembali, perpanjangan_ke, status, catatan, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (rows as SirkulasiFisik[]) ?? [];
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("sirkulasi_fisik").insert({
        judul_buku: judulBuku.trim(),
        nama_peminjam: namaPeminjam.trim(),
        kelas_peminjam: kelasPeminjam.trim() || null,
        tanggal_jatuh_tempo: jatuhTempo,
      });
      if (error) throw error;
      showToast("Peminjaman buku fisik dicatat.", "success");
      setJudulBuku("");
      setNamaPeminjam("");
      setKelasPeminjam("");
      setShowForm(false);
      mutate();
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
    mutate();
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
    mutate();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Catat peminjaman, perpanjangan, dan pengembalian buku cetak
          perpustakaan fisik.
        </p>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-3.5 w-3.5" />
          Catat Peminjaman
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <input
            type="text"
            required
            value={judulBuku}
            onChange={(e) => setJudulBuku(e.target.value)}
            placeholder="Judul Buku Cetak *"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="text"
            required
            value={namaPeminjam}
            onChange={(e) => setNamaPeminjam(e.target.value)}
            placeholder="Nama Peminjam *"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="text"
            value={kelasPeminjam}
            onChange={(e) => setKelasPeminjam(e.target.value)}
            placeholder="Kelas / Jabatan"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <div className="flex gap-2">
            <input
              type="date"
              required
              value={jatuhTempo}
              onChange={(e) => setJatuhTempo(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {saving ? "..." : "Simpan"}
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
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                    {item.judul_buku}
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
    </div>
  );
}
