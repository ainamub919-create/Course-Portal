import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureLearningResourcesSchema } from "@/lib/ensure-learning-resources";

export async function GET() {
  try {
    await ensureLearningResourcesSchema(db);
    const [universities, level1Rows, level2Rows] = await Promise.all([
      db.university.findMany({
        orderBy: { name: "asc" },
        include: {
          level1: { select: { id: true, name: true } },
          level2: { select: { id: true, name: true } },
          courses: { where: { isPublished: true }, select: { id: true } },
        },
      }),
      db.resourceLevel1.findMany({
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      }),
      db.resourceLevel2.findMany({
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      }),
    ]);

    return NextResponse.json({
      universities: universities.map((u) => ({
        id: u.id,
        name: u.name,
        logo: u.logo,
        description: u.description,
        level1Id: u.level1Id || null,
        level1Name: u.level1?.name || null,
        level2Id: u.level2Id || null,
        level2Name: u.level2?.name || null,
        courseCount: u.courses.length,
      })),
      learningResources: level1Rows.map((l1) => ({
        id: l1.id,
        name: l1.name,
        level2: level2Rows
          .filter((l2) => l2.level1Id === l1.id)
          .map((l2) => ({ id: l2.id, name: l2.name, level1Id: l2.level1Id })),
      })),
    });
  } catch (e) {
    console.error("[public/universities GET]", e);
    return NextResponse.json(
      { error: "Failed to load institutes" },
      { status: 500 }
    );
  }
}
