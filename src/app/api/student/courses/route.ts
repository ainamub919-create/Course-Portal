import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireStudent, handleAuthError } from "@/lib/auth";
import { evaluateCourseAvailability } from "@/lib/course-utils";

export async function GET(req: Request) {
  try {
    const user = await requireStudent();
    const url = new URL(req.url);
    const levelParam = url.searchParams.get("level")?.toUpperCase().trim();
    const sortParam = url.searchParams.get("sort")?.toLowerCase().trim();
    const scopeParam = url.searchParams.get("scope")?.toLowerCase().trim();
    const validLevels = new Set(["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
    const levelFilter =
      levelParam && validLevels.has(levelParam) ? levelParam : undefined;

    const baseWhere = levelFilter
      ? { isPublished: true, level: levelFilter }
      : { isPublished: true };

    const [
      purchases,
      allCourses,
      universities,
      allVideoProgress,
      allVideoQuestions,
      allPassedAssessments,
      allPublishedVideos,
    ] = await Promise.all([
      db.coursePurchase.findMany({
        where: { studentId: user.id },
        select: { courseId: true, pricePaid: true, currency: true, purchasedAt: true },
      }),
      db.course.findMany({
        where: baseWhere,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          description: true,
          thumbnail: true,
          category: true,
          accessType: true,
          price: true,
          currency: true,
          level: true,
          availabilityMode: true,
          startDate: true,
          endDate: true,
          enrollmentOpen: true,
          isPublished: true,
          createdAt: true,
          university: { select: { id: true, name: true, logo: true } },
        },
      }),
      db.university.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true, logo: true },
      }),
      db.videoProgress.findMany({
        where: { studentId: user.id },
        select: { videoId: true, isCompleted: true, updatedAt: true },
      }),
      db.videoQuestion.findMany({
        distinct: ["videoId"],
        select: { videoId: true },
      }),
      db.videoAssessment.findMany({
        where: { studentId: user.id, passed: true },
        select: { videoId: true },
      }),
      db.videoLesson.findMany({
        where: { isPublished: true },
        select: {
          id: true,
          courseId: true,
          title: true,
          thumbnail: true,
          videoUrl: true,
          source: true,
          displayOrder: true,
        },
        orderBy: { displayOrder: "asc" },
      }),
    ]);

    const purchasedMap = new Map(purchases.map((p) => [p.courseId, p]));
    const progressMap = new Map(allVideoProgress.map((p) => [p.videoId, p]));
    const questionVideoIds = new Set(allVideoQuestions.map((q) => q.videoId));
    const passedSet = new Set(allPassedAssessments.map((a) => a.videoId));

    const videosByCourse = new Map<string, typeof allPublishedVideos>();
    for (const v of allPublishedVideos) {
      if (!videosByCourse.has(v.courseId)) videosByCourse.set(v.courseId, []);
      videosByCourse.get(v.courseId)!.push(v);
    }

    const courseIds = allCourses.map((c) => c.id);
    const topicCounts = await db.topic.groupBy({
      by: ["courseId"],
      where: { courseId: { in: courseIds } },
      _count: { id: true },
    });
    const topicCountMap = new Map(topicCounts.map((t) => [t.courseId, t._count.id]));

    function computeStats(courseId: string) {
      const videos = videosByCourse.get(courseId) || [];
      const totalVideos = videos.length;
      if (totalVideos === 0) {
        return { totalVideos: 0, completedVideos: 0, percent: 100, completedTopics: 0 };
      }
      let completedVideos = 0;
      for (const v of videos) {
        const p = progressMap.get(v.id);
        if (p?.isCompleted === true && (!questionVideoIds.has(v.id) || passedSet.has(v.id))) {
          completedVideos++;
        }
      }
      const percent = Math.round((completedVideos / totalVideos) * 100);
      const totalTopics = topicCountMap.get(courseId) || 0;
      const completedTopics = totalVideos > 0 && completedVideos === totalVideos ? totalTopics : 0;
      return { totalVideos, completedVideos, percent, completedTopics };
    }

    type StudentCourseItem = {
      id: string;
      title: string;
      description: string | null;
      thumbnail: string | null;
      firstVideoUrl: string | null;
      firstVideoSource: string | null;
      category: string | null;
      accessType: "FREE" | "PAID";
      price: number;
      currency: string;
      hasAccess: boolean;
      isPurchased: boolean;
      purchasedAt: string | null;
      availabilityMode: "ALWAYS" | "SCHEDULED" | "LIMITED";
      startDate: string | null;
      endDate: string | null;
      enrollmentOpen: boolean;
      canEnroll: boolean;
      canAccessContent: boolean;
      statusTag: "OPEN" | "UPCOMING" | "ENDED" | "ENROLLMENT_CLOSED";
      lockReason: string | null;
      level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
      university: { id: string; name: string; logo: string | null } | null;
      topicsCount: number;
      videosCount: number;
      completedVideos: number;
      completedTopics: number;
      percent: number;
      lastWatchedVideoId: string | null;
      lastWatchedVideoTitle: string | null;
      lastWatchedAt: string | null;
      createdAt: string;
      popularity: number;
    };

    const items: StudentCourseItem[] = [];
    let accessedCount = 0;

    for (const c of allCourses) {
      const courseVideos = videosByCourse.get(c.id) || [];
      const purchase = purchasedMap.get(c.id);
      const isPurchased = Boolean(purchase);
      const isFree = c.accessType === "FREE" || (c.price ?? 0) <= 0;
      const hasProgress = courseVideos.some((v) => progressMap.has(v.id));
      const isEnrolled = isPurchased || (isFree && hasProgress);
      const availability = evaluateCourseAvailability(c, { isEnrolled });
      const hasAccess = availability.canAccessContent;
      if (hasAccess) accessedCount++;

      if (scopeParam === "accessed" && !hasAccess) {
        continue;
      }

      const firstVideo = courseVideos[0];
      const totalTopics = topicCountMap.get(c.id) || 0;

      const stats = hasAccess
        ? computeStats(c.id)
        : {
            totalVideos: courseVideos.length,
            completedVideos: 0,
            percent: 0,
            completedTopics: 0,
          };

      const courseProgress = hasAccess
        ? allVideoProgress
            .filter((p) => courseVideos.some((v) => v.id === p.videoId))
            .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        : [];
      const lastProgress = courseProgress[0];
      const lastVideo = lastProgress
        ? allPublishedVideos.find((v) => v.id === lastProgress.videoId)
        : null;

      const popularity = courseVideos.filter((v) => progressMap.has(v.id)).length;
      const uni = c.university;

      items.push({
        id: c.id,
        title: c.title,
        description: c.description,
        thumbnail: c.thumbnail || firstVideo?.thumbnail || null,
        firstVideoUrl: hasAccess ? (firstVideo?.videoUrl || null) : null,
        firstVideoSource: hasAccess ? (firstVideo?.source || null) : null,
        category: c.category,
        accessType: c.accessType as "FREE" | "PAID",
        price: isFree ? 0 : (c.price ?? 0),
        currency: c.currency || "OMR",
        hasAccess,
        isPurchased,
        purchasedAt: purchase?.purchasedAt ? purchase.purchasedAt.toISOString() : null,
        availabilityMode: availability.availabilityMode,
        startDate: availability.startDate,
        endDate: availability.endDate,
        enrollmentOpen: availability.enrollmentOpen,
        canEnroll: availability.canEnroll,
        canAccessContent: availability.canAccessContent,
        statusTag: availability.statusTag,
        lockReason: availability.lockReason,
        level: c.level as "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
        university: uni ? { id: uni.id, name: uni.name, logo: uni.logo } : null,
        topicsCount: totalTopics,
        videosCount: stats.totalVideos,
        completedVideos: stats.completedVideos,
        completedTopics: stats.completedTopics,
        percent: stats.percent,
        lastWatchedVideoId: lastProgress?.videoId ?? null,
        lastWatchedVideoTitle: lastVideo?.title ?? null,
        lastWatchedAt: lastProgress?.updatedAt?.toISOString() ?? null,
        createdAt: c.createdAt.toISOString(),
        popularity,
      });
    }

    let sortedCourses = items;
    if (sortParam === "popular") {
      sortedCourses = [...items].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
    } else if (sortParam === "alphabetical" || sortParam === "alpha") {
      sortedCourses = [...items].sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
      );
    }

    return NextResponse.json({
      courses: sortedCourses,
      totalCount: allCourses.length,
      accessedCount,
      universities: universities.map((u) => ({ id: u.id, name: u.name, logo: u.logo })),
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[student/courses GET]", e);
    return NextResponse.json({ error: "Failed to load courses" }, { status: 500 });
  }
}
