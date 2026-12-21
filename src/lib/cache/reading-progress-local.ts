const PROGRESS_PREFIX = "gelis_progress_";

export interface LocalReadingProgress {
  halamanTerakhir: number;
  totalHalaman: number;
  updatedAt: number;
}

export function saveLocalReadingProgress(
  bukuId: string,
  progress: LocalReadingProgress
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${PROGRESS_PREFIX}${bukuId}`,
      JSON.stringify(progress)
    );
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}

export function getLocalReadingProgress(
  bukuId: string
): LocalReadingProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${PROGRESS_PREFIX}${bukuId}`);
    if (!raw) return null;
    return JSON.parse(raw) as LocalReadingProgress;
  } catch {
    return null;
  }
}
