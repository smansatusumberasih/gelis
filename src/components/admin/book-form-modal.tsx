"use client";

import { useState } from "react";
import { Loader2, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isMissingUrutanColumnError } from "@/lib/queries/catalog";
import { uploadCompressedCover } from "@/lib/utils/storage";
import type { BukuDetail, Kategori, PdfSource } from "@/types/database";

const MAX_PDF_BYTES = 10 * 1024 * 1024; // Batas ketat 10 MB untuk hemat kuota 1 GB

interface BookFormModalProps {
  kategoriList: Kategori[];
  editingBook?: BukuDetail | null;
  onClose: () => void;
  onSaved: () => void;
}

export function BookFormModal({
  kategoriList,
  editingBook,
  onClose,
  onSaved,
}: BookFormModalProps) {
  const [judul, setJudul] = useState(editingBook?.judul ?? "");
  const [penulis, setPenulis] = useState(editingBook?.penulis ?? "");
  const [penerbit, setPenerbit] = useState(editingBook?.penerbit ?? "");
  const [tahunTerbit, setTahunTerbit] = useState(
    editingBook?.tahun_terbit ? String(editingBook.tahun_terbit) : ""
  );
  const [kategoriId, setKategoriId] = useState(
    editingBook?.kategori_id ?? kategoriList[0]?.id ?? ""
  );
  const [kelasTarget, setKelasTarget] = useState(
    editingBook?.kelas_target ?? "Semua"
  );
  const [jumlahHalaman, setJumlahHalaman] = useState(
    editingBook?.jumlah_halaman ? String(editingBook.jumlah_halaman) : "0"
  );
  const [sinopsis, setSinopsis] = useState(editingBook?.sinopsis ?? "");
  const [sumberPdf, setSumberPdf] = useState<PdfSource>(
    editingBook?.sumber_pdf ?? "external"
  );
  const [pdfUrl, setPdfUrl] = useState(editingBook?.pdf_url ?? "");
  const [coverUrl, setCoverUrl] = useState(editingBook?.cover_url ?? "");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"tersedia" | "arsip">(
    editingBook?.status ?? "tersedia"
  );
  const [urutan, setUrutan] = useState(
    editingBook?.urutan !== undefined ? String(editingBook.urutan) : "0"
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      let finalCoverUrl = coverUrl.trim() || null;
      let finalPdfUrl = pdfUrl.trim();
      let ukuranKb: number | null = editingBook?.ukuran_file_kb ?? null;

      // 1. Kompres otomatis cover ke WebP (maks lebar 500px, kualitas 72%) lalu upload dengan cacheControl 1 tahun
      if (coverFile) {
        finalCoverUrl = await uploadCompressedCover(supabase, coverFile);
      }

      // 2. Jika memilih upload PDF langsung ke bucket (opsional dengan batas ketat 10 MB)
      if (sumberPdf === "storage") {
        if (pdfFile) {
          if (pdfFile.size > MAX_PDF_BYTES) {
            throw new Error(
              "Ukuran file PDF melebihi batas maksimal 10 MB. Gunakan tautan eksternal (Google Drive) untuk file besar."
            );
          }
          const uniqueName = `ebook-${Date.now()}-${crypto.randomUUID()}.pdf`;
          const { data: uploadPdf, error: pdfErr } = await supabase.storage
            .from("ebooks")
            .upload(uniqueName, pdfFile, {
              cacheControl: "31536000",
              contentType: "application/pdf",
              upsert: false,
            });
          if (pdfErr) throw pdfErr;

          const { data: pubPdf } = supabase.storage
            .from("ebooks")
            .getPublicUrl(uploadPdf.path);
          finalPdfUrl = pubPdf.publicUrl;
          ukuranKb = Math.round(pdfFile.size / 1024);
        } else if (editingBook?.sumber_pdf !== "storage" || !finalPdfUrl) {
          throw new Error("Pilih file PDF untuk diunggah ke penyimpanan internal.");
        }
      }

      if (!finalPdfUrl) {
        throw new Error("URL PDF atau file PDF wajib diisi.");
      }

      const parsedUrutan = Number.isFinite(Number(urutan))
        ? Math.trunc(Number(urutan))
        : 0;

      const basePayload = {
        judul: judul.trim(),
        penulis: penulis.trim(),
        penerbit: penerbit.trim() || null,
        tahun_terbit: tahunTerbit ? Number(tahunTerbit) : null,
        kategori_id: kategoriId || null,
        kelas_target: kelasTarget,
        jumlah_halaman: Number(jumlahHalaman) || 0,
        sinopsis: sinopsis.trim() || null,
        cover_url: finalCoverUrl,
        pdf_url: finalPdfUrl,
        sumber_pdf: sumberPdf,
        ukuran_file_kb: ukuranKb,
        status,
      };

      const payload = {
        ...basePayload,
        urutan: parsedUrutan,
      };

      if (editingBook) {
        let { error } = await supabase
          .from("buku")
          .update(payload)
          .eq("id", editingBook.id);
        if (error && isMissingUrutanColumnError(error)) {
          if (parsedUrutan !== 0) {
            throw new Error(
              "Kolom urutan belum ada di database. Jalankan supabase/upgrade_buku_urutan.sql di Supabase SQL Editor terlebih dahulu."
            );
          }
          ({ error } = await supabase
            .from("buku")
            .update(basePayload)
            .eq("id", editingBook.id));
        }
        if (error) throw error;
      } else {
        let { error } = await supabase.from("buku").insert(payload);
        if (error && isMissingUrutanColumnError(error)) {
          if (parsedUrutan !== 0) {
            throw new Error(
              "Kolom urutan belum ada di database. Jalankan supabase/upgrade_buku_urutan.sql di Supabase SQL Editor terlebih dahulu."
            );
          }
          ({ error } = await supabase.from("buku").insert(basePayload));
        }
        if (error) throw error;
      }

      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan data buku."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {editingBook ? "Edit Koleksi Buku" : "Tambah Buku Digital Baru"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Judul Buku *
              </label>
              <input
                type="text"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Penulis *
              </label>
              <input
                type="text"
                required
                value={penulis}
                onChange={(e) => setPenulis(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kategori / Mapel
              </label>
              <select
                value={kategoriId}
                onChange={(e) => setKategoriId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {kategoriList.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Target Kelas
              </label>
              <select
                value={kelasTarget}
                onChange={(e) => setKelasTarget(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="Semua">Semua</option>
                <option value="Kelas X">Kelas X</option>
                <option value="Kelas XI">Kelas XI</option>
                <option value="Kelas XII">Kelas XII</option>
                <option value="Umum">Umum</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Jumlah Halaman
              </label>
              <input
                type="number"
                min={0}
                value={jumlahHalaman}
                onChange={(e) => setJumlahHalaman(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Penerbit
              </label>
              <input
                type="text"
                value={penerbit}
                onChange={(e) => setPenerbit(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tahun Terbit
              </label>
              <input
                type="number"
                value={tahunTerbit}
                onChange={(e) => setTahunTerbit(e.target.value)}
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
                placeholder="0"
                title="Angka lebih kecil tampil lebih awal di katalog"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Status
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "tersedia" | "arsip")
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="tersedia">Tersedia</option>
                <option value="arsip">Arsip</option>
              </select>
            </div>
          </div>

          {/* Sumber File PDF */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <label className="mb-2 block text-xs font-bold text-slate-800 dark:text-slate-200">
              Sumber E-Book (PDF)
            </label>
            <div className="mb-3 flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSumberPdf("external")}
                className={`rounded-lg px-3 py-1.5 font-semibold ${
                  sumberPdf === "external"
                    ? "bg-teal-700 text-white"
                    : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                Tautan Eksternal / Google Drive (Disarankan)
              </button>
              <button
                type="button"
                onClick={() => setSumberPdf("storage")}
                className={`rounded-lg px-3 py-1.5 font-semibold ${
                  sumberPdf === "storage"
                    ? "bg-teal-700 text-white"
                    : "border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                Upload Langsung (Maks 10 MB)
              </button>
            </div>

            {sumberPdf === "external" ? (
              <input
                type="url"
                required
                value={pdfUrl}
                onChange={(e) => setPdfUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/.../view atau URL PDF publik"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            ) : (
              <div className="space-y-2">
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                />
                {pdfUrl && !pdfFile && (
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    File saat ini: {pdfUrl}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Upload Cover WebP */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <label className="mb-1 block text-xs font-bold text-slate-800 dark:text-slate-200">
              Sampul Buku (Otomatis dikompres ke WebP ~500px)
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                {coverFile ? coverFile.name : "Pilih Gambar Cover"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">atau URL cover:</span>
              <input
                type="url"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Sinopsis Singkat
            </label>
            <textarea
              rows={3}
              value={sinopsis}
              onChange={(e) => setSinopsis(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingBook ? "Simpan Perubahan" : "Tambahkan Buku"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
