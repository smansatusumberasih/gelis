"use client";

import Image from "next/image";
import { useState } from "react";
import useSWR from "swr";
import {
  AlertTriangle,
  Download,
  Edit3,
  FileSpreadsheet,
  Loader2,
  Newspaper,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { useToast } from "@/components/providers/toast-provider";
import {
  formatTanggalIndonesia,
  normalizeGoogleDriveImageUrl,
} from "@/lib/utils/pdf-url";
import {
  extractStoragePath,
  uploadCompressedMagazineImage,
} from "@/lib/utils/storage";
import type { BookStatus, Majalah } from "@/types/database";

const PAGE_SIZE = 20;
const MAJALAH_COLUMNS =
  "id, judul, edisi, deskripsi, kategori, image_url, tanggal_terbit, status, urutan, created_at";

function isMissingMajalahTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; message?: unknown };
  const code = typeof err.code === "string" ? err.code : "";
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  return code === "42P01" || code === "PGRST205" || msg.includes("majalah");
}

function formatKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function MagazinesManager() {
  const { showToast } = useToast();
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<Majalah | null>(null);
  const [judul, setJudul] = useState("");
  const [edisi, setEdisi] = useState("");
  const [kategori, setKategori] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [tanggalTerbit, setTanggalTerbit] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<BookStatus>("tersedia");
  const [urutan, setUrutan] = useState("0");
  const [imageUrl, setImageUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [gdriveFolderUrl, setGdriveFolderUrl] = useState("");
  const [syncingGdrive, setSyncingGdrive] = useState(false);

  const { data, isLoading, error, mutate } = useSWR(
    ["admin-majalah", page, debouncedSearch],
    async () => {
      const supabase = createClient();
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      let query = supabase
        .from("majalah")
        .select(MAJALAH_COLUMNS, { count: "exact" })
        .order("urutan", { ascending: true })
        .order("tanggal_terbit", { ascending: false })
        .order("created_at", { ascending: false })
        .range(from, to);

      const trimmed = debouncedSearch.trim();
      if (trimmed) {
        const escaped = trimmed
          .replace(/[(),]/g, " ")
          .replace(/[%_]/g, "\\$&")
          .trim();
        if (escaped) {
          query = query.or(
            `judul.ilike.%${escaped}%,edisi.ilike.%${escaped}%,kategori.ilike.%${escaped}%`
          );
        }
      }

      const { data: rows, count, error: qErr } = await query;
      if (qErr) throw qErr;
      return {
        items: (rows as unknown as Majalah[]) ?? [],
        total: count ?? 0,
      };
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  function resetForm() {
    setEditingItem(null);
    setJudul("");
    setEdisi("");
    setKategori("");
    setDeskripsi("");
    setTanggalTerbit(new Date().toISOString().slice(0, 10));
    setStatus("tersedia");
    setUrutan("0");
    setImageUrl("");
    setImageFile(null);
  }

  function openCreate() {
    resetForm();
    setShowForm(true);
  }

  function openEdit(item: Majalah) {
    setEditingItem(item);
    setJudul(item.judul);
    setEdisi(item.edisi ?? "");
    setKategori(item.kategori ?? "");
    setDeskripsi(item.deskripsi ?? "");
    setTanggalTerbit(item.tanggal_terbit);
    setStatus(item.status);
    setUrutan(String(item.urutan ?? 0));
    setImageUrl(item.image_url);
    setImageFile(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!judul.trim()) {
      showToast("Judul majalah wajib diisi.", "error");
      return;
    }
    if (!imageFile && !imageUrl.trim()) {
      showToast(
        "Unggah gambar flyer majalah atau masukkan tautan gambar.",
        "error"
      );
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      let finalImageUrl = normalizeGoogleDriveImageUrl(imageUrl.trim(), 1200);
      let sizeNote = "";

      if (imageFile) {
        const res = await uploadCompressedMagazineImage(supabase, imageFile);
        finalImageUrl = res.publicUrl;
        sizeNote = ` (WebP hemat: ${formatKb(imageFile.size)} → ${formatKb(res.compressedBytes)})`;

        // Bersihkan gambar lama di Storage saat mengganti flyer
        if (editingItem?.image_url) {
          const oldPath = extractStoragePath(editingItem.image_url, "covers");
          if (oldPath) {
            await supabase.storage.from("covers").remove([oldPath]);
          }
        }
      }

      const payload = {
        judul: judul.trim(),
        edisi: edisi.trim() || null,
        kategori: kategori.trim() || null,
        deskripsi: deskripsi.trim() || null,
        tanggal_terbit: tanggalTerbit,
        status,
        urutan: Number.isFinite(Number(urutan))
          ? Math.trunc(Number(urutan))
          : 0,
        image_url: finalImageUrl,
      };

      if (editingItem) {
        const { error: uErr } = await supabase
          .from("majalah")
          .update(payload)
          .eq("id", editingItem.id);
        if (uErr) throw uErr;
        showToast(`Majalah diperbarui${sizeNote}.`, "success");
      } else {
        const { error: iErr } = await supabase.from("majalah").insert(payload);
        if (iErr) throw iErr;
        showToast(`Majalah berhasil diterbitkan${sizeNote}.`, "success");
      }

      setShowForm(false);
      resetForm();
      await mutate();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan majalah.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: Majalah) {
    if (!window.confirm(`Hapus majalah "${item.judul}" secara permanen?`)) {
      return;
    }
    const supabase = createClient();
    const { error: dErr } = await supabase
      .from("majalah")
      .delete()
      .eq("id", item.id);
    if (dErr) {
      showToast("Gagal menghapus majalah: " + dErr.message, "error");
      return;
    }

    const storagePath = extractStoragePath(item.image_url, "covers");
    if (storagePath) {
      await supabase.storage.from("covers").remove([storagePath]);
    }

    showToast(`Majalah "${item.judul}" dihapus.`, "success");
    await mutate();
  }

  async function handleDownloadTemplate() {
    const XLSX = await import("xlsx");
    const today = new Date().toISOString().slice(0, 10);
    const sampleRows = [
      {
        judul: "Buletin Literasi Smansasih Edisi 01",
        edisi: "Edisi 01 / Januari 2027",
        kategori: "Majalah",
        tanggal_terbit: today,
        image_url:
          "https://drive.google.com/file/d/CONTOH_ID_FILE_GDRIVE/view?usp=sharing",
        deskripsi: "Ringkasan singkat isi majalah (opsional)",
        status: "tersedia",
        urutan: 1,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Majalah");
    XLSX.writeFile(wb, "template-import-majalah-gelis.xlsx");
  }

  async function handleImportExcel(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setImporting(true);
    try {
      const XLSX = await import("xlsx");
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        throw new Error("File Excel tidak memiliki sheet.");
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        wb.Sheets[firstSheet],
        { defval: "" }
      );
      if (rawRows.length === 0) {
        throw new Error("File Excel kosong.");
      }

      const today = new Date().toISOString().slice(0, 10);
      const getStr = (row: Record<string, unknown>, keys: string[]) => {
        for (const k of keys) {
          const foundKey = Object.keys(row).find(
            (rk) => rk.trim().toLowerCase() === k.toLowerCase()
          );
          if (foundKey !== undefined) {
            const val = String(row[foundKey] ?? "").trim();
            if (val) return val;
          }
        }
        return "";
      };

      const parsedPayloads = rawRows
        .map((row, idx) => {
          const rawTitle = getStr(row, ["judul", "title", "nama"]);
          const rawUrl = getStr(row, [
            "image_url",
            "url",
            "link",
            "link_gdrive",
            "gambar",
          ]);
          const normalizedUrl = normalizeGoogleDriveImageUrl(rawUrl, 1200);
          if (!rawTitle || !normalizedUrl) return null;

          const rawDate = getStr(row, ["tanggal_terbit", "tanggal", "date"]);
          const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
            ? rawDate
            : today;
          const rawStatus = getStr(row, ["status"]).toLowerCase();
          const finalStatus: BookStatus =
            rawStatus === "arsip" ? "arsip" : "tersedia";
          const rawUrutan = Number(getStr(row, ["urutan", "order", "no"]));

          return {
            judul: rawTitle,
            edisi: getStr(row, ["edisi", "edition"]) || null,
            kategori: getStr(row, ["kategori", "category"]) || "Majalah",
            deskripsi: getStr(row, ["deskripsi", "description"]) || null,
            tanggal_terbit: validDate,
            image_url: normalizedUrl,
            status: finalStatus,
            urutan: Number.isFinite(rawUrutan) && rawUrutan > 0
              ? Math.trunc(rawUrutan)
              : idx + 1,
          };
        })
        .filter((p): p is NonNullable<typeof p> => p !== null);

      if (parsedPayloads.length === 0) {
        throw new Error(
          "Tidak ada baris valid. Pastikan kolom 'judul' dan 'image_url' terisi."
        );
      }

      const supabase = createClient();
      const CHUNK_SIZE = 50;
      let totalInserted = 0;

      for (let i = 0; i < parsedPayloads.length; i += CHUNK_SIZE) {
        const chunk = parsedPayloads.slice(i, i + CHUNK_SIZE);
        const { error: insertErr } = await supabase
          .from("majalah")
          .insert(chunk);
        if (insertErr) throw insertErr;
        totalInserted += chunk.length;
      }

      showToast(
        `Berhasil mengimpor ${totalInserted} edisi majalah.`,
        "success"
      );
      await mutate();
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal mengimpor data majalah dari Excel.",
        "error"
      );
    } finally {
      setImporting(false);
    }
  }

  async function handleSyncGdriveFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!gdriveFolderUrl.trim()) {
      showToast("Tempelkan link folder Google Drive terlebih dahulu.", "error");
      return;
    }
    setSyncingGdrive(true);
    try {
      const res = await fetch("/api/admin/majalah/sync-gdrive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderUrl: gdriveFolderUrl.trim() }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        totalFound?: number;
        inserted?: number;
        skipped?: number;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Gagal menyinkronkan folder Google Drive.");
      }

      showToast(
        `Ditemukan ${json.totalFound ?? 0} gambar: ${json.inserted ?? 0} majalah baru ditambahkan, ${json.skipped ?? 0} sudah ada (dilewati).`,
        "success"
      );
      await mutate();
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal menyinkronkan folder Google Drive.",
        "error"
      );
    } finally {
      setSyncingGdrive(false);
    }
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const missingTable = error ? isMissingMajalahTableError(error) : false;

  return (
    <div className="space-y-4">
      {missingTable && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            Tabel <code>majalah</code> belum tersedia di Supabase. Jalankan{" "}
            <code>supabase/upgrade_majalah.sql</code> pada SQL Editor Supabase
            terlebih dahulu.
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul, edisi, atau kategori majalah..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-4 pl-10 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Template Excel
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            {importing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-3.5 w-3.5" />
            )}
            {importing ? "Mengimpor..." : "Impor Excel / GDrive"}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              disabled={importing}
              onChange={handleImportExcel}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Tambah Majalah
          </button>
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Unggah gambar flyer otomatis dikompres ke{" "}
        <strong>WebP (maks 1080px, kualitas 74%)</strong>. Atau tempelkan{" "}
        <strong>link folder Google Drive</strong> di bawah untuk mendeteksi &amp;
        menambahkan semua file gambar otomatis dalam 1 klik.
      </p>

      {/* Sinkron Otomatis 1 Klik dari Folder Google Drive */}
      <form
        onSubmit={handleSyncGdriveFolder}
        className="flex flex-col gap-2.5 rounded-2xl border border-teal-200/80 bg-teal-50/40 p-3.5 sm:flex-row sm:items-center dark:border-teal-900/60 dark:bg-teal-950/20"
      >
        <input
          type="text"
          value={gdriveFolderUrl}
          onChange={(e) => setGdriveFolderUrl(e.target.value)}
          placeholder="Tempel link folder Google Drive (mis. https://drive.google.com/drive/folders/...)"
          className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        <button
          type="submit"
          disabled={syncingGdrive}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {syncingGdrive ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          {syncingGdrive ? "Mendeteksi..." : "Sinkron Folder GDrive"}
        </button>
      </form>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {editingItem ? "Edit Majalah" : "Unggah Majalah Baru"}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Judul Majalah *
              </label>
              <input
                type="text"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Buletin Literasi Smansasih"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Edisi (Opsional)
              </label>
              <input
                type="text"
                value={edisi}
                onChange={(e) => setEdisi(e.target.value)}
                placeholder="Contoh: Edisi 01 / Januari 2027"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kategori
              </label>
              <input
                type="text"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                placeholder="Literasi / Karya Siswa"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tanggal Terbit
              </label>
              <input
                type="date"
                value={tanggalTerbit}
                onChange={(e) => setTanggalTerbit(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Urutan Tampil
              </label>
              <input
                type="number"
                value={urutan}
                onChange={(e) => setUrutan(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BookStatus)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="tersedia">Tersedia (Publik)</option>
                <option value="arsip">Arsip</option>
              </select>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <label className="mb-2 block text-xs font-bold text-slate-800 dark:text-slate-200">
              Gambar Flyer Majalah (1 Halaman) *
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                <Upload className="h-3.5 w-3.5" />
                {imageFile ? imageFile.name : "Pilih Gambar Flyer"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                atau URL gambar eksternal:
              </span>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Deskripsi Singkat (Opsional)
            </label>
            <textarea
              rows={2}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Ringkasan topik edisi majalah ini..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editingItem ? "Simpan Perubahan" : "Terbitkan Majalah"}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Majalah</th>
              <th className="px-4 py-3">Edisi &amp; Kategori</th>
              <th className="px-4 py-3">Terbit</th>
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
                  Memuat daftar majalah...
                </td>
              </tr>
            ) : !items.length ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  <Newspaper className="mx-auto mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
                  Belum ada majalah yang diunggah.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                        <Image
                          src={normalizeGoogleDriveImageUrl(item.image_url, 300)}
                          alt={item.judul}
                          fill
                          unoptimized
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                          {item.judul}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Urutan: {item.urutan}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    <p>{item.edisi || "-"}</p>
                    <p className="text-[11px] text-slate-400">
                      {item.kategori || "Umum"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {formatTanggalIndonesia(item.tanggal_terbit)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.status === "tersedia"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        title="Edit majalah"
                        className="rounded-lg p-1.5 text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        title="Hapus majalah"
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

      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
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
            disabled={page >= totalPages}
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
