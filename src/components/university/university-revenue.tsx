"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { useApiFetch } from "@/hooks/use-api";
import { formatPrice } from "@/types";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  TrendingUp, DollarSign, Users, Gift, BarChart3,
  Lock, CalendarDays, BookOpen, CheckCircle2, RefreshCw,
} from "lucide-react";

interface CourseRevenueRow {
  courseId: string;
  title: string;
  accessType: "FREE" | "PAID";
  price: number;
  enrollments: number;
  grossSales: number;
}

interface MonthlyTrendPoint {
  month: string;
  revenue: number;
}

interface RevenueData {
  hasPaymentData: boolean;
  totalSales: number;
  grossRevenue: number;
  paidEnrollments: number;
  freeEnrollments: number;
  currency: string;
  courseRevenue: CourseRevenueRow[];
  monthlyTrend: MonthlyTrendPoint[];
}

const CHART_GOLD = "#D49C2F";
const CHART_GOLD_BRIGHT = "#E5B349";

function buildDefaultMonthlyTrend(): MonthlyTrendPoint[] {
  const out: MonthlyTrendPoint[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({
      month: d.toLocaleDateString("en-GB", { month: "short" }),
      revenue: 0,
    });
  }
  return out;
}

export function UniversityRevenue() {
  const { data, loading, error, refetch } = useApiFetch<RevenueData>("/api/university/revenue");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="hero-gradient relative overflow-hidden rounded-xl border border-primary/20 p-6 text-primary-foreground shadow-sm">
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 50%, rgba(212,156,47,0.34), transparent 55%), radial-gradient(circle at 85% 15%, rgba(255,255,255,0.12), transparent 45%), radial-gradient(circle at 70% 90%, rgba(46,125,91,0.30), transparent 50%)",
          }}
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E5B349]">
              Revenue Insights
            </p>
            <h2 className="font-heading mt-1 text-2xl font-bold tracking-tight text-primary-foreground sm:text-[28px]">
              Revenue Dashboard
            </h2>
            <p className="mt-1.5 text-sm text-primary-foreground/80 max-w-md">
              Track individual course purchases, learner enrollments, and month-over-month
              revenue performance at a glance.
            </p>
          </div>
          <Badge className="self-start gap-1.5 border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur">
            <CalendarDays className="h-3.5 w-3.5 text-[#E5B349]" />
            {new Date().toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
            })}
          </Badge>
        </div>
      </div>

      {loading ? (
        <RevenueSkeleton />
      ) : error ? (
        <EmptyState
          icon={<TrendingUp className="h-5 w-5" />}
          title="Couldn't load revenue data"
          description={error}
          action={
            <Button onClick={refetch} className="gap-2">
              <RefreshCw className="h-4 w-4" /> Retry
            </Button>
          }
        />
      ) : data ? (
        <RevenueContent data={data} />
      ) : null}
    </div>
  );
}

function RevenueContent({ data }: { data: RevenueData }) {
  const [chartMode, setChartMode] = useState<"area" | "bar">("area");
  const currency = data.currency || "OMR";
  const trendPoints =
    data.monthlyTrend && data.monthlyTrend.length > 0
      ? data.monthlyTrend
      : buildDefaultMonthlyTrend();

  return (
    <>
      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 stagger-children">
        <RevenueStatCard
          icon={<DollarSign className="h-5 w-5" />}
          label="Gross Revenue"
          value={formatPrice(data.grossRevenue || 0, currency)}
          hint="from paid courses"
          tone="green"
        />
        <RevenueStatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="Total Sales"
          value={data.totalSales || 0}
          hint="course purchases"
          tone="primary"
        />
        <RevenueStatCard
          icon={<Users className="h-5 w-5" />}
          label="Paid Enrollments"
          value={data.paidEnrollments || 0}
          hint="paid course buyers"
          tone="soft"
        />
        <RevenueStatCard
          icon={<Gift className="h-5 w-5" />}
          label="Free Enrollments"
          value={data.freeEnrollments || 0}
          hint="free course learners"
          tone="amber"
        />
      </div>

      {!data.hasPaymentData && (
        <Card className="border-border bg-soft-sage shadow-sm">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Awaiting first paid course purchase
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Gross revenue and monthly sales totals will populate automatically as learners purchase paid courses.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Badge variant="outline" className="bg-card text-foreground border-border">
                <CheckCircle2 className="h-3 w-3 text-success me-1.5" /> Ready
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Monthly trend chart — interactive Forest-Slate dark panel */}
      <Card className="forest-analytics-panel bg-[#384C4B] overflow-hidden rounded-2xl border border-white/10 text-white shadow-[0_10px_30px_rgba(43,59,58,0.16)]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/10 p-4 sm:p-5">
          <div>
            <h3 className="font-heading text-base font-semibold text-white flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D49C2F]/20 text-[#E5B349]">
                <BarChart3 className="h-4 w-4" />
              </span>
              Monthly Revenue Trend
            </h3>
            <p className="mt-1 text-xs text-[#B7C7C5]">
              Course purchase revenue by month · last 6 months ({currency})
            </p>
          </div>

          <div
            className="inline-flex items-center rounded-full border border-white/15 bg-[#2B3B3A] p-0.5"
            role="group"
            aria-label="Revenue chart view mode"
          >
            <button
              type="button"
              onClick={() => setChartMode("area")}
              aria-pressed={chartMode === "area"}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-all whitespace-nowrap ${
                chartMode === "area"
                  ? "bg-[#D49C2F] text-[#1C2827] shadow-sm"
                  : "text-[#CFE0DE] hover:text-white"
              }`}
            >
              <TrendingUp className="h-3 w-3" />
              Trend
            </button>
            <button
              type="button"
              onClick={() => setChartMode("bar")}
              aria-pressed={chartMode === "bar"}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-all whitespace-nowrap ${
                chartMode === "bar"
                  ? "bg-[#D49C2F] text-[#1C2827] shadow-sm"
                  : "text-[#CFE0DE] hover:text-white"
              }`}
            >
              <BarChart3 className="h-3 w-3" />
              Bars
            </button>
          </div>
        </div>
        <div className="p-3 sm:p-5">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === "area" ? (
                <AreaChart
                  data={trendPoints}
                  margin={{ top: 12, right: 8, left: -8, bottom: 8 }}
                >
                  <defs>
                    <linearGradient id="revenueGoldGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_GOLD_BRIGHT} stopOpacity={0.48} />
                      <stop offset="95%" stopColor={CHART_GOLD} stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.10)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={{ stroke: "rgba(255,255,255,0.14)" }}
                    tick={{ fill: "#B7C7C5", fontSize: 11 }}
                    dy={8}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "#B7C7C5", fontSize: 11 }}
                    width={46}
                    domain={[0, (max: number) => Math.max(100, max)]}
                    tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`)}
                  />
                  <Tooltip
                    cursor={{ stroke: "rgba(212,156,47,0.45)", strokeWidth: 1, strokeDasharray: "3 3" }}
                    contentStyle={{
                      background: "#22302F",
                      border: "1px solid rgba(212,156,47,0.4)",
                      borderRadius: 12,
                      fontSize: 12,
                      boxShadow: "0 10px 24px rgba(0,0,0,0.28)",
                      color: "#FFFFFF",
                    }}
                    labelStyle={{ color: "#E5B349", fontWeight: 600 }}
                    itemStyle={{ color: "#FFFFFF" }}
                    formatter={(value: unknown) => [
                      formatPrice(Number(value) || 0, currency),
                      "Revenue",
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke={CHART_GOLD_BRIGHT}
                    strokeWidth={2.5}
                    fill="url(#revenueGoldGradient)"
                    dot={{ r: 3.5, fill: CHART_GOLD_BRIGHT, stroke: "#2B3B3A", strokeWidth: 1.5 }}
                    activeDot={{
                      r: 6,
                      fill: CHART_GOLD_BRIGHT,
                      stroke: "#FFFFFF",
                      strokeWidth: 2,
                    }}
                  />
                </AreaChart>
              ) : (
                <BarChart
                  data={trendPoints}
                  margin={{ top: 12, right: 8, left: -8, bottom: 8 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.10)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={{ stroke: "rgba(255,255,255,0.14)" }}
                    tick={{ fill: "#B7C7C5", fontSize: 11 }}
                    dy={8}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: "#B7C7C5", fontSize: 11 }}
                    width={46}
                    domain={[0, (max: number) => Math.max(100, max)]}
                    tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`)}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.06)" }}
                    contentStyle={{
                      background: "#22302F",
                      border: "1px solid rgba(212,156,47,0.4)",
                      borderRadius: 12,
                      fontSize: 12,
                      boxShadow: "0 10px 24px rgba(0,0,0,0.28)",
                      color: "#FFFFFF",
                    }}
                    labelStyle={{ color: "#E5B349", fontWeight: 600 }}
                    itemStyle={{ color: "#FFFFFF" }}
                    formatter={(value: unknown) => [
                      formatPrice(Number(value) || 0, currency),
                      "Revenue",
                    ]}
                  />
                  <Bar
                    dataKey="revenue"
                    fill={CHART_GOLD}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </Card>

      {/* Course-wise revenue table */}
      <Card className="overflow-hidden rounded-xl border-border bg-card shadow-sm">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 border-b border-border pb-5">
          <div className="min-w-0">
            <CardTitle className="text-base flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                <BookOpen className="h-4 w-4" />
              </span>
              Course-wise Revenue
            </CardTitle>
            <CardDescription className="mt-1.5">
              Per-course enrollment counts and attributable gross sales
            </CardDescription>
          </div>
          <Badge variant="outline" className="text-muted-foreground border-border tabular-nums shrink-0">
            {data.courseRevenue.length} courses
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          {data.courseRevenue.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No published courses yet"
              description="Once you publish courses and learners start enrolling, the breakdown will appear here."
              className="m-4"
            />
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full premium-table">
                <thead className="bg-muted/40">
                  <tr className="border-b border-border">
                    <th className="px-5 py-3 text-start">Course</th>
                    <th className="px-5 py-3 text-start">Type</th>
                    <th className="px-5 py-3 text-end">Price</th>
                    <th className="px-5 py-3 text-end">Enrollments</th>
                    <th className="px-5 py-3 text-end">Gross Sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.courseRevenue.map((row) => (
                    <tr
                      key={row.courseId}
                      className="hover:bg-muted/30 transition-colors duration-200"
                    >
                      <td className="px-5 py-3.5">
                        <p className="text-sm font-medium text-foreground line-clamp-1">
                          {row.title}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        {row.accessType === "FREE" ? (
                          <Badge className="bg-success/15 text-success border-transparent">
                            Free
                          </Badge>
                        ) : (
                          <Badge className="bg-primary/10 text-primary border-transparent">
                            Paid
                          </Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-end text-sm tabular-nums text-foreground">
                        {row.accessType === "FREE"
                          ? "—"
                          : formatPrice(row.price, currency)}
                      </td>
                      <td className="px-5 py-3.5 text-end">
                        <span className="inline-flex items-center gap-1.5 text-sm tabular-nums text-foreground">
                          <Users className="h-3.5 w-3.5 text-primary" />
                          {row.enrollments}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-end text-sm tabular-nums font-semibold text-foreground">
                        {row.grossSales > 0 ? (
                          formatPrice(row.grossSales, currency)
                        ) : (
                          <span className="text-muted-foreground font-normal">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function RevenueStatCard({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  hint?: string;
  tone: "primary" | "soft" | "amber" | "green";
}) {
  const toneClasses = {
    primary: "bg-primary/10 text-primary",
    soft: "bg-secondary text-primary",
    amber: "bg-warning/15 text-warning",
    green: "bg-success/15 text-success",
  };
  return (
    <Card className="h-full group overflow-hidden rounded-xl border-border bg-card p-4 sm:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex flex-col gap-3 min-w-0">
        <div
          className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl ${toneClasses[tone]} transition-transform duration-200 group-hover:scale-105 shrink-0`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="font-heading text-xl sm:text-2xl lg:text-[28px] font-bold text-foreground leading-none tracking-tight tabular-nums">
            {typeof value === "number" ? value.toLocaleString() : value}
          </p>
          <p className="mt-1.5 text-[13px] font-medium text-foreground/90 line-clamp-2 leading-snug">{label}</p>
          {hint && <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-2 leading-snug">{hint}</p>}
        </div>
      </div>
    </Card>
  );
}

function RevenueSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 stagger-children">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="p-5">
            <Skeleton className="h-10 w-10 rounded-lg mb-3" />
            <Skeleton className="h-8 w-24 mb-2" />
            <Skeleton className="h-3 w-28" />
          </Card>
        ))}
      </div>
      <Card className="p-5">
        <Skeleton className="h-5 w-48 mb-4" />
        <Skeleton className="h-72 w-full" />
      </Card>
      <Card className="p-5">
        <Skeleton className="h-5 w-40 mb-4" />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, j) => (
            <Skeleton key={j} className="h-10 w-full" />
          ))}
        </div>
      </Card>
    </div>
  );
}
