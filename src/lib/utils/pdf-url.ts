/**
 * Mengubah tautan Google Drive (view/open/share) menjadi URL pratinjau embed,
 * atau mempertahankan URL PDF publik apa adanya.
 */
export function normalizePdfViewerUrl(rawUrl: string): {
  embedUrl: string;
  isGoogleDrive: boolean;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { embedUrl: "", isGoogleDrive: false };
  }

  // Format: https://drive.google.com/file/d/<FILE_ID>/view?...
  const driveFileMatch = trimmed.match(
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/
  );
  if (driveFileMatch?.[1]) {
    return {
      embedUrl: `https://drive.google.com/file/d/${driveFileMatch[1]}/preview`,
      isGoogleDrive: true,
    };
  }

  // Format: https://drive.google.com/open?id=<FILE_ID>
  const driveOpenMatch = trimmed.match(
    /drive\.google\.com\/(?:open|uc)\?.*id=([a-zA-Z0-9_-]+)/
  );
  if (driveOpenMatch?.[1]) {
    return {
      embedUrl: `https://drive.google.com/file/d/${driveOpenMatch[1]}/preview`,
      isGoogleDrive: true,
    };
  }

  return { embedUrl: trimmed, isGoogleDrive: false };
}

/**
 * Mengekstrak FILE_ID dari berbagai format tautan Google Drive.
 */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const fileMatch = trimmed.match(
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/
  );
  if (fileMatch?.[1]) return fileMatch[1];

  const lh3Match = trimmed.match(
    /lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/
  );
  if (lh3Match?.[1]) return lh3Match[1];

  const idMatch = trimmed.match(
    /drive\.google\.com\/(?:open|uc|thumbnail)\?.*id=([a-zA-Z0-9_-]+)/
  );
  if (idMatch?.[1]) return idMatch[1];

  return null;
}

/**
 * Mengubah tautan gambar Google Drive (view/open/uc/thumbnail/lh3) menjadi URL gambar langsung
 * agar dapat langsung ditampilkan pada tag <img> / <Image unoptimized>.
 */
export function normalizeGoogleDriveImageUrl(
  rawUrl: string,
  width = 1200
): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  const fileId = extractGoogleDriveFileId(trimmed);
  if (fileId) {
    return `https://lh3.googleusercontent.com/d/${fileId}=w${width}`;
  }

  return trimmed;
}

/**
 * URL cadangan (thumbnail) jika endpoint utama lh3 diblokir oleh browser/jaringan.
 */
export function getGoogleDriveThumbnailFallbackUrl(
  rawUrl: string,
  width = 1200
): string | null {
  const fileId = extractGoogleDriveFileId(rawUrl);
  if (!fileId) return null;
  return `https://drive.google.com/thumbnail?id=${fileId}&sz=w${width}`;
}

export function formatTanggalIndonesia(isoString: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}
