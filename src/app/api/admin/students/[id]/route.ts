import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, handleAuthError, errorResponse } from "@/lib/auth";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const user = await db.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        bio: true,
        profilePhoto: true,
        role: true,
        createdAt: true,
        coursePurchases: {
          orderBy: { purchasedAt: "desc" },
          include: {
            course: { select: { id: true, title: true } },
          },
        },
      },
    });
    if (!user || user.role !== "STUDENT") {
      return errorResponse("Student not found", 404);
    }

    const purchasedMap = new Map(
      user.coursePurchases.map((p) => [p.courseId, p])
    );

    const [allCourses, submissions, certificates] = await Promise.all([
      db.course.findMany({
        where: { isPublished: true },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          thumbnail: true,
          category: true,
          accessType: true,
          price: true,
          currency: true,
        },
      }),
      db.assignmentSubmission.findMany({
        where: { studentId: id },
        orderBy: { submittedAt: "desc" },
        include: {
          assignment: {
            select: { id: true, title: true, course: { select: { id: true, title: true } } },
          },
        },
        take: 20,
      }),
      db.certificate.findMany({
        where: { studentId: id },
        orderBy: { issuedAt: "desc" },
        include: { course: { select: { id: true, title: true } } },
      }),
    ]);

    const enrolledCourses = allCourses.map((c) => {
      const isPurchased = purchasedMap.has(c.id);
      const accessible = c.accessType === "FREE" || isPurchased;
      return {
        id: c.id,
        title: c.title,
        thumbnail: c.thumbnail,
        category: c.category,
        accessType: c.accessType,
        price: c.accessType === "FREE" ? 0 : c.price ?? 0,
        currency: c.currency || "OMR",
        isPurchased,
        accessible,
      };
    });

    const accessibleCourses = enrolledCourses.filter((c) => c.accessible);

    return NextResponse.json({
      student: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        bio: user.bio,
        profilePhoto: user.profilePhoto,
        createdAt: user.createdAt,
      },
      purchases: user.coursePurchases.map((p) => ({
        id: p.id,
        courseId: p.courseId,
        courseTitle: p.course?.title ?? "Course",
        pricePaid: p.pricePaid,
        currency: p.currency,
        purchasedAt: p.purchasedAt,
      })),
      availableCourses: enrolledCourses,
      accessibleCourses,
      submissions: submissions.map((s) => ({
        id: s.id,
        assignmentTitle: s.assignment.title,
        courseTitle: s.assignment.course.title,
        courseId: s.assignment.course.id,
        submittedAt: s.submittedAt,
        status: s.status,
        fileUrl: s.fileUrl,
        reviewNotes: s.reviewNotes,
      })),
      certificates: certificates.map((c) => ({
        id: c.id,
        courseTitle: c.course.title,
        certificateNumber: c.certificateNumber,
        issuedAt: c.issuedAt,
        templateTitle: c.templateTitle,
      })),
      stats: {
        accessibleCourseCount: accessibleCourses.length,
        purchasedCourseCount: user.coursePurchases.length,
        submissionsCount: submissions.length,
        certificatesCount: certificates.length,
      },
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/students GET id]", e);
    return errorResponse("Failed to load student", 500);
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;
    const body = await req.json();
    const { name, phone, bio } = body as {
      name?: string;
      phone?: string | null;
      bio?: string | null;
    };

    const existing = await db.user.findUnique({ where: { id } });
    if (!existing || existing.role !== "STUDENT") {
      return errorResponse("Student not found", 404);
    }

    await db.user.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(phone !== undefined ? { phone: phone || null } : {}),
        ...(bio !== undefined ? { bio: bio || null } : {}),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/students PUT]", e);
    return errorResponse("Failed to update student", 500);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const existing = await db.user.findUnique({ where: { id } });
    if (!existing) return errorResponse("Student not found", 404);
    if (existing.role === "ADMIN") {
      return errorResponse("Cannot delete admin user", 400);
    }

    await db.user.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/students DELETE]", e);
    return errorResponse("Failed to delete student", 500);
  }
}
