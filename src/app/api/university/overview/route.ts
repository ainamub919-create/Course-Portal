import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUniversity, handleAuthError, errorResponse } from "@/lib/auth";

/**
 * GET /api/university/overview
 * Returns dashboard stats & chart summary scoped to the logged-in university (or instructor's assigned courses).
 */
export async function GET() {
  try {
    const user = await requireUniversity();
    const universityId = user.universityId!;
    const restrictedCourseIds =
      user.role === "INSTRUCTOR" ? user.assignedCourseIds ?? [] : null;

    const courseWhere = restrictedCourseIds
      ? { universityId, id: { in: restrictedCourseIds } }
      : { universityId };

    // Pull all aggregate stats in parallel
    const [
      totalCourses,
      totalPublishedCourses,
      totalVideoLessons,
      pendingReviews,
      passedReviews,
      reviewedOnlyCount,
      failedReviews,
      totalCertificatesIssued,
      totalAssignments,
      totalSubmittedAssignments,
      recentSubmissionsRaw,
      recentCoursesRaw,
      courseMetricsRaw,
    ] = await Promise.all([
      db.course.count({ where: courseWhere }),
      db.course.count({ where: { ...courseWhere, isPublished: true } }),
      db.videoLesson.count({
        where: { course: courseWhere, isPublished: true },
      }),
      db.assignmentSubmission.count({
        where: {
          status: "SUBMITTED",
          assignment: { course: courseWhere },
        },
      }),
      db.assignmentSubmission.count({
        where: {
          status: "PASSED",
          assignment: { course: courseWhere },
        },
      }),
      db.assignmentSubmission.count({
        where: {
          status: "REVIEWED",
          assignment: { course: courseWhere },
        },
      }),
      db.assignmentSubmission.count({
        where: {
          status: "FAILED",
          assignment: { course: courseWhere },
        },
      }),
      db.certificate.count({ where: { course: courseWhere } }),
      db.assignment.count({ where: { course: courseWhere } }),
      db.assignmentSubmission.count({
        where: { assignment: { course: courseWhere } },
      }),
      db.assignmentSubmission.findMany({
        where: { assignment: { course: courseWhere } },
        orderBy: { submittedAt: "desc" },
        take: 6,
        include: {
          student: { select: { id: true, name: true, email: true } },
          assignment: {
            select: {
              id: true,
              title: true,
              course: { select: { id: true, title: true } },
            },
          },
        },
      }),
      db.course.findMany({
        where: courseWhere,
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          createdAt: true,
          isPublished: true,
        },
      }),
      db.course.findMany({
        where: courseWhere,
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          title: true,
          isPublished: true,
          _count: {
            select: {
              videos: { where: { isPublished: true } },
              assignments: true,
              certificates: true,
            },
          },
        },
      }),
    ]);

    // Count distinct students who have any progress in this university's courses
    const distinctStudents = await db.videoProgress.groupBy({
      by: ["studentId"],
      where: { video: { course: courseWhere } },
    });
    const totalStudents = distinctStudents.length;
    const totalDraftCourses = Math.max(0, totalCourses - totalPublishedCourses);

    return NextResponse.json({
      totalCourses,
      totalPublishedCourses,
      totalDraftCourses,
      totalVideoLessons,
      pendingReviews,
      totalCertificatesIssued,
      totalAssignments,
      totalSubmittedAssignments,
      totalStudents,
      submissionBreakdown: {
        pending: pendingReviews,
        reviewed: reviewedOnlyCount,
        passed: passedReviews,
        failed: failedReviews,
      },
      courseMetrics: courseMetricsRaw.map((c) => ({
        id: c.id,
        title: c.title.length > 20 ? c.title.slice(0, 18) + "…" : c.title,
        lessons: c._count.videos,
        assignments: c._count.assignments,
        certificates: c._count.certificates,
        isPublished: c.isPublished,
      })),
      recentSubmissions: recentSubmissionsRaw.map((s) => ({
        id: s.id,
        studentId: s.student.id,
        studentName: s.student.name,
        studentEmail: s.student.email,
        assignmentId: s.assignment.id,
        assignmentTitle: s.assignment.title,
        courseId: s.assignment.course.id,
        courseTitle: s.assignment.course.title,
        submittedAt: s.submittedAt,
        status: s.status,
      })),
      recentCourses: recentCoursesRaw.map((c) => ({
        id: c.id,
        title: c.title,
        createdAt: c.createdAt,
        isPublished: c.isPublished,
      })),
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[university/overview]", e);
    return errorResponse("Failed to load overview", 500);
  }
}
