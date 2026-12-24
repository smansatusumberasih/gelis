"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  NotebookPen,
  Save,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  getLocalReadingProgress,
  saveLocalReadingProgress,
} from "@/lib/cache/reading-progress-local";
import { normalizePdfViewerUrl } from "@/lib/utils/pdf-url";
import { useToast } from "@/components/providers/toast-provider";
import { ReadingJournalForm } from "@/components/journal/reading-journal-form";
import type { JurnalLiterasi } from "@/types/database";

interface PdfReaderProps {
  bukuId: string;
  judul: string;
  penulis?: string;
  pdfUrl: string;
  totalHalamanDefault: number;
  userId: string | null;
  isAdmin?: boolean;
  initialPage: number;
  initialStatus?: "sedang_dibaca" | "selesai" | null;
  onClose: () => void;
  onJournalSaved?: (saved: JurnalLiterasi) => void;
}

export function PdfReader({
  bukuId,
  judul,
  penulis = "",
  pdfUrl,
  totalHalamanDefault,
  userId,
  isAdmin = false,
  initialPage,
  initialStatus = null,
  onClose,
  onJournalSaved,
}: PdfReaderProps) {
  const { showToast } = useToast();
  const { mutate: globalMutate } = useSWRConfig();
  const totalHalaman = Math.max(1, totalHalamanDefault || 100);
  const [halaman, setHalaman] = useState<number>(() => {
    // Jika buku sebelumnya sudah selesai lalu dibaca ulang, mulai dari halaman 1
    if (initialStatus === "selesai") {
      return 1;
    }
    if (userId && !isAdmin) {
      const local = getLocalReadingProgress(bukuId);
      if (local && local.halamanTerakhir > 0) {
        return Math.min(local.halamanTerakhir, totalHalaman);
      }
    }
    return Math.min(Math.max(1, initialPage), totalHalaman);
  });
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [useCompatViewer, setUseCompatViewer] = useState(false);
  const [slowLoad, setSlowLoad] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "saved">(
    "idle"
  );

  const lastSyncedPageRef = useRef<number>(initialPage);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialLoanSyncedRef = useRef(false);

  const { embedUrl, isGoogleDrive } = normalizePdfViewerUrl(pdfUrl);
  const compatUrl =
    embedUrl && !isGoogleDrive
      ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(embedUrl)}`
      : embedUrl;
  const activeBaseUrl = useCompatViewer ? compatUrl : embedUrl;
  const toolbarParam = isAdmin ? "toolbar=1" : "toolbar=0&navpanes=0";
  const viewerSrc =
    isGoogleDrive || useCompatViewer
      ? activeBaseUrl
      : `${activeBaseUrl}#page=${halaman}&zoom=${zoom}&${toolbarParam}`;

  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [showJournalModal, setShowJournalModal] = useState(false);
  const iframeLoading = Boolean(viewerSrc) && loadedUrl !== activeBaseUrl;

  useEffect(() => {
    if (!iframeLoading) {
      return;
    }
    const timer = setTimeout(() => setSlowLoad(true), 5000);
    return () => clearTimeout(timer);
  }, [iframeLoading, activeBaseUrl]);

  const syncToSupabase = useCallback(
    async (targetPage: number, markDone = false) => {
      if (!userId || isAdmin) return;
      setSyncStatus("saving");
      const persentase = markDone
        ? 100
        : Math.min(100, Math.round((targetPage / totalHalaman) * 100));
      const status = markDone ? "selesai" : "sedang_dibaca";

      try {
        const supabase = createClient();
        const { error } = await supabase.from("progres_baca").upsert(
          {
            user_id: userId,
            buku_id: bukuId,
            halaman_terakhir: targetPage,
            total_halaman: totalHalaman,
            persentase,
            status,
            terakhir_dibaca_at: new Date().toISOString(),
          },
          { onConflict: "user_id,buku_id" }
        );
        if (error) {
          throw error;
        }
        lastSyncedPageRef.current = targetPage;
        setSyncStatus("saved");
        void globalMutate("rak-bukuku");
      } catch (err) {
        setSyncStatus("idle");
        if (markDone) {
          showToast(
            err instanceof Error
              ? `Gagal menyimpan progres baca: ${err.message}`
              : "Gagal menyimpan progres baca.",
            "error"
          );
        }
      }
    },
    [bukuId, globalMutate, isAdmin, showToast, totalHalaman, userId]
  );

  // Simpan dulu ke localStorage setiap ganti halaman (khusus pembaca non-admin), lalu debounce sync ke Supabase (1.5 detik)
  const handlePageChange = useCallback(
    (nextPage: number) => {
      const clamped = Math.min(Math.max(1, nextPage), totalHalaman);
      setHalaman(clamped);

      if (!userId || isAdmin) return;
      saveLocalReadingProgress(bukuId, {
        halamanTerakhir: clamped,
        totalHalaman,
        updatedAt: Date.now(),
      });

      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        syncToSupabase(clamped);
      }, 1500);
    },
    [bukuId, isAdmin, syncToSupabase, totalHalaman, userId]
  );

  // Catat sesi baca/pinjam elektronik otomatis begitu pembaca online membuka buku
  useEffect(() => {
    if (!userId || isAdmin || initialLoanSyncedRef.current) return;
    initialLoanSyncedRef.current = true;
    void syncToSupabase(halaman);
  }, [halaman, isAdmin, syncToSupabase, userId]);

  // Sinkronkan progres terakhir saat komponen ditutup jika ada perubahan yang belum tersimpan
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  async function handleCloseReader() {
    if (userId && !isAdmin && halaman !== lastSyncedPageRef.current) {
      await syncToSupabase(halaman);
    }
    onClose();
  }

  const persentase = Math.min(100, Math.round((halaman / totalHalaman) * 100));
  const isLastPage = halaman >= totalHalaman;

  return (
    <div
      onContextMenu={(e) => {
        if (!isAdmin) e.preventDefault();
      }}
      className={
        fullscreen
          ? "fixed inset-0 z-50 flex h-[100dvh] flex-col bg-slate-900"
          : "overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-lg dark:border-slate-800"
      }
    >
      {/* Toolbar Pembaca Responsif */}
      <div className="flex flex-col gap-2.5 border-b border-slate-700 bg-slate-900 px-3 py-2.5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex items-start justify-between gap-2 sm:min-w-0 sm:flex-1">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{judul}</p>
            <p className="text-[11px] text-slate-400">
              {isAdmin ? (
                <>Mode Pratinjau Pengelola • Hal. {halaman} / {totalHalaman}</>
              ) : (
                <>
                  Progres: Hal. {halaman} / {totalHalaman} ({persentase}%)
                  {syncStatus === "saving" && " • Menyimpan..."}
                  {syncStatus === "saved" && " • Tersimpan"}
                </>
              )}
            </p>
          </div>

          {/* Tombol cepat di kanan atas untuk layar mobile */}
          <div className="flex shrink-0 items-center gap-1 sm:hidden">
            {isAdmin && (
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-slate-800 p-2 text-slate-200 hover:bg-slate-700"
                title="Buka di tab baru"
                aria-label="Buka PDF di tab baru"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              className="rounded-lg bg-slate-800 p-2 text-slate-200 hover:bg-slate-700"
              title={fullscreen ? "Keluar layar penuh" : "Layar penuh"}
              aria-label={fullscreen ? "Keluar layar penuh" : "Layar penuh"}
            >
              {fullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={handleCloseReader}
              className="rounded-lg bg-rose-600/85 p-2 text-white hover:bg-rose-600"
              title="Tutup pembaca"
              aria-label="Tutup pembaca"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:justify-end">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handlePageChange(halaman - 1)}
              disabled={halaman <= 1}
              className="rounded-lg bg-slate-800 p-2 text-slate-200 hover:bg-slate-700 disabled:opacity-40 sm:p-1.5"
              title="Halaman sebelumnya"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <input
              type="number"
              min={1}
              max={totalHalaman}
              value={halaman}
              onChange={(e) => handlePageChange(Number(e.target.value) || 1)}
              aria-label="Nomor halaman saat ini"
              className="w-14 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-center text-xs text-white focus:border-teal-500 focus:outline-none sm:py-1"
            />

            <button
              type="button"
              onClick={() => handlePageChange(halaman + 1)}
              disabled={halaman >= totalHalaman}
              className="rounded-lg bg-slate-800 p-2 text-slate-200 hover:bg-slate-700 disabled:opacity-40 sm:p-1.5"
              title="Halaman berikutnya"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {!isGoogleDrive && !useCompatViewer && (
            <div className="hidden items-center gap-1 md:flex">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(50, z - 25))}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                title="Perkecil"
                aria-label="Perkecil zoom"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="min-w-[42px] text-center text-[11px] font-semibold text-slate-300">
                {zoom}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(200, z + 25))}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                title="Perbesar"
                aria-label="Perbesar zoom"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {!isGoogleDrive && (
              <button
                type="button"
                onClick={() => {
                  setSlowLoad(false);
                  setUseCompatViewer((prev) => !prev);
                }}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  useCompatViewer
                    ? "bg-amber-600 text-white hover:bg-amber-500"
                    : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
                title="Ganti mode penampil PDF jika tampilan bawaan HP tidak muncul"
              >
                {useCompatViewer ? "Mode Bawaan" : "Mode Mobile"}
              </button>
            )}

            {userId && !isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setShowJournalModal(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-amber-500"
                  title="Tulis jurnal literasi untuk buku ini"
                >
                  <NotebookPen className="h-3.5 w-3.5" />
                  Jurnal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await syncToSupabase(halaman);
                    showToast(`Progres halaman ${halaman} tersimpan.`, "success");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-teal-600"
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan
                </button>
                <button
                  type="button"
                  disabled={!isLastPage}
                  title={
                    isLastPage
                      ? "Tandai buku selesai dibaca"
                      : `Buka sampai halaman terakhir (Hal. ${totalHalaman}) untuk menyelesaikan`
                  }
                  onClick={async () => {
                    if (!isLastPage) return;
                    await syncToSupabase(totalHalaman, true);
                    showToast("Selamat! Buku ditandai selesai dibaca.", "success");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 disabled:opacity-70"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Selesai
                </button>
              </>
            )}

            <div className="hidden items-center gap-1.5 sm:flex">
              {isAdmin && (
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                  title="Buka di tab baru"
                  aria-label="Buka PDF di tab baru"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}

              <button
                type="button"
                onClick={() => setFullscreen((f) => !f)}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                title={fullscreen ? "Keluar layar penuh" : "Layar penuh"}
                aria-label={fullscreen ? "Keluar layar penuh" : "Layar penuh"}
              >
                {fullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={handleCloseReader}
                className="rounded-lg bg-rose-600/80 p-1.5 text-white hover:bg-rose-600"
                title="Tutup pembaca"
                aria-label="Tutup pembaca"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Info ringkas mobile untuk PDF eksternal */}
      {!isGoogleDrive && !useCompatViewer && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/80 px-3 py-1.5 text-[11px] text-slate-300 sm:hidden">
          <span>Jika PDF tidak tampil di browser HP:</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSlowLoad(false);
                setUseCompatViewer(true);
              }}
              className="font-semibold text-teal-400 underline"
            >
              Pakai Mode Mobile
            </button>
            {isAdmin && (
              <>
                <span className="text-slate-600">•</span>
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-amber-400 underline"
                >
                  Tab Baru
                </a>
              </>
            )}
          </div>
        </div>
      )}

      {/* Area PDF Viewer */}
      <div
        className={
          fullscreen
            ? "relative flex-1 bg-slate-900"
            : "relative h-[72dvh] min-h-[380px] w-full bg-slate-900 sm:h-[76dvh] sm:min-h-[520px] lg:h-[80dvh]"
        }
      >
        {viewerSrc ? (
          <>
            {iframeLoading && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-900/90 px-4 text-center text-slate-200">
                <Loader2 className="h-7 w-7 animate-spin text-teal-400" />
                <p className="text-sm font-medium">
                  Memuat dokumen PDF dari server...
                </p>
                {slowLoad && (
                  <p className="max-w-sm text-xs text-slate-400">
                    Koneksi ke server eksternal membutuhkan waktu lebih lama atau
                    browser Anda tidak mendukung pratinjau PDF langsung.
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {!isGoogleDrive && !useCompatViewer && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlowLoad(false);
                        setUseCompatViewer(true);
                      }}
                      className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-600"
                    >
                      Coba Mode Mobile
                    </button>
                  )}
                  {isAdmin && (
                    <a
                      href={pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Buka langsung di tab baru
                    </a>
                  )}
                </div>
              </div>
            )}
            <iframe
              key={activeBaseUrl}
              src={viewerSrc}
              title={`Pembaca PDF ${judul}`}
              loading="eager"
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={() => {
                setSlowLoad(false);
                setLoadedUrl(activeBaseUrl);
              }}
              className="h-full w-full border-0 bg-white"
              allow="autoplay"
            />
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-300">
            Tautan PDF tidak valid atau belum tersedia.
          </div>
        )}
      </div>

      {showJournalModal && userId && !isAdmin && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl dark:border dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
                <NotebookPen className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                Tulis Jurnal Bacaan
              </h3>
              <button
                type="button"
                onClick={() => setShowJournalModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Tutup form jurnal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ReadingJournalForm
              userId={userId}
              compact
              prefilledBook={{
                id: bukuId,
                judul,
                penulis,
                bookType: "digital",
                totalHalaman,
              }}
              defaultPageStart={1}
              defaultPageEnd={halaman}
              defaultReadingStatus={isLastPage ? "selesai" : "sedang_dibaca"}
              onCancel={() => setShowJournalModal(false)}
              onSaved={(saved) => {
                onJournalSaved?.(saved);
                setShowJournalModal(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
