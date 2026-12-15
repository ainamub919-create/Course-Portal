import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUniversity, handleAuthError, errorResponse } from "@/lib/auth";

/**
 * GET /api/university/revenue
 *
 * Returns revenue statistics for the logged-in university derived directly
 * from per-course CoursePurchase records and FREE course learning progress.
 */
export async function GET() {
  try {
    const user = await requireUniversity();
    const universityId = user.universityId!;

    const courses = await db.course.findMany({
      where: { universityId, isPublished: true },
      select: {
        id: true,
        title: true,
        accessType: true,
        price: true,
        currency: true,
        createdAt: true,
      },
    });
    const courseIds = courses.map((c) => c.id);

    if (courseIds.length === 0) {
      return NextResponse.json(emptyRevenue());
    }

    const [purchases, progressRows] = await Promise.all([
      db.coursePurchase.findMany({
        where: { courseId: { in: courseIds } },
        select: {
          id: true,
          studentId: true,
          courseId: true,
          pricePaid: true,
          currency: true,
          purchasedAt: true,
        },
        orderBy: { purchasedAt: "desc" },
      }),
      db.videoProgress.findMany({
        where: { video: { courseId: { in: courseIds } } },
        select: {
          studentId: true,
          video: { select: { courseId: true } },
        },
      }),
    ]);

    const currency =
      purchases[0]?.currency ||
      courses.find((c) => c.accessType === "PAID")?.currency ||
      "OMR";

    const totalSales = purchases.length;
    const grossRevenue =
      Math.round(purchases.reduce((sum, p) => sum + (p.pricePaid || 0), 0) * 100) /
      100;
    const paidEnrollments = purchases.length;

    // Distinct students with video progress per course
    const progressStudentsByCourse = new Map<string, Set<string>>();
    for (const p of progressRows) {
      const cid = p.video.courseId;
      const set = progressStudentsByCourse.get(cid) ?? new Set<string>();
      set.add(p.studentId);
      progressStudentsByCourse.set(cid, set);
    }

    let freeEnrollments = 0;
    for (const c of courses) {
      if (c.accessType === "FREE") {
        freeEnrollments += progressStudentsByCourse.get(c.id)?.size ?? 0;
      }
    }

    // Per-course purchases aggregation
    const purchasesByCourse = new Map<string, { count: number; totalPaid: number; students: Set<string> }>();
    for (const p of purchases) {
      const entry = purchasesByCourse.get(p.courseId) ?? {
        count: 0,
        totalPaid: 0,
        students: new Set<string>(),
      };
      entry.count += 1;
      entry.totalPaid += p.pricePaid || 0;
      entry.students.add(p.studentId);
      purchasesByCourse.set(p.courseId, entry);
    }

    const courseRevenue = courses
      .map((c) => {
        const purchaseEntry = purchasesByCourse.get(c.id);
        const progressSet = progressStudentsByCourse.get(c.id);
        const enrollments =
          c.accessType === "PAID"
            ? purchaseEntry?.students.size ?? 0
            : progressSet?.size ?? 0;
        const price = c.accessType === "PAID" ? c.price ?? 0 : 0;
        const grossSales =
          c.accessType === "PAID"
            ? Math.round((purchaseEntry?.totalPaid ?? 0) * 100) / 100
            : 0;
        return {
          courseId: c.id,
          title: c.title,
          accessType: c.accessType as "FREE" | "PAID",
          price,
          enrollments,
          grossSales,
        };
      })
      .sort((a, b) => b.grossSales - a.grossSales);

    // Monthly trend (last 6 months)
    const monthlyBuckets: { month: string; revenue: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        year: "2-digit",
      });
      monthlyBuckets.push({ month: label, revenue: 0 });
    }
    const monthIndexByLabel = new Map(monthlyBuckets.map((b, i) => [b.month, i]));
    for (const p of purchases) {
      const d = new Date(p.purchasedAt);
      const label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      const idx = monthIndexByLabel.get(label);
      if (idx === undefined) continue;
      monthlyBuckets[idx].revenue += p.pricePaid || 0;
    }

    const hasPaymentData = totalSales > 0 || paidEnrollments > 0;

    return NextResponse.json({
      hasPaymentData,
      totalSales,
      grossRevenue,
      paidEnrollments,
      freeEnrollments,
      currency,
      courseRevenue,
      monthlyTrend: monthlyBuckets,
    });
  } catch (e) {
    const authErr = await handleAuthError(e);
    if (authErr) return authErr;
    console.error("[university/revenue GET]", e);
    return errorResponse("Failed to load revenue statistics", 500);
  }
}

function emptyRevenue() {
  return {
    hasPaymentData: false,
    totalSales: 0,
    grossRevenue: 0,
    paidEnrollments: 0,
    freeEnrollments: 0,
    currency: "OMR",
    courseRevenue: [] as Array<{
      courseId: string;
      title: string;
      accessType: "FREE" | "PAID";
      price: number;
      enrollments: number;
      grossSales: number;
    }>,
    monthlyTrend: [] as Array<{ month: string; revenue: number }>,
  };
}
