import crypto from "crypto";
import { db } from "@/lib/db";
import { getPlatformSettings } from "@/lib/platform-settings";

/**
 * Compute course completion statistics for a student.
 */
export async function getCourseCompletionStats(
  studentId: string,
  courseId: string
): Promise<{
  totalTopics: number;
  completedTopics: number;
  totalVideos: number;
  completedVideos: number;
  percent: number;
}> {
  const topics = await db.topic.findMany({
    where: { courseId },
    orderBy: { displayOrder: "asc" },
    select: { id: true },
  });
  if (topics.length === 0) {
    // No topics = no required content → course is considered fully watched
    // so the student can proceed to the assignment / certificate.
    return { totalTopics: 0, completedTopics: 0, totalVideos: 0, completedVideos: 0, percent: 100 };
  }
  const topicIds = topics.map((t) => t.id);
  const videos = await db.videoLesson.findMany({
    where: { courseId, topicId: { in: topicIds }, isPublished: true },
    select: { id: true, topicId: true },
  });
  if (videos.length === 0) {
    // No videos = nothing to watch → considered fully completed so the
    // assignment is unlocked and the certificate can be issued.
    return {
      totalTopics: topics.length,
      completedTopics: topics.length, // all (zero-video) topics are "done"
      totalVideos: 0,
      completedVideos: 0,
      percent: 100,
    };
  }
  const videoIds = videos.map((v) => v.id);
  const completedProgress = await db.videoProgress.findMany({
    where: { studentId, videoId: { in: videoIds }, isCompleted: true },
    select: { videoId: true },
  });
  const completedVideoIds = new Set(completedProgress.map((p) => p.videoId));

  // ─── Video Assessment Check ───
  // If a video has questions, the student must also pass the assessment (>= 70%)
  // for that video to be considered "fully completed" for topic-unlock purposes.
  // Fetch which videos have questions
  const videosWithQuestions = await db.videoQuestion.findMany({
    where: { videoId: { in: videoIds } },
    select: { videoId: true },
    distinct: ["videoId"],
  });
  const videoIdsWithQuestions = new Set(videosWithQuestions.map((q) => q.videoId));

  // Fetch passed assessments for this student
  const passedAssessments = await db.videoAssessment.findMany({
    where: { studentId, videoId: { in: videoIds }, passed: true },
    select: { videoId: true },
  });
  const passedAssessmentVideoIds = new Set(passedAssessments.map((a) => a.videoId));

  // A video is "fully completed" if:
  // 1. It's watched completely (in completedVideoIds), AND
  // 2. If it has questions, the assessment is passed (in passedAssessmentVideoIds)
  const fullyCompletedVideoIds = new Set(
    videoIds.filter(
      (vid) =>
        completedVideoIds.has(vid) &&
        (!videoIdsWithQuestions.has(vid) || passedAssessmentVideoIds.has(vid))
    )
  );

  // Group videos by topic
  const videosByTopic = new Map<string, Set<string>>();
  for (const v of videos) {
    if (!videosByTopic.has(v.topicId)) videosByTopic.set(v.topicId, new Set());
    videosByTopic.get(v.topicId)!.add(v.id);
  }
  let completedTopics = 0;
  for (const [, vIds] of videosByTopic) {
    const allDone = Array.from(vIds).every((id) => fullyCompletedVideoIds.has(id));
    if (allDone) completedTopics++;
  }

  const completedVideos = fullyCompletedVideoIds.size;
  const percent = Math.round((completedVideos / videos.length) * 100);
  return {
    totalTopics: topics.length,
    completedTopics,
    totalVideos: videos.length,
    completedVideos,
    percent,
  };
}

/**
 * Check whether all required video lessons in a course are completed by the student.
 */
export async function isCourseCompletedByStudent(
  studentId: string,
  courseId: string
): Promise<boolean> {
  const stats = await getCourseCompletionStats(studentId, courseId);
  // When there are no videos (totalVideos === 0), the course is considered
  // completed — the student can go straight to the assignment.
  return stats.completedVideos === stats.totalVideos;
}

export type CourseAvailabilityMode = "ALWAYS" | "SCHEDULED" | "LIMITED";

export type CourseAvailabilityStatus =
  | "OPEN"
  | "UPCOMING"
  | "ENDED"
  | "ENROLLMENT_CLOSED";

export interface CourseAvailabilityInput {
  accessType?: string | null;
  price?: number | null;
  isPublished?: boolean | null;
  availabilityMode?: string | null;
  startDate?: Date | string | null;
  endDate?: Date | string | null;
  enrollmentOpen?: boolean | null;
}

export interface CourseAvailabilityResult {
  availabilityMode: CourseAvailabilityMode;
  startDate: string | null;
  endDate: string | null;
  enrollmentOpen: boolean;
  canEnroll: boolean;
  canAccessContent: boolean;
  statusTag: CourseAvailabilityStatus;
  lockReason: string | null;
}

function toDateOrNull(v: Date | string | null | undefined): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? new Date(v.getTime()) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toInclusiveEndDate(v: Date | string | null | undefined): Date | null {
  const d = toDateOrNull(v);
  if (!d) return null;
  if (
    d.getUTCHours() === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0
  ) {
    d.setUTCHours(23, 59, 59, 999);
  }
  return d;
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Evaluate course availability, enrollment gating, and content access.
 */
export function evaluateCourseAvailability(
  course: CourseAvailabilityInput,
  options: { isEnrolled?: boolean; now?: Date } = {}
): CourseAvailabilityResult {
  const now = options.now ?? new Date();
  const isEnrolled = Boolean(options.isEnrolled);
  const isFree = course.accessType === "FREE" || (course.price ?? 0) <= 0;
  const mode: CourseAvailabilityMode =
    course.availabilityMode === "SCHEDULED" || course.availabilityMode === "LIMITED"
      ? course.availabilityMode
      : "ALWAYS";
  const enrollmentOpen = course.enrollmentOpen !== false;
  const start = toDateOrNull(course.startDate);
  const endRaw = toDateOrNull(course.endDate);
  const endInclusive = toInclusiveEndDate(course.endDate);

  const startDateIso = start ? start.toISOString() : null;
  const endDateIso = endRaw ? endRaw.toISOString() : null;

  if (course.isPublished === false) {
    return {
      availabilityMode: mode,
      startDate: startDateIso,
      endDate: endDateIso,
      enrollmentOpen,
      canEnroll: false,
      canAccessContent: false,
      statusTag: "ENROLLMENT_CLOSED",
      lockReason: "Course is not currently published",
    };
  }

  if (mode === "SCHEDULED") {
    if (start && now.getTime() < start.getTime()) {
      return {
        availabilityMode: mode,
        startDate: startDateIso,
        endDate: endDateIso,
        enrollmentOpen,
        canEnroll: false,
        canAccessContent: false,
        statusTag: "UPCOMING",
        lockReason: `Opens on ${formatShortDate(start)}`,
      };
    }
    if (endInclusive && now.getTime() > endInclusive.getTime()) {
      return {
        availabilityMode: mode,
        startDate: startDateIso,
        endDate: endDateIso,
        enrollmentOpen,
        canEnroll: false,
        canAccessContent: false,
        statusTag: "ENDED",
        lockReason: `Ended on ${formatShortDate(endRaw!)}`,
      };
    }
    if (!enrollmentOpen) {
      return {
        availabilityMode: mode,
        startDate: startDateIso,
        endDate: endDateIso,
        enrollmentOpen,
        canEnroll: false,
        canAccessContent: isEnrolled,
        statusTag: "ENROLLMENT_CLOSED",
        lockReason: isEnrolled ? null : "Enrollment is currently closed",
      };
    }
    return {
      availabilityMode: mode,
      startDate: startDateIso,
      endDate: endDateIso,
      enrollmentOpen,
      canEnroll: true,
      canAccessContent: isFree || isEnrolled,
      statusTag: "OPEN",
      lockReason: null,
    };
  }

  if (mode === "LIMITED") {
    if (start && now.getTime() < start.getTime()) {
      return {
        availabilityMode: mode,
        startDate: startDateIso,
        endDate: endDateIso,
        enrollmentOpen,
        canEnroll: false,
        canAccessContent: isEnrolled,
        statusTag: "UPCOMING",
        lockReason: isEnrolled ? null : `Enrollment opens on ${formatShortDate(start)}`,
      };
    }
    if (endInclusive && now.getTime() > endInclusive.getTime()) {
      return {
        availabilityMode: mode,
        startDate: startDateIso,
        endDate: endDateIso,
        enrollmentOpen,
        canEnroll: false,
        canAccessContent: isEnrolled,
        statusTag: "ENDED",
        lockReason: isEnrolled ? null : `Enrollment closed on ${formatShortDate(endRaw!)}`,
      };
    }
    if (!enrollmentOpen) {
      return {
        availabilityMode: mode,
        startDate: startDateIso,
        endDate: endDateIso,
        enrollmentOpen,
        canEnroll: false,
        canAccessContent: isEnrolled,
        statusTag: "ENROLLMENT_CLOSED",
        lockReason: isEnrolled ? null : "Enrollment is currently closed",
      };
    }
    return {
      availabilityMode: mode,
      startDate: startDateIso,
      endDate: endDateIso,
      enrollmentOpen,
      canEnroll: true,
      canAccessContent: isFree || isEnrolled,
      statusTag: "OPEN",
      lockReason: null,
    };
  }

  // ALWAYS mode
  if (!enrollmentOpen) {
    return {
      availabilityMode: mode,
      startDate: startDateIso,
      endDate: endDateIso,
      enrollmentOpen,
      canEnroll: false,
      canAccessContent: isEnrolled,
      statusTag: "ENROLLMENT_CLOSED",
      lockReason: isEnrolled ? null : "Enrollment is currently closed",
    };
  }

  return {
    availabilityMode: mode,
    startDate: startDateIso,
    endDate: endDateIso,
    enrollmentOpen,
    canEnroll: true,
    canAccessContent: isFree || isEnrolled,
    statusTag: "OPEN",
    lockReason: null,
  };
}

/**
 * Determine whether a student is authorized to access a given course.
 *  - Enforces published status, course scheduling window, and enrollmentOpen.
 *  - Free courses: any logged-in student (unless enrollment is closed and not previously started, or outside SCHEDULED window).
 *  - Paid courses: student must have purchased the course (CoursePurchase record).
 */
export async function canStudentAccessCourse(
  studentId: string,
  courseId: string
): Promise<{ allowed: boolean; reason?: string }> {
  const [course, purchase, priorProgress] = await Promise.all([
    db.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        accessType: true,
        price: true,
        isPublished: true,
        availabilityMode: true,
        startDate: true,
        endDate: true,
        enrollmentOpen: true,
      },
    }),
    db.coursePurchase.findUnique({
      where: { studentId_courseId: { studentId, courseId } },
      select: { id: true },
    }),
    db.videoProgress.findFirst({
      where: { studentId, video: { courseId } },
      select: { id: true },
    }),
  ]);

  if (!course) return { allowed: false, reason: "Course not found" };

  const isFree = course.accessType === "FREE" || (course.price ?? 0) <= 0;
  const isEnrolled = Boolean(purchase) || (isFree && Boolean(priorProgress));
  const availability = evaluateCourseAvailability(course, { isEnrolled });

  if (!availability.canAccessContent) {
    return {
      allowed: false,
      reason:
        availability.lockReason ||
        (!isFree && !purchase
          ? "Purchase this course to access its content"
          : "Course is currently unavailable"),
    };
  }

  return { allowed: true };
}

/**
 * Generate a unique certificate number.
 */
export function generateCertificateNumber(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `LL-${ts}-${rand}`;
}

/**
 * Default certificate settings used when a course has no explicit
 * CertificateTemplate configured. The admin can either:
 *   - Leave the course without a template → this default is used
 *   - Create a template with isEnabled=true  → the template is used
 *   - Create a template with isEnabled=false → no certificate is issued
 */
export const DEFAULT_CERTIFICATE = {
  title: "Certificate of Completion",
  bodyText:
    "This certificate is proudly presented to {{studentName}} for successfully completing the course {{courseName}}.",
  organizationName: "CourseLearn",
};

/**
 * Issue a certificate to a student for a completed course.
 *
 * This is called automatically when the student completes the LAST required
 * video lesson in a course. It handles three scenarios:
 *
 *   1. Course has a CertificateTemplate with isEnabled=true → use the template
 *   2. Course has a CertificateTemplate with isEnabled=false → do NOT issue
 *   3. Course has NO template → auto-generate using defaults (student name,
 *      course name, organization name)
 *
 * The function is idempotent — if a certificate already exists for the
 * (studentId, courseId) pair, it returns the existing one without creating
 * a duplicate.
 *
 * Returns `{ issued: boolean; certificateId: string | null; alreadyExisted: boolean }`.
 */
/**
 * Resolve the primary assigned instructor (and electronic signature) for a course.
 * Prefers active instructors who have a signature configured.
 */
export async function getCourseInstructorForCertificate(
  courseId: string,
  universityId?: string | null,
  preferredUserId?: string | null
): Promise<{ name: string; signatureUrl: string | null } | null> {
  const instructors = await db.instructor.findMany({
    where: universityId ? { universityId } : undefined,
    include: { user: { select: { name: true } } },
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
  });

  const matching = instructors.filter((inst) => {
    if (!inst.assignedCourseIds) return false;
    try {
      const ids = JSON.parse(inst.assignedCourseIds);
      return Array.isArray(ids) && ids.includes(courseId);
    } catch {
      return false;
    }
  });

  const preferred = preferredUserId
    ? instructors.find((inst) => inst.userId === preferredUserId) ?? null
    : null;

  let chosen: (typeof instructors)[number] | null = null;
  if (matching.length > 0) {
    const preferredInMatching = preferred
      ? matching.find((m) => m.id === preferred.id) ?? null
      : null;
    chosen =
      (preferredInMatching && preferredInMatching.signatureUrl
        ? preferredInMatching
        : null) ||
      matching.find((m) => m.isActive && Boolean(m.signatureUrl)) ||
      matching.find((m) => Boolean(m.signatureUrl)) ||
      preferredInMatching ||
      matching.find((m) => m.isActive) ||
      matching[0];
  } else if (preferred) {
    chosen = preferred;
  } else {
    const active = instructors.filter((i) => i.isActive);
    if (active.length === 1) {
      chosen = active[0];
    } else if (instructors.length === 1) {
      chosen = instructors[0];
    }
  }

  if (!chosen) return null;

  return {
    name: chosen.user.name,
    signatureUrl: chosen.signatureUrl ?? null,
  };
}

export async function issueCertificateIfNeeded(
  studentId: string,
  courseId: string,
  options?: { reviewerUserId?: string }
): Promise<{
  issued: boolean;
  certificateId: string | null;
  alreadyExisted: boolean;
}> {
  // 1. Check if a certificate already exists (idempotent — no duplicates)
  const existing = await db.certificate.findUnique({
    where: { studentId_courseId: { studentId, courseId } },
    select: { id: true },
  });
  if (existing) {
    return { issued: false, certificateId: existing.id, alreadyExisted: true };
  }

  // 2. Verify the course is actually completed (all required videos watched)
  const completed = await isCourseCompletedByStudent(studentId, courseId);
  if (!completed) {
    return { issued: false, certificateId: null, alreadyExisted: false };
  }

  // 2b. If the course has any published assignments, require every published
  // assignment to be submitted and marked PASSED by an instructor/admin before
  // a certificate can be issued.
  const publishedAssignments = await db.assignment.findMany({
    where: { courseId, isPublished: true },
    select: { id: true },
  });
  if (publishedAssignments.length > 0) {
    const submissions = await db.assignmentSubmission.findMany({
      where: {
        studentId,
        assignmentId: { in: publishedAssignments.map((a) => a.id) },
      },
      select: { assignmentId: true, status: true },
    });
    const passedAssignmentIds = new Set(
      submissions.filter((s) => s.status === "PASSED").map((s) => s.assignmentId)
    );
    const allAssignmentsPassed = publishedAssignments.every((a) =>
      passedAssignmentIds.has(a.id)
    );
    if (!allAssignmentsPassed) {
      return { issued: false, certificateId: null, alreadyExisted: false };
    }
  }

  // 3. Fetch the course + university + any certificate template + platform branding
  const [course, settings] = await Promise.all([
    db.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        title: true,
        universityId: true,
        university: { select: { id: true, name: true } },
        certificateTemplate: true,
      },
    }),
    getPlatformSettings(),
  ]);
  if (!course) return { issued: false, certificateId: null, alreadyExisted: false };

  // 4. Fetch the student name
  const student = await db.user.findUnique({
    where: { id: studentId },
    select: { name: true },
  });
  if (!student) return { issued: false, certificateId: null, alreadyExisted: false };

  // 5. Determine which template to use
  const tmpl = course.certificateTemplate;
  // If a template exists but is explicitly disabled → do not issue
  if (tmpl && !tmpl.isEnabled) {
    return { issued: false, certificateId: null, alreadyExisted: false };
  }

  // Resolve assigned instructor + signature
  const instructorInfo = await getCourseInstructorForCertificate(
    courseId,
    course.universityId,
    options?.reviewerUserId
  );

  const universityName = course.university?.name ?? null;
  const instructorName = instructorInfo?.name ?? null;
  const instructorSignatureUrl = instructorInfo?.signatureUrl ?? null;

  // Use the template if it exists; otherwise fall back to defaults using live appName
  const certTitle = tmpl?.title || DEFAULT_CERTIFICATE.title;
  const certBodyText = tmpl?.bodyText || DEFAULT_CERTIFICATE.bodyText;
  // Platform branding is authoritative: the app name configured by an admin
  // must also be used by every newly issued certificate.
  const orgName = settings.appName;

  // 6. Generate the certificate
  const certNumber = generateCertificateNumber();
  const issueDateStr = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  // Replace placeholders in the body text
  const renderedText = certBodyText
    .replace(/\{\{studentName\}\}/g, student.name)
    .replace(/\{\{courseName\}\}/g, course.title)
    .replace(/\{\{issueDate\}\}/g, issueDateStr)
    .replace(/\{\{certificateNumber\}\}/g, certNumber)
    .replace(/\{\{organizationName\}\}/g, orgName)
    .replace(/\{\{universityName\}\}/g, universityName || orgName)
    .replace(/\{\{instructorName\}\}/g, instructorName || "");

  const cert = await db.certificate.create({
    data: {
      studentId,
      courseId,
      templateTitle: certTitle,
      templateText: renderedText,
      organizationName: orgName,
      universityName,
      instructorName,
      instructorSignatureUrl,
      certificateNumber: certNumber,
      issuedAt: new Date(),
    },
  });

  return { issued: true, certificateId: cert.id, alreadyExisted: false };
}

