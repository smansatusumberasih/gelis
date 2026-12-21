const MASTER_CACHE_PREFIX = "gelis_master_";
const PROGRESS_CACHE_PREFIX = "gelis_progress_";
const DAILY_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam

interface CacheEnvelope<T> {
  data: T;
  expiresAt: number;
}

/**
 * Simpan data master non-sensitif (kategori, daftar kelas, pengaturan umum)
 * di localStorage dengan TTL harian. Jangan pernah menyimpan token/kredensial di sini.
 */
export function setMasterCache<T>(key: string, data: T): void {
  if (typeof window === "undefined") return;
  try {
    const payload: CacheEnvelope<T> = {
      data,
      expiresAt: Date.now() + DAILY_TTL_MS,
    };
    window.localStorage.setItem(
      `${MASTER_CACHE_PREFIX}${key}`,
      JSON.stringify(payload)
    );
  } catch {
    // Abaikan jika kuota localStorage penuh atau diblokir di mode privat
  }
}

export function getMasterCache<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${MASTER_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed.expiresAt !== "number") return null;
    if (Date.now() > parsed.expiresAt) {
      window.localStorage.removeItem(`${MASTER_CACHE_PREFIX}${key}`);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

/**
 * Bersihkan seluruh cache master dan progres lokal saat pengguna logout.
 */
export function clearGelisLocalCache(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (
        k &&
        (k.startsWith(MASTER_CACHE_PREFIX) || k.startsWith(PROGRESS_CACHE_PREFIX))
      ) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Abaikan error storage
  }
}
