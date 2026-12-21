import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

/**
 * Inisialisasi Supabase client untuk Server Components, Server Actions, dan Route Handlers.
 * Menggunakan cookie sesi pengguna dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
 */
export async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Konfigurasi Supabase server belum lengkap: pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY tersedia."
    );
  }

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Diabaikan saat dipanggil dari Server Component read-only;
          // middleware menangani refresh sesi secara berkala.
        }
      },
    },
  });
}

/**
 * Client khusus server dengan SUPABASE_SECRET_KEY (sb_secret_...).
 * HANYA boleh dipanggil di Server Action atau API Route setelah validasi otorisasi.
 */
export function createAdminSupabaseClient() {
  if (typeof window !== "undefined") {
    throw new Error("createAdminSupabaseClient tidak boleh dipanggil di browser.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!url || !secretKey) {
    throw new Error(
      "SUPABASE_SECRET_KEY atau NEXT_PUBLIC_SUPABASE_URL belum dikonfigurasi di server."
    );
  }

  return createSupabaseJsClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
