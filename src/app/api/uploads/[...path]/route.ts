import { NextRequest } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const UPLOADS_ROOT = path.resolve(process.cwd(), "public", "uploads");

const MIME_MAP: Record<string, string> = {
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
  ".xls": "application/vnd.ms-excel",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".zip": "application/zip",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mkv": "video/x-matroska",
};

const INLINE_SAFE_EXT = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".svg",
  ".ico",
  ".pdf",
  ".txt",
  ".mp4",
  ".webm",
  ".mov",
]);

const VIDEO_EXT = new Set([".mp4", ".webm", ".mov", ".mkv"]);

function resolveSafeUploadPath(segments: string[]): string | null {
  if (!segments || segments.length === 0) return null;
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || seg.includes("\0")) {
      return null;
    }
  }
  const resolved = path.resolve(UPLOADS_ROOT, ...segments);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) {
    return null;
  }
  return resolved;
}

function buildDownloadFilename(
  requestedName: string | null,
  actualFilename: string,
  ext: string
): string {
  if (!requestedName || !requestedName.trim()) {
    return actualFilename;
  }
  const stripped = requestedName
    .trim()
    .replace(/[\r\n"/\\:*?<>|]+/g, "_")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120);
  if (!stripped) return actualFilename;
  if (ext && stripped.toLowerCase().endsWith(ext.toLowerCase())) {
    return stripped;
  }
  const baseWithoutExt = stripped.replace(/\.[a-z0-9]{1,8}$/i, "");
  return `${baseWithoutExt || "file"}${ext}`;
}

function encodeContentDisposition(
  dispositionType: "inline" | "attachment",
  filename: string
): string {
  const asciiFallback = filename.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "'");
  const utf8Encoded = encodeURIComponent(filename);
  return `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${utf8Encoded}`;
}

async function serveUpload(
  req: NextRequest,
  paramsPromise: Promise<{ path: string[] }>,
  method: "GET" | "HEAD"
) {
  try {
    const { path: segments } = await paramsPromise;
    const filePath = resolveSafeUploadPath(segments);
    if (!filePath) {
      return new Response("Not found", { status: 404 });
    }

    const pathKey = segments.join("/");
    let diskExists = false;
    let totalSize = 0;
    let dbBuffer: Buffer | null = null;
    let dbMime: string | null = null;

    try {
      const stat = await fs.stat(filePath);
      if (stat.isFile()) {
        diskExists = true;
        totalSize = stat.size;
      }
    } catch {
      diskExists = false;
    }

    if (!diskExists) {
      const stored = await db.storedFile.findUnique({
        where: { pathKey },
        select: { data: true, mimeType: true, size: true },
      });
      if (!stored) {
        return new Response("Not found", { status: 404 });
      }
      dbBuffer = Buffer.from(stored.data);
      dbMime = stored.mimeType;
      totalSize = dbBuffer.length;

      // Warm local disk cache asynchronously so subsequent range requests stream from disk
      fs.mkdir(path.dirname(filePath), { recursive: true })
        .then(() => fs.writeFile(filePath, dbBuffer!))
        .catch(() => {});
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] || dbMime || "application/octet-stream";
    const url = new URL(req.url);
    const forceDownload = url.searchParams.get("download") === "1";
    const requestedName = url.searchParams.get("filename");
    const actualName = path.basename(filePath);
    const downloadName = buildDownloadFilename(requestedName, actualName, ext);

    const dispositionType: "inline" | "attachment" =
      forceDownload || !INLINE_SAFE_EXT.has(ext) ? "attachment" : "inline";

    const baseHeaders: Record<string, string> = {
      "Content-Type": contentType,
      "Content-Disposition": encodeContentDisposition(dispositionType, downloadName),
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": forceDownload
        ? "no-store"
        : "public, max-age=31536000, immutable",
    };

    const rangeHeader = req.headers.get("range");

    if (rangeHeader && (VIDEO_EXT.has(ext) || totalSize > 0)) {
      const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
      if (match) {
        const start = match[1] ? parseInt(match[1], 10) : 0;
        const end = match[2]
          ? Math.min(parseInt(match[2], 10), totalSize - 1)
          : totalSize - 1;

        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          start < 0 ||
          start >= totalSize ||
          end < start
        ) {
          return new Response(null, {
            status: 416,
            headers: {
              "Content-Range": `bytes */${totalSize}`,
            },
          });
        }

        const chunkSize = end - start + 1;
        const headers = {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${totalSize}`,
          "Content-Length": String(chunkSize),
        };

        if (method === "HEAD") {
          return new Response(null, { status: 206, headers });
        }

        if (dbBuffer) {
          const slice = dbBuffer.subarray(start, end + 1);
          return new Response(new Uint8Array(slice), { status: 206, headers });
        }

        const fh = await fs.open(filePath, "r");
        try {
          const buf = Buffer.alloc(chunkSize);
          await fh.read(buf, 0, chunkSize, start);
          return new Response(new Uint8Array(buf), { status: 206, headers });
        } finally {
          await fh.close();
        }
      }
    }

    const headers = {
      ...baseHeaders,
      "Content-Length": String(totalSize),
    };

    if (method === "HEAD") {
      return new Response(null, { status: 200, headers });
    }

    const fileBuffer = dbBuffer ?? (await fs.readFile(filePath));
    return new Response(new Uint8Array(fileBuffer), { status: 200, headers });
  } catch (err) {
    console.error("[api/uploads GET]", err);
    return new Response("Failed to read file", { status: 500 });
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return serveUpload(req, context.params, "GET");
}

export async function HEAD(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return serveUpload(req, context.params, "HEAD");
}
