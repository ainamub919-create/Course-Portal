import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  requireStudent,
  handleAuthError,
} from "@/lib/auth";
import {
  getCourseInstructorForCertificate,
  issueCertificateIfNeeded,
} from "@/lib/course-utils";
import { getPlatformSettings } from "@/lib/platform-settings";
import { normalizeUploadUrl } from "@/lib/upload-url";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireStudent();

    // Ensure any course where student has a PASSED assignment and completed all lessons
    // has its certificate issued immediately even if triggered out of order.
    const [existingCerts, passedSubmissions] = await Promise.all([
      db.certificate.findMany({
        where: { studentId: user.id },
        select: { courseId: true },
      }),
      db.assignmentSubmission.findMany({
        where: { studentId: user.id, status: "PASSED" },
        select: { assignment: { select: { courseId: true } } },
      }),
    ]);

    const certCourseIds = new Set(existingCerts.map((c) => c.courseId));
    const missingCourseIds = Array.from(
      new Set(
        passedSubmissions
          .map((s) => s.assignment.courseId)
          .filter((cid) => !certCourseIds.has(cid))
      )
    );
    if (missingCourseIds.length > 0) {
      await Promise.all(
        missingCourseIds.map((cid) =>
          issueCertificateIfNeeded(user.id, cid).catch(() => null)
        )
      );
    }

    const [certificates, settings] = await Promise.all([
      db.certificate.findMany({
        where: { studentId: user.id },
        orderBy: { issuedAt: "desc" },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              universityId: true,
              university: { select: { name: true } },
            },
          },
        },
      }),
      getPlatformSettings(),
    ]);

    const enriched = await Promise.all(
      certificates.map(async (c) => {
        const liveInstructor = await getCourseInstructorForCertificate(
          c.courseId,
          c.course.universityId
        );
        const rawSig = liveInstructor?.signatureUrl || c.instructorSignatureUrl || null;
        return {
          id: c.id,
          certificateNumber: c.certificateNumber,
          courseId: c.courseId,
          courseTitle: c.course.title,
          templateTitle: c.templateTitle,
          templateText: c.templateText,
          organizationName: settings.appName,
          appName: settings.appName,
          appLogoUrl: settings.logoUrl ? normalizeUploadUrl(settings.logoUrl) : null,
          universityName: c.universityName || c.course.university?.name || null,
          instructorName: liveInstructor?.name || c.instructorName || null,
          instructorSignatureUrl: rawSig ? normalizeUploadUrl(rawSig) : null,
          issuedAt: c.issuedAt,
        };
      })
    );

    return NextResponse.json(
      { certificates: enriched },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[student/certificates GET]", e);
    return NextResponse.json(
      { error: "Failed to load certificates" },
      { status: 500 }
    );
  }
}
