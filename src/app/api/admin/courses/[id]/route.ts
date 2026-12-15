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

    const course = await db.course.findUnique({
      where: { id },
      include: {
        topics: {
          orderBy: { displayOrder: "asc" },
          include: {
            videos: { orderBy: { displayOrder: "asc" } },
            materials: { orderBy: { createdAt: "desc" } },
          },
        },
        materials: {
          orderBy: { createdAt: "desc" },
          include: { topic: { select: { id: true, title: true } } },
        },
        assignments: {
          orderBy: { createdAt: "desc" },
          include: {
            _count: { select: { submissions: true } },
          },
        },
        certificateTemplate: true,
        _count: { select: { purchases: true } },
      },
    });
    if (!course) return errorResponse("Course not found", 404);

    return NextResponse.json({
      course: {
        id: course.id,
        title: course.title,
        description: course.description,
        thumbnail: course.thumbnail,
        category: course.category,
        accessType: course.accessType,
        price: course.accessType === "FREE" ? 0 : course.price ?? 0,
        currency: course.currency || "OMR",
        purchasesCount: course._count?.purchases ?? 0,
        isPublished: course.isPublished,
        createdAt: course.createdAt,
        updatedAt: course.updatedAt,
        topics: course.topics.map((t) => ({
          id: t.id,
          title: t.title,
          description: t.description,
          displayOrder: t.displayOrder,
          videos: t.videos.map((v) => ({
            id: v.id,
            title: v.title,
            description: v.description,
            source: v.source,
            videoUrl: v.videoUrl,
            thumbnail: v.thumbnail,
            displayOrder: v.displayOrder,
            isPublished: v.isPublished,
            duration: v.duration,
          })),
          materials: t.materials.map((m) => ({
            id: m.id,
            title: m.title,
            description: m.description,
            type: m.type,
            fileUrl: m.fileUrl,
            isPublished: m.isPublished,
          })),
        })),
        materials: course.materials.map((m) => ({
          id: m.id,
          title: m.title,
          description: m.description,
          type: m.type,
          fileUrl: m.fileUrl,
          isPublished: m.isPublished,
          topic: m.topic,
        })),
        assignments: course.assignments.map((a) => ({
          id: a.id,
          title: a.title,
          description: a.description,
          instructions: a.instructions,
          fileUrl: a.fileUrl,
          dueDate: a.dueDate,
          isPublished: a.isPublished,
          allowResubmission: a.allowResubmission,
          submissionsCount: a._count.submissions,
          createdAt: a.createdAt,
        })),
        certificateTemplate: course.certificateTemplate
          ? {
              id: course.certificateTemplate.id,
              isEnabled: course.certificateTemplate.isEnabled,
              title: course.certificateTemplate.title,
              bodyText: course.certificateTemplate.bodyText,
              organizationName: course.certificateTemplate.organizationName,
              layout: course.certificateTemplate.layout,
            }
          : null,
      },
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/courses GET id]", e);
    return errorResponse("Failed to load course", 500);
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
    const {
      title,
      description,
      thumbnail,
      category,
      accessType,
      price,
      currency,
      isPublished,
    } = body as {
      title?: string;
      description?: string | null;
      thumbnail?: string | null;
      category?: string | null;
      accessType?: "FREE" | "PAID";
      price?: number | string;
      currency?: string;
      isPublished?: boolean;
    };

    const existing = await db.course.findUnique({ where: { id } });
    if (!existing) return errorResponse("Course not found", 404);

    const aType = accessType === "PAID" ? "PAID" : accessType === "FREE" ? "FREE" : existing.accessType;
    let finalPrice: number | undefined;
    if (accessType !== undefined || price !== undefined) {
      if (aType === "FREE") {
        finalPrice = 0;
      } else {
        const candidate = price !== undefined ? Number(price) : Number(existing.price ?? 0);
        if (!Number.isFinite(candidate) || candidate <= 0) {
          return errorResponse("Paid courses must have a price greater than 0", 400);
        }
        finalPrice = Math.round(candidate * 100) / 100;
      }
    }
    const finalCurrency =
      currency !== undefined
        ? typeof currency === "string" && currency.trim()
          ? currency.trim().toUpperCase().slice(0, 8)
          : "OMR"
        : undefined;

    await db.course.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title: title.trim() } : {}),
        ...(description !== undefined ? { description: description?.trim() || null } : {}),
        ...(thumbnail !== undefined ? { thumbnail: thumbnail?.trim() || null } : {}),
        ...(category !== undefined ? { category: category?.trim() || null } : {}),
        ...(accessType !== undefined ? { accessType: aType } : {}),
        ...(finalPrice !== undefined ? { price: finalPrice } : {}),
        ...(finalCurrency !== undefined ? { currency: finalCurrency } : {}),
        ...(isPublished !== undefined ? { isPublished: !!isPublished } : {}),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/courses PUT]", e);
    return errorResponse("Failed to update course", 500);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await params;

    const existing = await db.course.findUnique({ where: { id } });
    if (!existing) return errorResponse("Course not found", 404);

    await db.$transaction(async (tx) => {
      const [assignments, discussions, announcements] = await Promise.all([
        tx.assignment.findMany({ where: { courseId: id }, select: { id: true } }),
        tx.discussion.findMany({ where: { courseId: id }, select: { id: true } }),
        tx.announcement.findMany({ where: { courseId: id }, select: { id: true } }),
      ]);
      const relatedIds = [
        id,
        ...assignments.map((a) => a.id),
        ...discussions.map((d) => d.id),
        ...announcements.map((a) => a.id),
      ];
      await tx.notification.deleteMany({ where: { relatedId: { in: relatedIds } } });
      await tx.note.deleteMany({ where: { courseId: id } });
      await tx.bookmark.deleteMany({ where: { courseId: id } });
      await tx.course.delete({ where: { id } });
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/courses DELETE]", e);
    return errorResponse("Failed to delete course", 500);
  }
}
