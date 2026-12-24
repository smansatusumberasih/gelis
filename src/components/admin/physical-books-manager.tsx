"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import {
  AlertTriangle,
  BookCopy,
  Download,
  Edit3,
  Link2,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  fetchPhysicalBooksList,
  getAvailablePhysicalStock,
  isMissingBukuFisikError,
  isMissingCoverUrlColumnError,
} from "@/lib/queries/catalog";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { extractStoragePath, uploadCompressedCover } from "@/lib/utils/storage";
import { useToast } from "@/components/providers/toast-provider";
import type { BukuFisik } from "@/types/database";

const PAGE_SIZE = 20;

function pickCell(
  row: Record<string, unknown>,
  keys: string[]
): string {
  const normalizedMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    normalizedMap.set(k.trim().toLowerCase(), v);
  }
  for (const key of keys) {
    const val = normalizedMap.get(key.toLowerCase());
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return String(val).trim();
    }
  }
  return "";
}

interface PhysicalBooksManagerProps {
  onBooksChanged?: () => void;
}

export function PhysicalBooksManager({
  onBooksChanged,
}: PhysicalBooksManagerProps) {
  const { showToast } = useToast();
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 300);
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<BukuFisik | null>(null);
  const [kodeInventaris, setKodeInventaris] = useState("");
  const [judul, setJudul] = useState("");
  const [penulis, setPenulis] = useState("");
  const [penerbit, setPenerbit] = useState("");
  const [tahunTerbit, setTahunTerbit] = useState("");
  const [isbn, setIsbn] = useState("");
  const [kategori, setKategori] = useState("");
  const [rak, setRak] = useState("");
  const [stok, setStok] = useState("1");
  const [coverUrl, setCoverUrl] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const coverPreviewObjectUrl = useMemo(
    () => (coverFile ? URL.createObjectURL(coverFile) : null),
    [coverFile]
  );

  useEffect(() => {
    return () => {
      if (coverPreviewObjectUrl) {
        URL.revokeObjectURL(coverPreviewObjectUrl);
      }
    };
  }, [coverPreviewObjectUrl]);

  const activeCoverPreview = coverPreviewObjectUrl || coverUrl.trim() || null;

  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);

  const { data, isLoading, error, mutate } = useSWR(
    ["admin-buku-fisik", page, debouncedSearch],
    async () => {
      const supabase = createClient();
      return fetchPhysicalBooksList(supabase, {
        page,
        pageSize: PAGE_SIZE,
        search: debouncedSearch,
      });
    },
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  function resetForm() {
    setEditing(null);
    setKodeInventaris("");
    setJudul("");
    setPenulis("");
    setPenerbit("");
    setTahunTerbit("");
    setIsbn("");
    setKategori("");
    setRak("");
    setStok("1");
    setCoverUrl("");
    setCoverFile(null);
  }

  function openAddForm() {
    resetForm();
    setShowForm(true);
  }

  function openEditForm(book: BukuFisik) {
    setEditing(book);
    setKodeInventaris(book.kode_inventaris ?? "");
    setJudul(book.judul);
    setPenulis(book.penulis ?? "");
    setPenerbit(book.penerbit ?? "");
    setTahunTerbit(book.tahun_terbit ? String(book.tahun_terbit) : "");
    setIsbn(book.isbn ?? "");
    setKategori(book.kategori ?? "");
    setRak(book.rak ?? "");
    setStok(String(book.stok ?? 1));
    setCoverUrl(book.cover_url ?? "");
    setCoverFile(null);
    setShowForm(true);
  }

  async function handleSaveBook(e: React.FormEvent) {
    e.preventDefault();
    if (!judul.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const parsedYear = Number(tahunTerbit);
      const parsedStok = Number(stok);

      const nextStok =
        Number.isFinite(parsedStok) && parsedStok >= 0
          ? Math.trunc(parsedStok)
          : 1;
      const currentlyBorrowed = editing?.dipinjam ?? 0;
      if (editing && nextStok < currentlyBorrowed) {
        throw new Error(
          `Stok total tidak boleh kurang dari jumlah yang sedang dipinjam (${currentlyBorrowed} eks).`
        );
      }

      let finalCoverUrl = coverUrl.trim() || null;
      if (coverFile) {
        finalCoverUrl = await uploadCompressedCover(supabase, coverFile);
      }

      const basePayload = {
        kode_inventaris: kodeInventaris.trim() || null,
        judul: judul.trim(),
        penulis: penulis.trim() || null,
        penerbit: penerbit.trim() || null,
        tahun_terbit:
          tahunTerbit.trim() && Number.isFinite(parsedYear)
            ? Math.trunc(parsedYear)
            : null,
        isbn: isbn.trim() || null,
        kategori: kategori.trim() || null,
        rak: rak.trim() || null,
        stok: nextStok,
      };

      const payload = {
        ...basePayload,
        cover_url: finalCoverUrl,
      };

      if (editing) {
        let { error: updateErr } = await supabase
          .from("buku_fisik")
          .update(payload)
          .eq("id", editing.id);

        if (updateErr && isMissingCoverUrlColumnError(updateErr)) {
          if (finalCoverUrl) {
            throw new Error(
              "Kolom cover_url pada tabel buku_fisik belum tersedia. Jalankan supabase/upgrade_buku_fisik_cover.sql di SQL Editor Supabase."
            );
          }
          ({ error: updateErr } = await supabase
            .from("buku_fisik")
            .update(basePayload)
            .eq("id", editing.id));
        }
        if (updateErr) throw updateErr;

        if (editing.cover_url && finalCoverUrl !== editing.cover_url) {
          const oldPath = extractStoragePath(editing.cover_url, "covers");
          if (oldPath) {
            await supabase.storage.from("covers").remove([oldPath]);
          }
        }

        showToast("Data buku cetak diperbarui.", "success");
      } else {
        let { error: insertErr } = await supabase
          .from("buku_fisik")
          .insert(payload);

        if (insertErr && isMissingCoverUrlColumnError(insertErr)) {
          if (finalCoverUrl) {
            throw new Error(
              "Kolom cover_url pada tabel buku_fisik belum tersedia. Jalankan supabase/upgrade_buku_fisik_cover.sql di SQL Editor Supabase."
            );
          }
          ({ error: insertErr } = await supabase
            .from("buku_fisik")
            .insert(basePayload));
        }
        if (insertErr) throw insertErr;
        showToast("Buku cetak berhasil ditambahkan.", "success");
      }

      resetForm();
      setShowForm(false);
      await mutate();
      onBooksChanged?.();
    } catch (err) {
      showToast(
        isMissingBukuFisikError(err) && !isMissingCoverUrlColumnError(err)
          ? "Tabel buku_fisik belum tersedia. Jalankan supabase/upgrade_buku_fisik.sql di SQL Editor Supabase."
          : err instanceof Error
            ? err.message
            : "Gagal menyimpan data buku cetak.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(book: BukuFisik) {
    if (!window.confirm(`Hapus buku cetak "${book.judul}" dari daftar?`)) {
      return;
    }
    const supabase = createClient();
    const { error: delErr } = await supabase
      .from("buku_fisik")
      .delete()
      .eq("id", book.id);
    if (delErr) {
      showToast("Gagal menghapus buku cetak: " + delErr.message, "error");
      return;
    }

    const coverPath = extractStoragePath(book.cover_url, "covers");
    if (coverPath) {
      await supabase.storage.from("covers").remove([coverPath]);
    }

    showToast(`"${book.judul}" dihapus dari daftar buku cetak.`, "info");
    await mutate();
    onBooksChanged?.();
  }

  async function handleDownloadTemplate() {
    const sample = [
      {
        kode_inventaris: "INV-001",
        judul: "Laskar Pelangi",
        penulis: "Andrea Hirata",
        penerbit: "Bentang Pustaka",
        tahun_terbit: 2005,
        isbn: "979-3062-79-7",
        kategori: "Fiksi & Sastra",
        rak: "Rak A-1",
        stok: 5,
      },
      {
        kode_inventaris: "INV-002",
        judul: "Matematika SMA Kelas X",
        penulis: "Tim Kemendikbud",
        penerbit: "Kemendikbudristek",
        tahun_terbit: 2022,
        isbn: "978-602-244-526-5",
        kategori: "Matematika",
        rak: "Rak B-3",
        stok: 12,
      },
    ];
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Buku Cetak");
    XLSX.writeFile(wb, "template-buku-fisik-gelis.xlsx");
  }

  async function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const [buffer, XLSX] = await Promise.all([
        file.arrayBuffer(),
        import("xlsx"),
      ]);
      const wb = XLSX.read(buffer, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      const mapped = rows
        .map((r) => {
          const judulVal = pickCell(r, ["judul", "judul_buku", "judul buku", "title"]);
          if (!judulVal) return null;

          const yearRaw = pickCell(r, ["tahun_terbit", "tahun", "year"]);
          const yearNum = Number(yearRaw);
          const stokRaw = pickCell(r, ["stok", "jumlah", "eksemplar", "qty"]);
          const stokNum = Number(stokRaw);

          return {
            kode_inventaris:
              pickCell(r, ["kode_inventaris", "kode", "kode_buku", "no_inventaris"]) ||
              null,
            judul: judulVal,
            penulis: pickCell(r, ["penulis", "pengarang", "author"]) || null,
            penerbit: pickCell(r, ["penerbit", "publisher"]) || null,
            tahun_terbit:
              yearRaw && Number.isFinite(yearNum) ? Math.trunc(yearNum) : null,
            isbn: pickCell(r, ["isbn"]) || null,
            kategori: pickCell(r, ["kategori", "mapel", "jenis"]) || null,
            rak: pickCell(r, ["rak", "lokasi_rak", "lokasi"]) || null,
            stok:
              stokRaw && Number.isFinite(stokNum) && stokNum >= 0
                ? Math.trunc(stokNum)
                : 1,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      if (mapped.length === 0) {
        throw new Error(
          "Berkas Excel/CSV kosong atau kolom 'judul' tidak ditemukan."
        );
      }

      const supabase = createClient();
      const BATCH_SIZE = 50;
      let totalInserted = 0;
      setImportProgress({ done: 0, total: mapped.length });

      for (let i = 0; i < mapped.length; i += BATCH_SIZE) {
        const chunk = mapped.slice(i, i + BATCH_SIZE);
        const { error: insertErr } = await supabase
          .from("buku_fisik")
          .insert(chunk);
        if (insertErr) throw insertErr;
        totalInserted += chunk.length;
        setImportProgress({
          done: Math.min(i + chunk.length, mapped.length),
          total: mapped.length,
        });
      }

      showToast(
        `Berhasil mengimpor ${totalInserted} data buku cetak.`,
        "success"
      );
      setPage(1);
      await mutate();
      onBooksChanged?.();
    } catch (err) {
      showToast(
        isMissingBukuFisikError(err)
          ? "Tabel buku_fisik belum tersedia. Jalankan supabase/upgrade_buku_fisik.sql di SQL Editor Supabase."
          : err instanceof Error
            ? err.message
            : "Gagal mengimpor berkas buku cetak.",
        "error"
      );
    } finally {
      setImporting(false);
      setImportProgress(null);
      e.target.value = "";
    }
  }

  const missingTable = error ? isMissingBukuFisikError(error) : false;

  return (
    <div className="space-y-4">
      {missingTable && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-bold">Tabel Data Buku Cetak Belum Diaktifkan</p>
            <p className="mt-0.5">
              Jalankan skrip <code>supabase/upgrade_buku_fisik.sql</code> di{" "}
              <strong>SQL Editor Supabase</strong> agar daftar buku cetak dan
              template impor Excel dapat digunakan.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Cari judul, kode inventaris, penulis, atau rak..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-4 pl-10 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Template Excel
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
            {importing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {importProgress
              ? `Mengimpor ${importProgress.done}/${importProgress.total}...`
              : "Impor Excel/CSV"}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileImport}
              disabled={importing}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => (showForm ? setShowForm(false) : openAddForm())}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Buku Cetak
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSaveBook}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
              <BookCopy className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              {editing ? "Edit Buku Cetak" : "Tambah Buku Cetak Baru"}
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

          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Judul Buku Cetak *"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="text"
              value={kodeInventaris}
              onChange={(e) => setKodeInventaris(e.target.value)}
              placeholder="Kode Inventaris (misal INV-001)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="text"
              value={penulis}
              onChange={(e) => setPenulis(e.target.value)}
              placeholder="Penulis / Pengarang"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="text"
              value={penerbit}
              onChange={(e) => setPenerbit(e.target.value)}
              placeholder="Penerbit"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="number"
              value={tahunTerbit}
              onChange={(e) => setTahunTerbit(e.target.value)}
              placeholder="Tahun Terbit"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="text"
              value={isbn}
              onChange={(e) => setIsbn(e.target.value)}
              placeholder="ISBN"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="text"
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              placeholder="Kategori / Mapel"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="text"
              value={rak}
              onChange={(e) => setRak(e.target.value)}
              placeholder="Lokasi Rak (misal Rak A-1)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="number"
              min={editing?.dipinjam ?? 0}
              value={stok}
              onChange={(e) => setStok(e.target.value)}
              placeholder="Stok Total"
              title={
                editing && (editing.dipinjam ?? 0) > 0
                  ? `Stok total (sedang dipinjam: ${editing.dipinjam} eks)`
                  : "Jumlah total eksemplar"
              }
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Sampul / Cover Buku Cetak (Opsional, otomatis dikompres ke WebP)
              </label>
              {(coverFile || coverUrl.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    setCoverFile(null);
                    setCoverUrl("");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                >
                  <X className="h-3 w-3" />
                  Hapus Cover
                </button>
              )}
            </div>

            <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                {activeCoverPreview ? (
                  <Image
                    src={activeCoverPreview}
                    alt={`Preview sampul ${judul || "buku cetak"}`}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-300 dark:text-slate-600">
                    <BookCopy className="h-5 w-5" />
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" />
                  {coverFile ? coverFile.name : "Upload Gambar Cover"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>

                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <Link2 className="h-3 w-3" />
                  atau link cover:
                </span>

                <input
                  type="url"
                  value={coverUrl}
                  onChange={(e) => {
                    setCoverUrl(e.target.value);
                    if (coverFile) setCoverFile(null);
                  }}
                  placeholder="https://..."
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saving ? "Menyimpan..." : editing ? "Perbarui" : "Simpan"}
            </button>
          </div>
        </form>
      )}

      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          Total koleksi buku cetak: <strong>{data?.total ?? 0}</strong> judul
        </span>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Kode</th>
              <th className="px-4 py-3">Judul & Penulis</th>
              <th className="px-4 py-3">Kategori & Rak</th>
              <th className="px-4 py-3">Stok & Ketersediaan</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Memuat data buku cetak...
                </td>
              </tr>
            ) : !data?.items.length ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Belum ada data buku cetak. Tambahkan manual atau impor menggunakan Template Excel.
                </td>
              </tr>
            ) : (
              data.items.map((book) => (
                <tr key={book.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 text-xs font-mono text-slate-600 dark:text-slate-300">
                    {book.kode_inventaris || "-"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="relative h-12 w-9 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                        {book.cover_url ? (
                          <Image
                            src={book.cover_url}
                            alt={`Sampul ${book.judul}`}
                            fill
                            unoptimized
                            loading="lazy"
                            decoding="async"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-slate-400 dark:text-slate-500">
                            <BookCopy className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {book.judul}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {book.penulis || "-"}
                          {book.penerbit ? ` • ${book.penerbit}` : ""}
                          {book.tahun_terbit ? ` (${book.tahun_terbit})` : ""}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    <p>{book.kategori || "-"}</p>
                    {book.rak && (
                      <p className="text-[11px] text-slate-400">{book.rak}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {(() => {
                      const available = getAvailablePhysicalStock(book);
                      const borrowed = book.dipinjam ?? 0;
                      return (
                        <div className="space-y-0.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              available > 0
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                            }`}
                          >
                            {available > 0
                              ? `Tersedia ${available} / ${book.stok}`
                              : `Habis (0 / ${book.stok})`}
                          </span>
                          {borrowed > 0 && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Dipinjam: {borrowed} eks
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(book)}
                        title="Edit buku cetak"
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(book)}
                        title="Hapus buku cetak"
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

      {(data?.total ?? 0) > PAGE_SIZE && (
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
