import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";

const ALLOWED_DOCS: Record<
  string,
  { relPath: string; downloadName: string; contentType: string; isBinary?: boolean }
> = {
  "PRD.md": { relPath: "PRD.md", downloadName: "PRD.md", contentType: "text/markdown; charset=utf-8" },
  "ui/ux.md": { relPath: "ui/ux.md", downloadName: "ux.md", contentType: "text/markdown; charset=utf-8" },
  "techstack.md": { relPath: "techstack.md", downloadName: "techstack.md", contentType: "text/markdown; charset=utf-8" },
  "schema.md": { relPath: "schema.md", downloadName: "schema.md", contentType: "text/markdown; charset=utf-8" },
  "appflow.md": { relPath: "appflow.md", downloadName: "appflow.md", contentType: "text/markdown; charset=utf-8" },
  "agents.md": { relPath: "agents.md", downloadName: "agents.md", contentType: "text/markdown; charset=utf-8" },
  "CourseLearn_App_Documentation.pdf": {
    relPath: "CourseLearn_App_Documentation.pdf",
    downloadName: "CourseLearn_App_Documentation.pdf",
    contentType: "application/pdf",
    isBinary: true,
  },
  "Nataalam_Complete_Platform_Architecture_And_Flow.pdf": {
    relPath: "Nataalam_Complete_Platform_Architecture_And_Flow.pdf",
    downloadName: "Nataalam_Complete_Platform_Architecture_And_Flow.pdf",
    contentType: "application/pdf",
    isBinary: true,
  },
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  const key = Array.isArray(slug) ? slug.join("/") : "";
  const entry = ALLOWED_DOCS[key];

  if (!entry) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const candidates = [
    path.join(process.cwd(), entry.relPath),
    path.join(process.cwd(), "public", entry.relPath),
    path.join(process.cwd(), "public", "docs", entry.relPath),
  ];

  for (const filePath of candidates) {
    try {
      const body = entry.isBinary
        ? new Uint8Array(await fs.readFile(filePath))
        : await fs.readFile(filePath, "utf-8");
      return new NextResponse(body, {
        status: 200,
        headers: {
          "Content-Type": entry.contentType,
          "Content-Disposition": `attachment; filename="${entry.downloadName}"`,
          "Cache-Control": "no-store",
        },
      });
    } catch {
      // try next candidate path
    }
  }

  return NextResponse.json({ error: "Document not available" }, { status: 404 });
}
