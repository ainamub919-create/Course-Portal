import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, handleAuthError, errorResponse } from "@/lib/auth";
import { hashPassword } from "@/lib/auth/server";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();

    const students = await db.user.findMany({
      where: {
        role: "STUDENT",
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { email: { contains: q } },
                { phone: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        createdAt: true,
        coursePurchases: {
          select: {
            id: true,
            courseId: true,
            pricePaid: true,
            currency: true,
            purchasedAt: true,
          },
        },
        _count: {
          select: {
            certificates: true,
          },
        },
      },
    });

    return NextResponse.json({
      students: students.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        phone: s.phone,
        createdAt: s.createdAt,
        purchasedCoursesCount: s.coursePurchases.length,
        totalSpent:
          Math.round(
            s.coursePurchases.reduce((sum, p) => sum + (p.pricePaid || 0), 0) * 100
          ) / 100,
        certificatesCount: s._count?.certificates ?? 0,
      })),
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/students GET]", e);
    return errorResponse("Failed to load students", 500);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const body = await req.json();
    const { name, email, password } = body as {
      name?: string;
      email?: string;
      password?: string;
    };
    if (!name || !email || !password) {
      return errorResponse("name, email and password are required", 400);
    }
    if (password.length < 6) {
      return errorResponse("Password must be at least 6 characters", 400);
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await db.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) return errorResponse("Email already registered", 409);

    const student = await db.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash: hashPassword(password),
        role: "STUDENT",
      },
    });

    return NextResponse.json({
      student: {
        id: student.id,
        name: student.name,
        email: student.email,
        phone: student.phone,
        createdAt: student.createdAt,
        purchasedCoursesCount: 0,
        totalSpent: 0,
        certificatesCount: 0,
      },
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/students POST]", e);
    return errorResponse("Failed to create student", 500);
  }
}
