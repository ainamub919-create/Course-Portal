import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureLearningResourcesSchema } from "@/lib/ensure-learning-resources";
import { requireAdmin, handleAuthError, errorResponse } from "@/lib/auth";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    await ensureLearningResourcesSchema(db);
    const { id } = await params;

    const existing = await db.resourceLevel1.findUnique({ where: { id } });
    if (!existing) return errorResponse("Level 1 sector not found", 404);

    const body = await req.json();
    const name =
      typeof body.name === "string" ? body.name.trim() : existing.name;
    const description =
      body.description !== undefined
        ? typeof body.description === "string" && body.description.trim()
          ? body.description.trim()
          : null
        : existing.description;

    if (!name || name.length < 2) {
      return errorResponse("Name must be at least 2 characters", 400);
    }
    if (name.length > 120) {
      return errorResponse("Name must be 120 characters or fewer", 400);
    }

    const allL1 = await db.resourceLevel1.findMany();
    const duplicate = allL1.some(
      (item) =>
        item.id !== id && item.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      return errorResponse(`Level 1 "${name}" already exists`, 409);
    }

    const updated = await db.resourceLevel1.update({
      where: { id },
      data: { name, description },
    });

    return NextResponse.json({ level1: updated });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/learning-resources/level1 PUT]", e);
    return errorResponse("Failed to update Level 1 sector", 500);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    await ensureLearningResourcesSchema(db);
    const { id } = await params;

    const existing = await db.resourceLevel1.findUnique({ where: { id } });
    if (!existing) return errorResponse("Level 1 sector not found", 404);

    const attachedInstitutes = await db.university.count({
      where: {
        OR: [{ level1Id: id }, { level2: { level1Id: id } }],
      },
    });
    if (attachedInstitutes > 0) {
      return errorResponse(
        `Cannot delete "${existing.name}" because ${attachedInstitutes} institute(s) are assigned to it. Reassign or remove those institutes first.`,
        409
      );
    }

    await db.resourceLevel1.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/learning-resources/level1 DELETE]", e);
    return errorResponse("Failed to delete Level 1 sector", 500);
  }
}
