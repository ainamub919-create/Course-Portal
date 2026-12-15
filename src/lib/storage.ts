import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { db } from "@/lib/db";

const UPLOAD_DIR = path.resolve(process.cwd(), "public", "uploads");
const PUBLIC_PREFIX = "/api/uploads";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mkv": "video/x-matroska",
};

export async function ensureUploadDir() {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
}

export function isAbsoluteUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function sanitizeSubDir(subDir: string): string {
  if (!subDir) return "";
  return subDir
    .split(/[/\\]+/)
    .map((seg) => seg.trim().replace(/[^a-zA-Z0-9_-]/g, ""))
    .filter((seg) => seg && seg !== "." && seg !== "..")
    .join("/");
}

export async function saveUploadedFile(
  file: File,
  subDir: string = ""
): Promise<{ url: string; size: number; ext: string }> {
  await ensureUploadDir();
  const safeSubDir = sanitizeSubDir(subDir);
  const targetDir = safeSubDir ? path.resolve(UPLOAD_DIR, safeSubDir) : UPLOAD_DIR;
  if (
    targetDir !== UPLOAD_DIR &&
    !targetDir.startsWith(UPLOAD_DIR + path.sep)
  ) {
    throw new Error("Invalid upload directory");
  }
  await fs.mkdir(targetDir, { recursive: true });

  const ext = path.extname(file.name) || "";
  const safeExt = ext.toLowerCase().replace(/[^a-z0-9.]/g, "");
  const name = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${safeExt}`;
  const filePath = path.resolve(targetDir, name);
  if (!filePath.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error("Invalid upload file path");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(filePath, buffer);

  const pathKey = safeSubDir ? `${safeSubDir}/${name}` : name;
  const mimeType =
    file.type && file.type !== "application/octet-stream"
      ? file.type
      : MIME_BY_EXT[safeExt] || "application/octet-stream";

  try {
    await db.storedFile.upsert({
      where: { pathKey },
      update: { mimeType, data: buffer, size: buffer.length },
      create: { pathKey, mimeType, data: buffer, size: buffer.length },
    });
  } catch (err) {
    console.warn("[storage] Failed to persist upload to database:", err);
  }

  const url = `${PUBLIC_PREFIX}/${pathKey}`;
  return { url, size: buffer.length, ext: safeExt };
}

export const ALLOWED_VIDEO_EXT = [".mp4", ".webm", ".mov", ".mkv"];
export const ALLOWED_DOC_EXT = [".pdf", ".doc", ".docx", ".ppt", ".pptx", ".txt"];
export const ALLOWED_IMAGE_EXT = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"];

export function validateExt(ext: string, allowed: string[]): boolean {
  return allowed.includes(ext.toLowerCase());
}

export function bytesToMB(bytes: number): number {
  return bytes / (1024 * 1024);
}
