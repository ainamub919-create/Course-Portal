import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, signSession, SESSION_COOKIE } from "@/lib/auth/server";
import { SESSION_COOKIE_OPTIONS } from "@/lib/auth/cookie-options";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z.string().trim().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }
    const { name, email, password } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await db.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: "insensitive" } },
    });
    if (existing) {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    const passwordHash = hashPassword(password);
    const student = await db.user.create({
      data: {
        email: normalizedEmail,
        name,
        passwordHash,
        role: "STUDENT",
      },
    });

    const token = signSession({
      userId: student.id,
      role: "STUDENT",
      email: student.email,
      name: student.name,
    });

    const res = NextResponse.json({
      token,
      user: {
        id: student.id,
        email: student.email,
        name: student.name,
        role: "STUDENT",
        phone: null,
        bio: null,
        profilePhoto: null,
        universityId: null,
        universityName: null,
        universityLogo: null,
      },
    });
    res.cookies.set(SESSION_COOKIE, token, SESSION_COOKIE_OPTIONS);
    return res;
  } catch (e) {
    console.error("[register]", e);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
