import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStudent, handleAuthError, errorResponse } from "@/lib/auth";
import { evaluateCourseAvailability } from "@/lib/course-utils";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireStudent();
    const { id } = await params;

    const course = await db.course.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        accessType: true,
        price: true,
        currency: true,
        isPublished: true,
        availabilityMode: true,
        startDate: true,
        endDate: true,
        enrollmentOpen: true,
      },
    });

    if (!course || !course.isPublished) {
      return errorResponse("Course not found", 404);
    }

    const existing = await db.coursePurchase.findUnique({
      where: {
        studentId_courseId: {
          studentId: user.id,
          courseId: course.id,
        },
      },
    });

    if (existing) {
      return NextResponse.json({
        ok: true,
        alreadyPurchased: true,
        hasAccess: true,
        purchase: existing,
      });
    }

    const availability = evaluateCourseAvailability(course, { isEnrolled: false });
    if (!availability.canEnroll) {
      return errorResponse(
        availability.lockReason || "Enrollment is currently closed for this course",
        403,
        "ENROLLMENT_CLOSED"
      );
    }

    if (course.accessType === "FREE" || (course.price ?? 0) <= 0) {
      return NextResponse.json({
        ok: true,
        hasAccess: true,
        isFree: true,
      });
    }

    const purchase = await db.coursePurchase.create({
      data: {
        studentId: user.id,
        courseId: course.id,
        pricePaid: course.price,
        currency: course.currency || "OMR",
      },
    });

    return NextResponse.json({
      ok: true,
      hasAccess: true,
      purchase,
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[student/courses purchase POST]", e);
    return errorResponse("Failed to purchase course", 500);
  }
}
