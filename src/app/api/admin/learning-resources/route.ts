import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureLearningResourcesSchema } from "@/lib/ensure-learning-resources";
import { requireAdmin, handleAuthError, errorResponse } from "@/lib/auth";

/**
 * GET /api/admin/learning-resources
 * Returns the complete Learning Resources hierarchy:
 * - level1 sectors with nested level2 categories & counts
 * - flat level2 list with parent level1Name
 * - institutes (universities / education institutes) with level1/level2 labels
 * - summary totals
 */
export async function GET() {
  try {
    await requireAdmin();
    await ensureLearningResourcesSchema(db);

    const [level1Rows, level2Rows, universities] = await Promise.all([
      db.resourceLevel1.findMany({
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      }),
      db.resourceLevel2.findMany({
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      }),
      db.university.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { email: true } },
          level1: { select: { id: true, name: true } },
          level2: { select: { id: true, name: true } },
          _count: { select: { courses: true } },
        },
      }),
    ]);

    const level1Map = new Map(level1Rows.map((l1) => [l1.id, l1]));
    const instByL1 = new Map<string, number>();
    const instByL2 = new Map<string, number>();
    for (const u of universities) {
      if (u.level1Id) instByL1.set(u.level1Id, (instByL1.get(u.level1Id) || 0) + 1);
      if (u.level2Id) instByL2.set(u.level2Id, (instByL2.get(u.level2Id) || 0) + 1);
    }

    const level2Formatted = level2Rows.map((l2) => ({
      id: l2.id,
      level1Id: l2.level1Id,
      level1Name: level1Map.get(l2.level1Id)?.name || "Unknown Sector",
      name: l2.name,
      description: l2.description,
      displayOrder: l2.displayOrder,
      createdAt: l2.createdAt,
      instituteCount: instByL2.get(l2.id) || 0,
    }));

    const level1Formatted = level1Rows.map((l1) => {
      const children = level2Formatted.filter((l2) => l2.level1Id === l1.id);
      return {
        id: l1.id,
        name: l1.name,
        description: l1.description,
        displayOrder: l1.displayOrder,
        createdAt: l1.createdAt,
        level2Count: children.length,
        instituteCount: instByL1.get(l1.id) || 0,
        level2: children,
      };
    });

    const institutes = universities.map((u) => ({
      id: u.id,
      name: u.name,
      logo: u.logo,
      description: u.description,
      email: u.user.email,
      level1Id: u.level1Id || null,
      level1Name: u.level1?.name || null,
      level2Id: u.level2Id || null,
      level2Name: u.level2?.name || null,
      courseCount: u._count.courses,
      createdAt: u.createdAt,
    }));

    const totalCourses = institutes.reduce((sum, u) => sum + u.courseCount, 0);
    const unassignedInstitutes = institutes.filter(
      (u) => !u.level1Id || !u.level2Id
    ).length;

    return NextResponse.json({
      level1: level1Formatted,
      level2: level2Formatted,
      institutes,
      summary: {
        totalLevel1: level1Formatted.length,
        totalLevel2: level2Formatted.length,
        totalInstitutes: institutes.length,
        totalCourses,
        unassignedInstitutes,
      },
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/learning-resources GET]", e);
    return errorResponse("Failed to load learning resources", 500);
  }
}

/**
 * POST /api/admin/learning-resources
 * Create a Level 1 sector or a Level 2 category under a chosen Level 1.
 * Body: { type: "level1" | "level2", name: string, description?: string, level1Id?: string, displayOrder?: number }
 */
export async function POST(req: Request) {
  try {
    await requireAdmin();
    await ensureLearningResourcesSchema(db);
    const body = await req.json();

    const type = body.type === "level2" ? "level2" : body.type === "level1" ? "level1" : null;
    if (!type) {
      return errorResponse("Type must be 'level1' or 'level2'", 400);
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const description =
      typeof body.description === "string" && body.description.trim()
        ? body.description.trim()
        : null;
    const displayOrder =
      typeof body.displayOrder === "number" && Number.isFinite(body.displayOrder)
        ? Math.max(0, Math.floor(body.displayOrder))
        : 0;

    if (!name || name.length < 2) {
      return errorResponse("Name must be at least 2 characters", 400);
    }
    if (name.length > 120) {
      return errorResponse("Name must be 120 characters or fewer", 400);
    }

    if (type === "level1") {
      const existing = await db.resourceLevel1.findMany();
      const duplicate = existing.some(
        (item) => item.name.trim().toLowerCase() === name.toLowerCase()
      );
      if (duplicate) {
        return errorResponse(`Level 1 "${name}" already exists`, 409);
      }

      const created = await db.resourceLevel1.create({
        data: {
          name,
          description,
          displayOrder: displayOrder || existing.length,
        },
      });
      return NextResponse.json({ level1: created }, { status: 201 });
    }

    // type === "level2"
    const level1Id = typeof body.level1Id === "string" ? body.level1Id.trim() : "";
    if (!level1Id) {
      return errorResponse("Please choose a parent Level 1 sector", 400);
    }

    const parent = await db.resourceLevel1.findUnique({ where: { id: level1Id } });
    if (!parent) {
      return errorResponse("Selected Level 1 sector was not found", 404);
    }

    const siblings = await db.resourceLevel2.findMany({ where: { level1Id } });
    const duplicate = siblings.some(
      (item) => item.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      return errorResponse(
        `Level 2 "${name}" already exists under ${parent.name}`,
        409
      );
    }

    const created = await db.resourceLevel2.create({
      data: {
        level1Id,
        name,
        description,
        displayOrder: displayOrder || siblings.length,
      },
    });
    return NextResponse.json({ level2: created }, { status: 201 });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/learning-resources POST]", e);
    return errorResponse("Failed to create learning resource level", 500);
  }
}
