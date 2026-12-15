import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureLearningResourcesSchema } from "@/lib/ensure-learning-resources";
import { evaluateCourseAvailability } from "@/lib/course-utils";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await ensureLearningResourcesSchema(db);

    const university = await db.university.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        logo: true,
        coverImage: true,
        description: true,
        website: true,
        contactEmail: true,
        contactPhone: true,
        location: true,
        socialLinks: true,
        level1Id: true,
        level2Id: true,
        level1: { select: { name: true } },
        level2: { select: { name: true } },
      },
    });

    if (!university) {
      return NextResponse.json(
        { error: "Institute not found" },
        { status: 404 }
      );
    }

    let socialLinks: Record<string, string> = {};
    if (university.socialLinks) {
      try {
        socialLinks = JSON.parse(university.socialLinks) as Record<string, string>;
      } catch {
        socialLinks = {};
      }
    }

    const courses = await db.course.findMany({
      where: { universityId: id, isPublished: true },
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
      },
    });

    const enriched = await Promise.all(
      courses.map(async (c) => {
        const [topicsCount, videosCount, firstVideo] = await Promise.all([
          db.topic.count({ where: { courseId: c.id } }),
          db.videoLesson.count({ where: { courseId: c.id, isPublished: true } }),
          db.videoLesson.findFirst({
            where: { courseId: c.id, isPublished: true },
            orderBy: { displayOrder: "asc" },
            select: { thumbnail: true, videoUrl: true, source: true },
          }),
        ]);
        const availability = evaluateCourseAvailability(c, { isEnrolled: false });
        return {
          id: c.id,
          title: c.title,
          description: c.description,
          thumbnail: c.thumbnail || firstVideo?.thumbnail || null,
          firstVideoUrl: firstVideo?.videoUrl || null,
          firstVideoSource: firstVideo?.source || null,
          category: c.category,
          accessType: c.accessType as "FREE" | "PAID",
          price: c.accessType === "FREE" ? 0 : c.price ?? 0,
          currency: c.currency || "OMR",
          level: c.level as "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
          availabilityMode: availability.availabilityMode,
          startDate: availability.startDate,
          endDate: availability.endDate,
          enrollmentOpen: availability.enrollmentOpen,
          canEnroll: availability.canEnroll,
          statusTag: availability.statusTag,
          lockReason: availability.lockReason,
          topicsCount,
          videosCount,
        };
      })
    );

    const categories = Array.from(
      new Set(enriched.map((c) => c.category).filter(Boolean))
    ) as string[];

    return NextResponse.json({
      university: {
        id: university.id,
        name: university.name,
        logo: university.logo,
        coverImage: university.coverImage,
        description: university.description,
        website: university.website,
        contactEmail: university.contactEmail,
        contactPhone: university.contactPhone,
        location: university.location,
        level1Id: university.level1Id || null,
        level1Name: university.level1?.name || null,
        level2Id: university.level2Id || null,
        level2Name: university.level2?.name || null,
        socialLinks,
      },
      courses: enriched,
      categories,
      totalCourses: enriched.length,
    });
  } catch (e) {
    console.error("[public/universities/[id] GET]", e);
    return NextResponse.json(
      { error: "Failed to load institute details" },
      { status: 500 }
    );
  }
}
