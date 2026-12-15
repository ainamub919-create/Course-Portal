import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";
import { SESSION_COOKIE, verifySession, type SessionPayload } from "./server";

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "STUDENT" | "UNIVERSITY" | "INSTRUCTOR";
  phone: string | null;
  bio: string | null;
  profilePhoto: string | null;
  universityId: string | null;
  universityName: string | null;
  universityLogo: string | null;
  assignedCourseIds?: string[];
}

function parseAssignedCourseIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  let token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) {
    const reqHeaders = await headers();
    const authHeader = reqHeaders.get("authorization");
    if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
      token = authHeader.slice(7).trim();
    }
  }
  if (!token) return null;
  return verifySession(token);
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  if (!session) return null;
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      phone: true,
      bio: true,
      profilePhoto: true,
      university: { select: { id: true, name: true, logo: true } },
      instructor: {
        select: {
          isActive: true,
          assignedCourseIds: true,
          university: { select: { id: true, name: true, logo: true } },
        },
      },
    },
  });
  if (!user) return null;
  if (user.role === "INSTRUCTOR" && user.instructor && !user.instructor.isActive) {
    return null;
  }
  const uni = user.university ?? user.instructor?.university ?? null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as "ADMIN" | "STUDENT" | "UNIVERSITY" | "INSTRUCTOR",
    phone: user.phone,
    bio: user.bio,
    profilePhoto: user.profilePhoto,
    universityId: uni?.id ?? null,
    universityName: uni?.name ?? null,
    universityLogo: uni?.logo ?? null,
    assignedCourseIds:
      user.role === "INSTRUCTOR"
        ? parseAssignedCourseIds(user.instructor?.assignedCourseIds)
        : undefined,
  };
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    throw new Error("ADMIN_ONLY");
  }
  return user;
}

export async function requireStudent(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || user.role !== "STUDENT") {
    throw new Error("STUDENT_ONLY");
  }
  return user;
}

export async function requireUniversity(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (
    !user ||
    (user.role !== "UNIVERSITY" && user.role !== "INSTRUCTOR") ||
    !user.universityId
  ) {
    throw new Error("UNIVERSITY_ONLY");
  }
  return user;
}

export async function requireInstructor(): Promise<CurrentUser> {
  const user = await requireUniversity();
  if (user.role !== "INSTRUCTOR") {
    throw new Error("INSTRUCTOR_ONLY");
  }
  return user;
}

export async function requireUniversityOwner(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || user.role !== "UNIVERSITY" || !user.universityId) {
    throw new Error("UNIVERSITY_ONLY");
  }
  return user;
}

export async function requireUniversityCourseAccess(
  courseId: string
): Promise<CurrentUser> {
  const user = await requireUniversity();
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { universityId: true },
  });
  if (!course || course.universityId !== user.universityId) {
    throw new Error("COURSE_NOT_FOUND");
  }
  if (!canInstructorAccessCourse(user, courseId)) {
    throw new Error("COURSE_ACCESS_DENIED");
  }
  return user;
}

export async function requireAssignedInstructorCourseAccess(
  courseId: string
): Promise<CurrentUser> {
  const user = await requireInstructor();
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { universityId: true },
  });
  if (!course || course.universityId !== user.universityId) {
    throw new Error("COURSE_NOT_FOUND");
  }
  if (!canInstructorAccessCourse(user, courseId)) {
    throw new Error("COURSE_ACCESS_DENIED");
  }
  return user;
}

export function canInstructorAccessCourse(
  user: CurrentUser,
  courseId: string
): boolean {
  if (user.role !== "INSTRUCTOR") return true;
  if (!user.assignedCourseIds || user.assignedCourseIds.length === 0) {
    return false;
  }
  return user.assignedCourseIds.includes(courseId);
}

/** Allow either ADMIN, UNIVERSITY, or INSTRUCTOR role (for shared endpoints). */
export async function requireAdminOrUniversity(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (
    !user ||
    (user.role !== "ADMIN" && user.role !== "UNIVERSITY" && user.role !== "INSTRUCTOR")
  ) {
    throw new Error("ADMIN_OR_UNIVERSITY_ONLY");
  }
  return user;
}

export interface ApiError {
  error: string;
  code?: string;
}

export function errorResponse(message: string, status = 400, code?: string) {
  return Response.json({ error: message, code }, { status });
}

export async function handleAuthError(e: unknown) {
  if (e instanceof Error) {
    if (e.message === "ADMIN_ONLY") return errorResponse("Admin access required", 403, "ADMIN_ONLY");
    if (e.message === "STUDENT_ONLY") return errorResponse("Student access required", 403, "STUDENT_ONLY");
    if (e.message === "UNIVERSITY_ONLY") return errorResponse("Institute access required", 403, "UNIVERSITY_ONLY");
    if (e.message === "INSTRUCTOR_ONLY") return errorResponse("Instructor access required", 403, "INSTRUCTOR_ONLY");
    if (e.message === "ADMIN_OR_UNIVERSITY_ONLY") return errorResponse("Admin or institute access required", 403, "ADMIN_OR_UNIVERSITY_ONLY");
    if (e.message === "COURSE_NOT_FOUND") return errorResponse("Course not found", 404, "COURSE_NOT_FOUND");
    if (e.message === "COURSE_ACCESS_DENIED") return errorResponse("You are not assigned to this course", 403, "COURSE_ACCESS_DENIED");
  }
  return null;
}
