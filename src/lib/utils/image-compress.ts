/**
 * Mengompres gambar cover buku di sisi browser menjadi format WebP
 * dengan lebar maksimum 500px dan kualitas 72% untuk menghemat kuota Storage & Egress.
 */
export async function compressCoverToWebP(
  file: File,
  maxWidth = 500,
  quality = 0.72
): Promise<File> {
  if (typeof window === "undefined") {
    throw new Error("Kompresi gambar hanya dapat dijalankan di browser.");
  }

  const imageBitmap = await createImageBitmap(file);
  const scale = imageBitmap.width > maxWidth ? maxWidth / imageBitmap.width : 1;
  const targetWidth = Math.round(imageBitmap.width * scale);
  const targetHeight = Math.round(imageBitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    imageBitmap.close();
    throw new Error("Canvas 2D tidak tersedia.");
  }

  ctx.drawImage(imageBitmap, 0, 0, targetWidth, targetHeight);
  imageBitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Gagal mengonversi gambar ke format WebP."));
      },
      "image/webp",
      quality
    );
  });

  const uniqueId =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return new File([blob], `cover-${uniqueId}.webp`, {
    type: "image/webp",
    lastModified: Date.now(),
  });
}
