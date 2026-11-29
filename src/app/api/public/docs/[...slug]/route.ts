import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";

const ALLOWED_DOCS: Record<string, { relPath: string; downloadName: string }> = {
  "PRD.md": { relPath: "PRD.md", downloadName: "PRD.md" },
  "ui/ux.md": { relPath: "ui/ux.md", downloadName: "ux.md" },
  "techstack.md": { relPath: "techstack.md", downloadName: "techstack.md" },
  "schema.md": { relPath: "schema.md", downloadName: "schema.md" },
  "appflow.md": { relPath: "appflow.md", downloadName: "appflow.md" },
  "agents.md": { relPath: "agents.md", downloadName: "agents.md" },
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
    path.join(process.cwd(), "public", "docs", entry.relPath),
  ];

  for (const filePath of candidates) {
    try {
      const content = await fs.readFile(filePath, "utf-8");
      return new NextResponse(content, {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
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
