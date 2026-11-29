export function isLocalUploadUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return url.startsWith("/uploads/") || url.startsWith("/api/uploads/");
}

export function normalizeUploadUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (url.startsWith("/uploads/")) {
    return `/api${url}`;
  }
  return url;
}

export function getFileExtension(url: string | null | undefined): string {
  if (!url) return "";
  try {
    const clean = url.split("?")[0].split("#")[0];
    const lastDot = clean.lastIndexOf(".");
    if (lastDot === -1) return "";
    return clean.slice(lastDot).toLowerCase();
  } catch {
    return "";
  }
}

export function getFileExtensionLabel(url: string | null | undefined): string {
  const ext = getFileExtension(url).replace(/^\./, "").toUpperCase();
  return ext || "FILE";
}

const PREVIEWABLE_EXT = new Set([
  ".pdf",
  ".txt",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".svg",
]);

export function isBrowserPreviewableDoc(url: string | null | undefined): boolean {
  if (!url) return false;
  const ext = getFileExtension(url);
  if (!ext) return false;
  return PREVIEWABLE_EXT.has(ext);
}

export function isImageDoc(url: string | null | undefined): boolean {
  const ext = getFileExtension(url);
  return [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"].includes(ext);
}

/**
 * Converts a local upload URL into a forced-download URL (`?download=1`)
 * with an optional human-readable filename (the server preserves the real
 * stored extension automatically). External URLs are returned unchanged.
 */
export function toDownloadUrl(
  url: string | null | undefined,
  suggestedName?: string | null
): string {
  if (!url) return "";
  if (!isLocalUploadUrl(url)) return url;

  const base = normalizeUploadUrl(url);
  const sep = base.includes("?") ? "&" : "?";
  const params = new URLSearchParams({ download: "1" });
  if (suggestedName && suggestedName.trim()) {
    params.set("filename", suggestedName.trim());
  }
  return `${base}${sep}${params.toString()}`;
}
