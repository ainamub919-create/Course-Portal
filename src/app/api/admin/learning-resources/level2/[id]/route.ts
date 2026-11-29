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

    const existing = await db.resourceLevel2.findUnique({ where: { id } });
    if (!existing) return errorResponse("Level 2 category not found", 404);

    const body = await req.json();
    const name =
      typeof body.name === "string" ? body.name.trim() : existing.name;
    const description =
      body.description !== undefined
        ? typeof body.description === "string" && body.description.trim()
          ? body.description.trim()
          : null
        : existing.description;
    const targetLevel1Id =
      typeof body.level1Id === "string" && body.level1Id.trim()
        ? body.level1Id.trim()
        : existing.level1Id;

    if (!name || name.length < 2) {
      return errorResponse("Name must be at least 2 characters", 400);
    }
    if (name.length > 120) {
      return errorResponse("Name must be 120 characters or fewer", 400);
    }

    const parent = await db.resourceLevel1.findUnique({
      where: { id: targetLevel1Id },
    });
    if (!parent) {
      return errorResponse("Selected Level 1 sector was not found", 404);
    }

    const siblings = await db.resourceLevel2.findMany({
      where: { level1Id: targetLevel1Id },
    });
    const duplicate = siblings.some(
      (item) =>
        item.id !== id && item.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      return errorResponse(
        `Level 2 "${name}" already exists under ${parent.name}`,
        409
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const row = await tx.resourceLevel2.update({
        where: { id },
        data: {
          name,
          description,
          level1Id: targetLevel1Id,
        },
      });

      if (targetLevel1Id !== existing.level1Id) {
        await tx.university.updateMany({
          where: { level2Id: id },
          data: { level1Id: targetLevel1Id },
        });
      }

      return row;
    });

    return NextResponse.json({ level2: updated });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/learning-resources/level2 PUT]", e);
    return errorResponse("Failed to update Level 2 category", 500);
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

    const existing = await db.resourceLevel2.findUnique({ where: { id } });
    if (!existing) return errorResponse("Level 2 category not found", 404);

    const attachedInstitutes = await db.university.count({
      where: { level2Id: id },
    });
    if (attachedInstitutes > 0) {
      return errorResponse(
        `Cannot delete "${existing.name}" because ${attachedInstitutes} institute(s) are assigned to it. Reassign or remove those institutes first.`,
        409
      );
    }

    await db.resourceLevel2.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/learning-resources/level2 DELETE]", e);
    return errorResponse("Failed to delete Level 2 category", 500);
  }
}
