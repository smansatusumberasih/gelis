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
