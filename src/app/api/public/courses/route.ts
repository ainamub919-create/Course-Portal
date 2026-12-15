import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { evaluateCourseAvailability } from "@/lib/course-utils";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const levelParam = url.searchParams.get("level")?.toUpperCase().trim();
    const sortParam = url.searchParams.get("sort")?.toLowerCase().trim();

    const validLevels = new Set(["BEGINNER", "INTERMEDIATE", "ADVANCED"]);
    const levelFilter =
      levelParam && validLevels.has(levelParam) ? levelParam : undefined;

    const where = levelFilter
      ? { isPublished: true, level: levelFilter }
      : { isPublished: true };

    const [courses, universities] = await Promise.all([
      db.course.findMany({
        where,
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
    ]);

    const enriched = await Promise.all(
      courses.map(async (c) => {
        const [topicsCount, videosCount, firstVideo, progressCount] = await Promise.all([
          db.topic.count({ where: { courseId: c.id } }),
          db.videoLesson.count({ where: { courseId: c.id, isPublished: true } }),
          db.videoLesson.findFirst({
            where: { courseId: c.id, isPublished: true },
            orderBy: { displayOrder: "asc" },
            select: { thumbnail: true, videoUrl: true, source: true },
          }),
          db.videoProgress.groupBy({
            by: ["studentId"],
            where: { video: { courseId: c.id } },
          }),
        ]);
        const thumbnail = c.thumbnail || firstVideo?.thumbnail || null;
        const uni = c.university;
        const availability = evaluateCourseAvailability(c, { isEnrolled: false });
        return {
          id: c.id,
          title: c.title,
          description: c.description,
          thumbnail,
          category: c.category,
          accessType: c.accessType,
          price: c.accessType === "FREE" ? 0 : c.price ?? 0,
          currency: c.currency || "OMR",
          level: c.level,
          availabilityMode: availability.availabilityMode,
          startDate: availability.startDate,
          endDate: availability.endDate,
          enrollmentOpen: availability.enrollmentOpen,
          canEnroll: availability.canEnroll,
          statusTag: availability.statusTag,
          lockReason: availability.lockReason,
          firstVideoUrl: firstVideo?.videoUrl || null,
          firstVideoSource: firstVideo?.source || null,
          topicsCount,
          videosCount,
          university: uni ? { id: uni.id, name: uni.name, logo: uni.logo } : null,
          createdAt: c.createdAt.toISOString(),
          popularity: progressCount.length,
        };
      })
    );

    let sorted = enriched;
    if (sortParam === "popular") {
      sorted = [...enriched].sort((a, b) => b.popularity - a.popularity);
    } else if (sortParam === "alphabetical" || sortParam === "alpha") {
      sorted = [...enriched].sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
      );
    }

    return NextResponse.json({
      courses: sorted,
      universities: universities.map((u) => ({
        id: u.id,
        name: u.name,
        logo: u.logo,
      })),
    });
  } catch (e) {
    console.error("[public/courses GET]", e);
    return NextResponse.json(
      { error: "Failed to load courses" },
      { status: 500 }
    );
  }
}
