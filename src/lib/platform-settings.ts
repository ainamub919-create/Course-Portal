import { promises as fs } from "fs";
import path from "path";
import { db } from "@/lib/db";

export const DEFAULT_APP_NAME = "CourseLearn";

export interface PlatformBranding {
  appName: string;
  logoUrl: string | null;
}

/**
 * Fetch platform-wide app name & logo settings (with safe fallback).
 */
export async function getPlatformSettings(): Promise<PlatformBranding> {
  try {
    const row = await db.platformSettings.findUnique({
      where: { id: "default" },
      select: { appName: true, logoUrl: true },
    });
    const appName = row?.appName?.trim() || DEFAULT_APP_NAME;
    let logoUrl = row?.logoUrl || null;
    if (logoUrl && (logoUrl.startsWith("/uploads/") || logoUrl.startsWith("/api/uploads/"))) {
      const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
      const rel = logoUrl.replace(/^\/(?:api\/)?uploads\//, "");
      const resolved = path.resolve(uploadsRoot, rel);
      if (!resolved.startsWith(uploadsRoot + path.sep)) {
        logoUrl = null;
      } else {
        try {
          await fs.access(resolved);
        } catch {
          const stored = await db.storedFile.findUnique({
            where: { pathKey: rel },
            select: { id: true },
          });
          if (!stored) {
            logoUrl = null;
          }
        }
      }
    }
    return { appName, logoUrl };
  } catch {
    return { appName: DEFAULT_APP_NAME, logoUrl: null };
  }
}

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

/**
 * Converts a local `/uploads/...` or `/api/uploads/...` asset path into a
 * self-contained base64 data URI so certificate previews and downloaded
 * HTML/PDF files render images offline cleanly.
 */
export async function resolvePublicUploadAsDataUri(
  url: string | null | undefined
): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith("data:") || /^https?:\/\//i.test(url)) {
    return url;
  }
  if (!url.startsWith("/uploads/") && !url.startsWith("/api/uploads/")) {
    return null;
  }

  const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
  const rel = url.replace(/^\/(?:api\/)?uploads\//, "");
  const resolved = path.resolve(uploadsRoot, rel);
  if (!resolved.startsWith(uploadsRoot + path.sep)) {
    return null;
  }

  const ext = path.extname(resolved).toLowerCase();
  const mime = MIME_BY_EXT[ext] || "image/png";

  try {
    const buf = await fs.readFile(resolved);
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    try {
      const stored = await db.storedFile.findUnique({
        where: { pathKey: rel },
        select: { data: true, mimeType: true },
      });
      if (!stored) return null;
      const buf = Buffer.from(stored.data);
      const resolvedMime =
        stored.mimeType && stored.mimeType !== "application/octet-stream"
          ? stored.mimeType
          : mime;
      return `data:${resolvedMime};base64,${buf.toString("base64")}`;
    } catch {
      return null;
    }
  }
}
