"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  NotebookPen,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import type {
  JournalBookType,
  JurnalLiterasi,
  ReadingStatus,
} from "@/types/database";

interface PrefilledBook {
  id: string;
  judul: string;
  penulis: string;
  bookType?: JournalBookType;
  totalHalaman?: number;
}

interface ReadingJournalFormProps {
  userId: string;
  prefilledBook?: PrefilledBook;
  defaultPageStart?: number;
  defaultPageEnd?: number;
  defaultReadingStatus?: ReadingStatus;
  editingJournal?: JurnalLiterasi | null;
  onSaved?: (saved: JurnalLiterasi) => void;
  onCancel?: () => void;
  compact?: boolean;
}

interface JournalDraft {
  manualBookTitle: string;
  manualBookAuthor: string;
  bookType: JournalBookType;
  readDate: string;
  pageStart: string;
  pageEnd: string;
  durationMinutes: string;
  readingStatus: ReadingStatus;
  judulResensi: string;
  isiResensi: string;
  keyLesson: string;
  kutipanFavorit: string;
  quotePage: string;
  newVocabulary: string;
  personalReflection: string;
  rating: number | null;
}

export function ReadingJournalForm({
  userId,
  prefilledBook,
  defaultPageStart = 1,
  defaultPageEnd = 1,
  defaultReadingStatus = "sedang_dibaca",
  editingJournal = null,
  onSaved,
  onCancel,
  compact = false,
}: ReadingJournalFormProps) {
  const { showToast } = useToast();
  const isEditing = Boolean(editingJournal);
  const draftKey = useMemo(() => {
    if (isEditing) return null;
    const bookScope = prefilledBook?.id ?? "manual";
    return `gelis:journal-draft:${userId}:${bookScope}`;
  }, [isEditing, prefilledBook?.id, userId]);

  const today = new Date().toISOString().slice(0, 10);

  const [manualBookTitle, setManualBookTitle] = useState(
    editingJournal?.manual_book_title ?? ""
  );
  const [manualBookAuthor, setManualBookAuthor] = useState(
    editingJournal?.manual_book_author ?? ""
  );
  const [bookType, setBookType] = useState<JournalBookType>(
    editingJournal?.book_type ?? prefilledBook?.bookType ?? (prefilledBook ? "digital" : "cetak")
  );
  const [readDate, setReadDate] = useState(
    editingJournal?.read_date ?? today
  );
  const [pageStart, setPageStart] = useState(
    String(editingJournal?.page_start ?? Math.max(1, defaultPageStart))
  );
  const [pageEnd, setPageEnd] = useState(
    String(
      editingJournal?.page_end ??
        Math.max(defaultPageStart, defaultPageEnd, 1)
    )
  );
  const [durationMinutes, setDurationMinutes] = useState(
    editingJournal?.duration_minutes ? String(editingJournal.duration_minutes) : ""
  );
  const [readingStatus, setReadingStatus] = useState<ReadingStatus>(
    editingJournal?.reading_status ?? defaultReadingStatus
  );
  const [judulResensi, setJudulResensi] = useState(
    editingJournal?.judul_resensi ?? ""
  );
  const [isiResensi, setIsiResensi] = useState(
    editingJournal?.isi_resensi ?? ""
  );
  const [keyLesson, setKeyLesson] = useState(editingJournal?.key_lesson ?? "");
  const [kutipanFavorit, setKutipanFavorit] = useState(
    editingJournal?.kutipan_favorit ?? ""
  );
  const [quotePage, setQuotePage] = useState(
    editingJournal?.quote_page ? String(editingJournal.quote_page) : ""
  );
  const [newVocabulary, setNewVocabulary] = useState(
    editingJournal?.new_vocabulary ?? ""
  );
  const [personalReflection, setPersonalReflection] = useState(
    editingJournal?.personal_reflection ?? ""
  );
  const [rating, setRating] = useState<number | null>(
    editingJournal?.rating ?? (defaultReadingStatus === "selesai" ? 5 : null)
  );

  const [optionalOpen, setOptionalOpen] = useState(
    Boolean(
      editingJournal?.duration_minutes ||
        editingJournal?.kutipan_favorit ||
        editingJournal?.new_vocabulary ||
        editingJournal?.personal_reflection ||
        editingJournal?.reading_status === "selesai"
    )
  );
  const [draftRestored, setDraftRestored] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  // Pulihkan draf tersimpan dari localStorage (khusus mode buat baru)
  useEffect(() => {
    if (!draftKey || typeof window === "undefined") return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(draftKey);
        if (!raw) return;
        const saved = JSON.parse(raw) as Partial<JournalDraft>;
        if (saved.manualBookTitle !== undefined) setManualBookTitle(saved.manualBookTitle);
        if (saved.manualBookAuthor !== undefined) setManualBookAuthor(saved.manualBookAuthor);
        if (saved.bookType) setBookType(saved.bookType);
        if (saved.readDate) setReadDate(saved.readDate);
        if (saved.pageStart) setPageStart(saved.pageStart);
        if (saved.pageEnd) setPageEnd(saved.pageEnd);
        if (saved.durationMinutes !== undefined) setDurationMinutes(saved.durationMinutes);
        if (saved.readingStatus) setReadingStatus(saved.readingStatus);
        if (saved.judulResensi !== undefined) setJudulResensi(saved.judulResensi);
        if (saved.isiResensi !== undefined) setIsiResensi(saved.isiResensi);
        if (saved.keyLesson !== undefined) setKeyLesson(saved.keyLesson);
        if (saved.kutipanFavorit !== undefined) setKutipanFavorit(saved.kutipanFavorit);
        if (saved.quotePage !== undefined) setQuotePage(saved.quotePage);
        if (saved.newVocabulary !== undefined) setNewVocabulary(saved.newVocabulary);
        if (saved.personalReflection !== undefined) setPersonalReflection(saved.personalReflection);
        if (saved.rating !== undefined) setRating(saved.rating);
        setDraftRestored(true);
      } catch {
        // Abaikan draf rusak
      }
    });
    return () => {
      active = false;
    };
  }, [draftKey]);

  // Simpan draf otomatis ke localStorage saat mengetik
  useEffect(() => {
    if (!draftKey || typeof window === "undefined") return;
    const hasContent =
      judulResensi.trim() ||
      isiResensi.trim() ||
      keyLesson.trim() ||
      manualBookTitle.trim() ||
      kutipanFavorit.trim() ||
      newVocabulary.trim() ||
      personalReflection.trim();

    if (!hasContent) return;

    const timer = setTimeout(() => {
      const payload: JournalDraft = {
        manualBookTitle,
        manualBookAuthor,
        bookType,
        readDate,
        pageStart,
        pageEnd,
        durationMinutes,
        readingStatus,
        judulResensi,
        isiResensi,
        keyLesson,
        kutipanFavorit,
        quotePage,
        newVocabulary,
        personalReflection,
        rating,
      };
      try {
        window.localStorage.setItem(draftKey, JSON.stringify(payload));
      } catch {
        // Kuota penuh / mode privat
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [
    bookType,
    draftKey,
    durationMinutes,
    isiResensi,
    judulResensi,
    keyLesson,
    kutipanFavorit,
    manualBookAuthor,
    manualBookTitle,
    newVocabulary,
    pageEnd,
    pageStart,
    personalReflection,
    quotePage,
    rating,
    readDate,
    readingStatus,
  ]);

  function clearDraft() {
    if (draftKey && typeof window !== "undefined") {
      window.localStorage.removeItem(draftKey);
    }
    setDraftRestored(false);
  }

  function handleResetDraft() {
    clearDraft();
    if (!prefilledBook) {
      setManualBookTitle("");
      setManualBookAuthor("");
    }
    setJudulResensi("");
    setIsiResensi("");
    setKeyLesson("");
    setDurationMinutes("");
    setKutipanFavorit("");
    setQuotePage("");
    setNewVocabulary("");
    setPersonalReflection("");
    setRating(null);
    setReadDate(today);
    setPageStart("1");
    setPageEnd(String(Math.max(1, defaultPageEnd)));
    setReadingStatus("sedang_dibaca");
    showToast("Draf jurnal dibersihkan.", "info");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormMsg(null);

    const parsedStart = Math.max(1, Math.trunc(Number(pageStart) || 1));
    const parsedEnd = Math.max(parsedStart, Math.trunc(Number(pageEnd) || parsedStart));
    const parsedDuration = durationMinutes.trim()
      ? Math.max(1, Math.trunc(Number(durationMinutes)))
      : null;
    const parsedQuotePage = quotePage.trim()
      ? Math.max(1, Math.trunc(Number(quotePage)))
      : null;

    if (!prefilledBook && !editingJournal?.buku_id && !manualBookTitle.trim()) {
      setFormMsg("Judul buku wajib diisi untuk buku di luar katalog.");
      return;
    }

    if (isiResensi.trim().length < 20) {
      setFormMsg("Ringkasan bacaan terlalu singkat. Tulis minimal 2–5 kalimat.");
      return;
    }

    if (!keyLesson.trim()) {
      setFormMsg("Pesan moral atau wawasan baru wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const baseFields = {
        buku_id: editingJournal ? editingJournal.buku_id : (prefilledBook?.id ?? null),
        manual_book_title:
          prefilledBook || editingJournal?.buku_id
            ? null
            : manualBookTitle.trim() || null,
        manual_book_author:
          prefilledBook || editingJournal?.buku_id
            ? null
            : manualBookAuthor.trim() || null,
        book_type: bookType,
        read_date: readDate || today,
        page_start: parsedStart,
        page_end: parsedEnd,
        duration_minutes: parsedDuration,
        reading_status: readingStatus,
        judul_resensi: judulResensi.trim(),
        isi_resensi: isiResensi.trim(),
        key_lesson: keyLesson.trim(),
        kutipan_favorit: kutipanFavorit.trim() || null,
        quote_page: parsedQuotePage,
        new_vocabulary: newVocabulary.trim() || null,
        personal_reflection: personalReflection.trim() || null,
        rating: readingStatus === "selesai" ? (rating ?? 5) : null,
      };

      const selectColumns =
        "id, user_id, buku_id, manual_book_title, manual_book_author, book_type, read_date, page_start, page_end, duration_minutes, reading_status, judul_resensi, isi_resensi, key_lesson, kutipan_favorit, quote_page, new_vocabulary, personal_reflection, rating, status_verifikasi, catatan_guru, verified_at, created_at, buku:buku_id(id, judul, penulis, cover_url)";

      if (editingJournal) {
        const { data, error } = await supabase
          .from("jurnal_literasi")
          .update(baseFields)
          .eq("id", editingJournal.id)
          .select(selectColumns)
          .single();
        if (error) throw error;

        showToast("Jurnal literasi berhasil diperbarui!", "success");
        onSaved?.(data as unknown as JurnalLiterasi);
      } else {
        const { data, error } = await supabase
          .from("jurnal_literasi")
          .insert({
            user_id: userId,
            ...baseFields,
          })
          .select(selectColumns)
          .single();
        if (error) throw error;

        clearDraft();
        setJudulResensi("");
        setIsiResensi("");
        setKeyLesson("");
        setDurationMinutes("");
        setKutipanFavorit("");
        setQuotePage("");
        setNewVocabulary("");
        setPersonalReflection("");
        if (!prefilledBook) {
          setManualBookTitle("");
          setManualBookAuthor("");
        }
        setFormMsg(
          "Jurnal literasi berhasil dikirim dan menunggu verifikasi guru/pustakawan."
        );
        showToast("Jurnal literasi berhasil dikirim!", "success");
        onSaved?.(data as unknown as JurnalLiterasi);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal menyimpan jurnal literasi. Pastikan migrasi SQL terbaru sudah dijalankan.";
      setFormMsg(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={compact ? "space-y-3" : "space-y-4"}>
      {draftRestored && !isEditing && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Save className="h-3.5 w-3.5" />
            Draf tersimpan otomatis dipulihkan dari perangkat ini.
          </span>
          <button
            type="button"
            onClick={handleResetDraft}
            className="inline-flex items-center gap-1 font-semibold underline hover:text-amber-950 dark:hover:text-amber-100"
          >
            <Trash2 className="h-3 w-3" />
            Hapus
          </button>
        </div>
      )}

      {formMsg && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
          {formMsg}
        </div>
      )}

      {/* Info Buku Terisi Otomatis atau Input Manual Buku Cetak Luar Katalog */}
      {prefilledBook ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800/60">
          <p className="font-bold text-slate-900 dark:text-slate-100">
            {prefilledBook.judul}
          </p>
          <p className="text-slate-500 dark:text-slate-400">
            {prefilledBook.penulis} •{" "}
            {bookType === "digital" ? "Buku Elektronik" : "Buku Cetak"}
          </p>
        </div>
      ) : !editingJournal?.buku_id ? (
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Judul Buku (Luar Katalog / Buku Fisik) *
            </label>
            <input
              type="text"
              required
              value={manualBookTitle}
              onChange={(e) => setManualBookTitle(e.target.value)}
              placeholder="Contoh: Laskar Pelangi"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Penulis Buku
            </label>
            <input
              type="text"
              value={manualBookAuthor}
              onChange={(e) => setManualBookAuthor(e.target.value)}
              placeholder="Nama penulis..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Jenis Buku
            </label>
            <select
              value={bookType}
              onChange={(e) => setBookType(e.target.value as JournalBookType)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="cetak">Buku Cetak / Fisik</option>
              <option value="digital">Buku Digital / E-Book</option>
            </select>
          </div>
        </div>
      ) : null}

      {/* Bagian 1: Wajib Diisi */}
      <div className="space-y-3 rounded-2xl border border-teal-200/80 bg-teal-50/30 p-3.5 sm:p-4 dark:border-teal-900/60 dark:bg-teal-950/20">
        <p className="text-[11px] font-bold uppercase tracking-wide text-teal-800 dark:text-teal-300">
          Wajib Diisi
        </p>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="col-span-2 sm:col-span-1">
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tanggal Baca *
            </label>
            <input
              type="date"
              required
              value={readDate}
              onChange={(e) => setReadDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Hal. Mulai *
            </label>
            <input
              type="number"
              min={1}
              required
              value={pageStart}
              onChange={(e) => setPageStart(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Hal. Selesai *
            </label>
            <input
              type="number"
              min={1}
              required
              value={pageEnd}
              onChange={(e) => setPageEnd(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="col-span-2 sm:col-span-1">
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Status Baca *
            </label>
            <select
              value={readingStatus}
              onChange={(e) => {
                const next = e.target.value as ReadingStatus;
                setReadingStatus(next);
                if (next === "selesai" && rating === null) {
                  setRating(5);
                }
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="sedang_dibaca">Sedang Dibaca</option>
              <option value="selesai">Selesai</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Judul Jurnal / Resensi *
          </label>
          <input
            type="text"
            required
            value={judulResensi}
            onChange={(e) => setJudulResensi(e.target.value)}
            placeholder="Contoh: Pelajaran Berharga dari Bab 3"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Ringkasan Bacaan (2–5 kalimat) *
          </label>
          <textarea
            required
            rows={3}
            value={isiResensi}
            onChange={(e) => setIsiResensi(e.target.value)}
            placeholder="Ceritakan secara singkat isi bagian buku yang baru kamu baca..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Pesan Moral / Wawasan Baru *
          </label>
          <textarea
            required
            rows={2}
            value={keyLesson}
            onChange={(e) => setKeyLesson(e.target.value)}
            placeholder="Apa nilai positif atau pengetahuan baru yang kamu dapatkan?"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Bagian 2: Opsional (Accordion Buka/Tutup) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40">
        <button
          type="button"
          onClick={() => setOptionalOpen((o) => !o)}
          className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-bold text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <span>Bagian Opsional (Kutipan, Kosakata, Tanggapan & Rating)</span>
          {optionalOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>

        {optionalOpen && (
          <div className="space-y-3 border-t border-slate-200 p-4 dark:border-slate-800">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Durasi Baca (Menit)
                </label>
                <input
                  type="number"
                  min={1}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  placeholder="Contoh: 25"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Halaman Kutipan
                </label>
                <input
                  type="number"
                  min={1}
                  value={quotePage}
                  onChange={(e) => setQuotePage(e.target.value)}
                  placeholder="Contoh: 42"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kutipan Favorit
              </label>
              <input
                type="text"
                value={kutipanFavorit}
                onChange={(e) => setKutipanFavorit(e.target.value)}
                placeholder="Kalimat paling berkesan dari buku..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Kosakata Baru (1–3 kata sulit & artinya)
              </label>
              <textarea
                rows={2}
                value={newVocabulary}
                onChange={(e) => setNewVocabulary(e.target.value)}
                placeholder="Contoh: Efemeral = berlangsung sangat singkat"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tanggapan Pribadi / Pertanyaan Lanjutan
              </label>
              <textarea
                rows={2}
                value={personalReflection}
                onChange={(e) => setPersonalReflection(e.target.value)}
                placeholder="Apa pendapatmu atau hal yang membuatmu penasaran?"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            {readingStatus === "selesai" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Rating Buku (1–5 Bintang)
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Beri ${star} bintang`}
                      className="rounded-lg p-1 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          (rating ?? 0) >= star
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300 dark:text-slate-600"
                        }`}
                      />
                    </button>
                  ))}
                  {rating && (
                    <span className="ml-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {rating} / 5
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Rating cepat saat status selesai meski accordion tertutup */}
      {!optionalOpen && readingStatus === "selesai" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/50 px-3.5 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/20">
          <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
            Rating Buku (Opsional):
          </span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                aria-label={`Beri ${star} bintang`}
                className="p-0.5"
              >
                <Star
                  className={`h-5 w-5 ${
                    (rating ?? 0) >= star
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-300 dark:text-slate-600"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Batal
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <NotebookPen className="h-4 w-4" />
          )}
          {isEditing ? "Simpan Perubahan" : "Kirim Jurnal Literasi"}
        </button>
      </div>
    </form>
  );
}
