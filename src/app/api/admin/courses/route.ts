import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin, handleAuthError, errorResponse } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const category = url.searchParams.get("category") || "";
    const published = url.searchParams.get("published"); // "true" | "false"

    const courses = await db.course.findMany({
      where: {
        ...(q ? { title: { contains: q } } : {}),
        ...(category ? { category } : {}),
        ...(published === "true"
          ? { isPublished: true }
          : published === "false"
          ? { isPublished: false }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      include: {
        topics: { select: { id: true } },
        videos: {
          where: { isPublished: true },
          orderBy: { displayOrder: "asc" },
          take: 1,
          select: { thumbnail: true, videoUrl: true, source: true },
        },
        _count: { select: { purchases: true } },
      },
    });

    return NextResponse.json({
      courses: courses.map((c) => {
        const firstVideo = c.videos[0];
        return {
          id: c.id,
          title: c.title,
          description: c.description,
          thumbnail: c.thumbnail || firstVideo?.thumbnail || null,
          firstVideoUrl: firstVideo?.videoUrl || null,
          firstVideoSource: firstVideo?.source || null,
          category: c.category,
          accessType: c.accessType,
          price: c.accessType === "FREE" ? 0 : c.price ?? 0,
          currency: c.currency || "OMR",
          isPublished: c.isPublished,
          createdAt: c.createdAt,
          topicsCount: c.topics.length,
          videosCount: c.videos.length,
          purchasesCount: c._count?.purchases ?? 0,
        };
      }),
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/courses GET]", e);
    return errorResponse("Failed to load courses", 500);
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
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
      description?: string;
      thumbnail?: string;
      category?: string;
      accessType?: "FREE" | "PAID";
      price?: number | string;
      currency?: string;
      isPublished?: boolean;
    };

    if (!title || !title.trim()) {
      return errorResponse("Title is required", 400);
    }
    const aType = accessType === "PAID" ? "PAID" : "FREE";
    let finalPrice = 0;
    if (aType === "PAID") {
      const numericPrice = Number(price);
      if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
        return errorResponse("Paid courses must have a price greater than 0", 400);
      }
      finalPrice = Math.round(numericPrice * 100) / 100;
    }
    const finalCurrency =
      typeof currency === "string" && currency.trim()
        ? currency.trim().toUpperCase().slice(0, 8)
        : "OMR";

    const course = await db.course.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        thumbnail: thumbnail?.trim() || null,
        category: category?.trim() || null,
        accessType: aType,
        price: finalPrice,
        currency: finalCurrency,
        isPublished: !!isPublished,
      },
    });

    return NextResponse.json({
      course: {
        id: course.id,
        accessType: course.accessType,
        price: course.price,
        currency: course.currency,
      },
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[admin/courses POST]", e);
    return errorResponse("Failed to create course", 500);
  }
}
