import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureLearningResourcesSchema } from "@/lib/ensure-learning-resources";
import { hashPassword } from "@/lib/auth/server";

/**
 * First-run platform initialization.
 *
 * Only seeds starter accounts (admin, Tech University, Demo Student)
 * when the database is completely empty (0 users). Once initialized, deleted
 * universities or students are NEVER recreated on page refresh.
 *
 * As a safety net against lockout, if all ADMIN users are somehow missing,
 * a bootstrap admin account is created without touching other records.
 */
export async function GET() {
  try {
    await ensureLearningResourcesSchema(db);
    const totalUsers = await db.user.count();

    if (totalUsers > 0) {
      const adminCount = await db.user.count({ where: { role: "ADMIN" } });
      if (adminCount === 0) {
        await db.user.create({
          data: {
            email: "admin@courselearn.dev",
            name: "Platform Administrator",
            role: "ADMIN",
            passwordHash: hashPassword("admin123"),
          },
        });
        return NextResponse.json({ seeded: true, created: ["admin"] });
      }
      return NextResponse.json({ seeded: false });
    }

    const created: string[] = [];

    // ─── 1. Admin account ───
    await db.user.create({
      data: {
        email: "admin@courselearn.dev",
        name: "Platform Administrator",
        role: "ADMIN",
        passwordHash: hashPassword("admin123"),
      },
    });
    created.push("admin");

    // ─── 2. Institute account (Tech University) ───
    let defaultL2 = await db.resourceLevel2.findFirst({
      where: { name: { in: ["Institutes", "Universities"] } },
      orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    });
    if (!defaultL2) {
      defaultL2 = await db.resourceLevel2.findFirst({
        orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      });
    }
    if (!defaultL2) {
      const l1 = await db.resourceLevel1.create({
        data: {
          name: "Private Sectors",
          description:
            "Privately funded colleges, academies, and specialized education institutes.",
          displayOrder: 0,
        },
      });
      defaultL2 = await db.resourceLevel2.create({
        data: {
          level1Id: l1.id,
          name: "Institutes",
          description:
            "Accredited private institutes offering degree and certification programs.",
          displayOrder: 0,
        },
      });
    }

    const uniUser = await db.user.create({
      data: {
        email: "tech@courselearn.dev",
        name: "Tech University",
        role: "UNIVERSITY",
        passwordHash: hashPassword("tech123"),
      },
    });
    await db.university.create({
      data: {
        name: "Tech University",
        description:
          "A leading technology university offering professional courses in programming, design, and digital skills.",
        userId: uniUser.id,
        level1Id: defaultL2.level1Id,
        level2Id: defaultL2.id,
      },
    });
    created.push("university", "university-profile");

    // ─── 3. Demo Student account ───
    await db.user.create({
      data: {
        email: "demo@courselearn.dev",
        name: "Demo Student",
        role: "STUDENT",
        passwordHash: hashPassword("password123"),
      },
    });
    created.push("student");

    return NextResponse.json({
      seeded: true,
      created,
      credentials: {
        admin: { email: "admin@courselearn.dev", password: "admin123" },
        university: { email: "tech@courselearn.dev", password: "tech123" },
        student: { email: "demo@courselearn.dev", password: "password123" },
      },
    });
  } catch (e) {
    console.error("[init]", e);
    return NextResponse.json(
      { error: "Init failed", detail: String(e) },
      { status: 500 }
    );
  }
}
