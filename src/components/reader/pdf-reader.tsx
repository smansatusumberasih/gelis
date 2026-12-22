"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Minimize2,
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

interface PdfReaderProps {
  bukuId: string;
  judul: string;
  pdfUrl: string;
  totalHalamanDefault: number;
  userId: string | null;
  initialPage: number;
  onClose: () => void;
}

export function PdfReader({
  bukuId,
  judul,
  pdfUrl,
  totalHalamanDefault,
  userId,
  initialPage,
  onClose,
}: PdfReaderProps) {
  const { showToast } = useToast();
  const totalHalaman = Math.max(1, totalHalamanDefault || 100);
  const [halaman, setHalaman] = useState<number>(() => {
    const local = getLocalReadingProgress(bukuId);
    if (local && local.halamanTerakhir > 0) {
      return Math.min(local.halamanTerakhir, totalHalaman);
    }
    return Math.min(Math.max(1, initialPage), totalHalaman);
  });
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "saved">(
    "idle"
  );

  const lastSyncedPageRef = useRef<number>(initialPage);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { embedUrl, isGoogleDrive } = normalizePdfViewerUrl(pdfUrl);
  const viewerSrc = isGoogleDrive
    ? embedUrl
    : `${embedUrl}#page=${halaman}&zoom=${zoom}&toolbar=1`;

  const syncToSupabase = useCallback(
    async (targetPage: number, markDone = false) => {
      if (!userId) return;
      setSyncStatus("saving");
      const persentase = markDone
        ? 100
        : Math.min(100, Math.round((targetPage / totalHalaman) * 100));
      const status =
        markDone || targetPage >= totalHalaman ? "selesai" : "sedang_dibaca";

      try {
        const supabase = createClient();
        await supabase.from("progres_baca").upsert(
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
        lastSyncedPageRef.current = targetPage;
        setSyncStatus("saved");
      } catch {
        setSyncStatus("idle");
      }
    },
    [bukuId, totalHalaman, userId]
  );

  // Simpan dulu ke localStorage setiap ganti halaman, lalu debounce sync ke Supabase (1.5 detik)
  const handlePageChange = useCallback(
    (nextPage: number) => {
      const clamped = Math.min(Math.max(1, nextPage), totalHalaman);
      setHalaman(clamped);
      saveLocalReadingProgress(bukuId, {
        halamanTerakhir: clamped,
        totalHalaman,
        updatedAt: Date.now(),
      });

      if (!userId) return;
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        syncToSupabase(clamped);
      }, 1500);
    },
    [bukuId, syncToSupabase, totalHalaman, userId]
  );

  // Sinkronkan progres terakhir saat komponen ditutup jika ada perubahan yang belum tersimpan
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  async function handleCloseReader() {
    if (userId && halaman !== lastSyncedPageRef.current) {
      await syncToSupabase(halaman);
    }
    onClose();
  }

  const persentase = Math.min(100, Math.round((halaman / totalHalaman) * 100));

  return (
    <div
      className={
        fullscreen
          ? "fixed inset-0 z-50 flex flex-col bg-slate-900"
          : "overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-lg"
      }
    >
      {/* Toolbar Pembaca */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 bg-slate-900 px-4 py-2.5 text-white">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{judul}</p>
          <p className="text-[11px] text-slate-400">
            Progres: Halaman {halaman} dari {totalHalaman} ({persentase}%)
            {syncStatus === "saving" && " • Menyimpan..."}
            {syncStatus === "saved" && " • Tersimpan"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handlePageChange(halaman - 1)}
            disabled={halaman <= 1}
            className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
            title="Halaman sebelumnya"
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
            className="w-14 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-center text-xs text-white focus:border-teal-500 focus:outline-none"
          />

          <button
            type="button"
            onClick={() => handlePageChange(halaman + 1)}
            disabled={halaman >= totalHalaman}
            className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
            title="Halaman berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {!isGoogleDrive && (
            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(50, z - 25))}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
                title="Perkecil"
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
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>
          )}

          {userId && (
            <>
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
                onClick={async () => {
                  handlePageChange(totalHalaman);
                  await syncToSupabase(totalHalaman, true);
                  showToast("Selamat! Buku ditandai selesai dibaca.", "success");
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-600"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Selesai
              </button>
            </>
          )}

          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
            title="Buka di tab baru"
          >
            <ExternalLink className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            className="rounded-lg bg-slate-800 p-1.5 text-slate-200 hover:bg-slate-700"
            title={fullscreen ? "Keluar layar penuh" : "Layar penuh"}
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
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Area PDF Viewer */}
      <div className={fullscreen ? "flex-1" : "h-[70vh] min-h-[460px] w-full"}>
        {viewerSrc ? (
          <iframe
            src={viewerSrc}
            title={`Pembaca PDF ${judul}`}
            className="h-full w-full border-0 bg-white"
            allow="autoplay"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-300">
            Tautan PDF tidak valid atau belum tersedia.
          </div>
        )}
      </div>
    </div>
  );
}
