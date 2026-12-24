import type { SupabaseClient } from "@supabase/supabase-js";
import { compressCoverToWebP } from "@/lib/utils/image-compress";

/**
 * Mengekstrak path file di bucket Supabase Storage dari public URL.
 */
export function extractStoragePath(
  publicUrl: string | null | undefined,
  bucket: string
): string | null {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length).split("?")[0]);
}

/**
 * Mengompres gambar sampul menjadi WebP (maks lebar 500px, kualitas 72%)
 * lalu mengunggahnya ke bucket `covers` dan mengembalikan public URL.
 */
export async function uploadCompressedCover(
  supabase: SupabaseClient,
  file: File
): Promise<string> {
  const compressed = await compressCoverToWebP(file, 500, 0.72);
  const { data: uploadCover, error: coverErr } = await supabase.storage
    .from("covers")
    .upload(compressed.name, compressed, {
      cacheControl: "31536000",
      contentType: "image/webp",
      upsert: false,
    });
  if (coverErr) throw coverErr;

  const { data: pubCover } = supabase.storage
    .from("covers")
    .getPublicUrl(uploadCover.path);
  return pubCover.publicUrl;
}

/**
 * Mengompres gambar flyer majalah 1 halaman di browser menjadi WebP
 * (maks lebar 1080px, kualitas 74%) agar tetap tajam dibaca namun hemat
 * kuota Storage & Egress Supabase.
 */
export async function uploadCompressedMagazineImage(
  supabase: SupabaseClient,
  file: File
): Promise<{ publicUrl: string; compressedBytes: number }> {
  const compressed = await compressCoverToWebP(file, 1080, 0.74);
  const uniqueName = `majalah-${Date.now()}-${compressed.name.replace(/^cover-/, "")}`;
  const { data: uploaded, error: uploadErr } = await supabase.storage
    .from("covers")
    .upload(uniqueName, compressed, {
      cacheControl: "31536000",
      contentType: "image/webp",
      upsert: false,
    });
  if (uploadErr) throw uploadErr;

  const { data: pub } = supabase.storage
    .from("covers")
    .getPublicUrl(uploaded.path);
  return {
    publicUrl: pub.publicUrl,
    compressedBytes: compressed.size,
  };
}
