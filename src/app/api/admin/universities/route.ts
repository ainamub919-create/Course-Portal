import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureLearningResourcesSchema } from "@/lib/ensure-learning-resources";
import { requireAdmin, handleAuthError, errorResponse } from "@/lib/auth";
import { hashPassword } from "@/lib/auth/server";
import {
  saveUploadedFile,
  ALLOWED_IMAGE_EXT,
  validateExt,
} from "@/lib/storage";

/**
 * GET /api/admin/universities
 * List all universities/institutes with course counts, linked user email,
 * and Learning Resources hierarchy (level1 / level2).
 */
export async function GET(req: Request) {
  try {
    await requireAdmin();
    await ensureLearningResourcesSchema(db);
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const level1Id = (url.searchParams.get("level1Id") || "").trim();
    const level2Id = (url.searchParams.get("level2Id") || "").trim();

    const andConditions: Record<string, unknown>[] = [];
    if (q) {
      andConditions.push({
        OR: [
          { name: { contains: q } },
          { user: { email: { contains: q } } },
        ],
      });
    }
    if (level1Id) andConditions.push({ level1Id });
    if (level2Id) andConditions.push({ level2Id });

    const universities = await db.university.findMany({
      where: andConditions.length > 0 ? { AND: andConditions } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { email: true } },
        level1: { select: { id: true, name: true } },
        level2: { select: { id: true, name: true } },
        _count: { select: { courses: true } },
      },
    });

    return NextResponse.json({
      universities: universities.map((u) => ({
        id: u.id,
        name: u.name,
        logo: u.logo,
        description: u.description,
        email: u.user.email,
        level1Id: u.level1Id || null,
        level1Name: u.level1?.name || null,
        level2Id: u.level2Id || null,
        level2Name: u.level2?.name || null,
        createdAt: u.createdAt,
        courseCount: u._count.courses,
      })),
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/universities GET]", e);
    return errorResponse("Failed to load universities", 500);
  }
}

/**
 * POST /api/admin/universities
 * Create a University / Education Institute + its login User account (role=UNIVERSITY).
 * Accepts FormData: name, email, password, level1Id, level2Id, description?, logo? (File)
 */
export async function POST(req: Request) {
  try {
    await requireAdmin();
    await ensureLearningResourcesSchema(db);

    let name: string | null = null;
    let email: string | null = null;
    let password: string | null = null;
    let description: string | null = null;
    let level1Id: string | null = null;
    let level2Id: string | null = null;
    let logoFile: File | null = null;

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      name = (formData.get("name") as string | null)?.trim() || null;
      email = (formData.get("email") as string | null)?.trim() || null;
      password = (formData.get("password") as string | null) || null;
      description =
        (formData.get("description") as string | null)?.trim() || null;
      level1Id = (formData.get("level1Id") as string | null)?.trim() || null;
      level2Id = (formData.get("level2Id") as string | null)?.trim() || null;
      const file = formData.get("logo");
      if (file && file instanceof File) logoFile = file;
    } else {
      const body = await req.json();
      name = (body.name as string | undefined)?.trim() || null;
      email = (body.email as string | undefined)?.trim() || null;
      password = (body.password as string | undefined) || null;
      description = (body.description as string | undefined)?.trim() || null;
      level1Id = (body.level1Id as string | undefined)?.trim() || null;
      level2Id = (body.level2Id as string | undefined)?.trim() || null;
    }

    if (!level1Id) {
      return errorResponse("Please select Level 1 under Learning Resources", 400);
    }
    if (!level2Id) {
      return errorResponse("Please select Level 2 under Learning Resources", 400);
    }
    if (!name) return errorResponse("Institute name is required", 400);
    if (!email) return errorResponse("Email is required", 400);
    if (!password) return errorResponse("Password is required", 400);
    if (password.length < 6) {
      return errorResponse("Password must be at least 6 characters", 400);
    }

    const [level1Row, level2Row] = await Promise.all([
      db.resourceLevel1.findUnique({ where: { id: level1Id } }),
      db.resourceLevel2.findUnique({ where: { id: level2Id } }),
    ]);

    if (!level1Row) {
      return errorResponse("Selected Level 1 sector does not exist", 400);
    }
    if (!level2Row || level2Row.level1Id !== level1Row.id) {
      return errorResponse(
        "Selected Level 2 category does not belong to the chosen Level 1 sector",
        400
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await db.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) return errorResponse("Email already registered", 409);

    // Save logo (optional)
    let logoUrl: string | null = null;
    if (logoFile) {
      const ext = "." + (logoFile.name.split(".").pop() || "").toLowerCase();
      if (!validateExt(ext, ALLOWED_IMAGE_EXT)) {
        return errorResponse(
          `Invalid image extension. Allowed: ${ALLOWED_IMAGE_EXT.join(", ")}`,
          400,
        );
      }
      const saved = await saveUploadedFile(logoFile, "university-logos");
      logoUrl = saved.url;
    }

    // Create the login User + the University record atomically
    const created = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: name!.trim(),
          email: normalizedEmail,
          passwordHash: hashPassword(password!),
          role: "UNIVERSITY",
        },
      });

      const university = await tx.university.create({
        data: {
          name: name!.trim(),
          logo: logoUrl,
          description: description || null,
          userId: user.id,
          level1Id: level1Row.id,
          level2Id: level2Row.id,
        },
      });

      return { user, university };
    });

    return NextResponse.json(
      {
        university: {
          id: created.university.id,
          name: created.university.name,
          logo: created.university.logo,
          description: created.university.description,
          email: created.user.email,
          level1Id: level1Row.id,
          level1Name: level1Row.name,
          level2Id: level2Row.id,
          level2Name: level2Row.name,
          createdAt: created.university.createdAt,
        },
      },
      { status: 201 },
    );
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/universities POST]", e);
    return errorResponse("Failed to create university", 500);
  }
}
