import type { UserRole } from "@/types/database";

/**
 * Menormalkan string peran dari database/metadata.
 * Mengakomodasi alias superadmin/administrator sebagai peran "admin" (full akses).
 */
export function normalizeUserRole(raw?: string | null): UserRole | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (
    cleaned === "admin" ||
    cleaned === "administrator" ||
    cleaned === "superadmin"
  ) {
    return "admin";
  }
  if (
    cleaned === "pustakawan" ||
    cleaned === "kepala_sekolah" ||
    cleaned === "guru" ||
    cleaned === "siswa"
  ) {
    return cleaned;
  }
  return null;
}

/**
 * Mengembalikan true jika peran merupakan pengelola (admin / pustakawan),
 * bukan pembaca atau peminjam.
 */
export function isManagerRole(raw?: string | null): boolean {
  const normalized = normalizeUserRole(raw);
  return normalized === "admin" || normalized === "pustakawan";
}
