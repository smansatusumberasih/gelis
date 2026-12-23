const GUEST_SESSION_KEY = "gelis_guest_session";
const GUEST_EVENT_NAME = "gelis-guest-change";

export interface GuestSession {
  namaLengkap: string;
  alamat: string;
  createdAt: number;
}

export function getGuestSession(): GuestSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GUEST_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuestSession>;
    if (!parsed.namaLengkap || !parsed.alamat) return null;
    return {
      namaLengkap: String(parsed.namaLengkap),
      alamat: String(parsed.alamat),
      createdAt: Number(parsed.createdAt) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveGuestSession(session: GuestSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(session));
    window.dispatchEvent(new Event(GUEST_EVENT_NAME));
  } catch {
    // Abaikan jika storage penuh/dibatasi
  }
}

export function clearGuestSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GUEST_SESSION_KEY);
    window.dispatchEvent(new Event(GUEST_EVENT_NAME));
  } catch {
    // Abaikan
  }
}

export function subscribeGuestSession(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (e: StorageEvent) => {
    if (e.key === GUEST_SESSION_KEY || e.key === null) {
      onChange();
    }
  };
  window.addEventListener(GUEST_EVENT_NAME, onChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(GUEST_EVENT_NAME, onChange);
    window.removeEventListener("storage", handleStorage);
  };
}
