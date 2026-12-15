"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { useApiFetch } from "@/hooks/use-api";
import { formatDate } from "@/types";
import { DarkForestPerformanceChart } from "@/components/shared/interactive-charts";
import {
  BookOpen, Users, Award, TrendingUp, Activity, BarChart3, RefreshCw,
} from "lucide-react";

interface OverviewData {
  totalPublishedCourses: number;
  totalEnrolledStudents: number;
  totalCompletions: number;
  activeLearners: number;
  avgCompletionRate: number;
  enrollmentTrend: { date: string; count: number }[];
  coursePerformance: {
    id: string;
    title: string;
    enrolled: number;
    completed: number;
    inProgress: number;
    avgCompletion: number;
    createdAt: string;
    isPublished: boolean;
  }[];
}

export function UniversityCourseAnalytics() {
  const { data, loading, error, refetch } = useApiFetch<OverviewData>(
    "/api/university/analytics/overview"
  );

  if (loading) return <AnalyticsSkeleton />;
  if (error) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-5 w-5" />}
        title="Couldn't load analytics"
        description={error}
        action={
          <Button onClick={refetch} className="gap-2">
            <RefreshCw className="h-4 w-4" /> Retry
          </Button>
        }
      />
    );
  }
  if (!data) return null;

  const rawTrend = data.enrollmentTrend.map((t) => ({
    ...t,
    label: formatDateShort(t.date),
  }));

  const trendData =
    rawTrend.length > 0
      ? rawTrend
      : buildEmptyTrendDays(7);

  const comparisonData =
    data.coursePerformance.length > 0
      ? data.coursePerformance.slice(0, 8).map((c) => ({
          name: c.title.length > 18 ? c.title.slice(0, 18) + "…" : c.title,
          fullName: c.title,
          Enrolled: c.enrolled,
          Completed: c.completed,
          "In Progress": c.inProgress,
        }))
      : [
          {
            name: "No Courses Yet",
            Enrolled: data.totalEnrolledStudents,
            Completed: data.totalCompletions,
            "In Progress": data.activeLearners,
          },
        ];

  const totalTrendEnrollments = data.enrollmentTrend.reduce((s, t) => s + t.count, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="hero-gradient relative overflow-hidden rounded-xl border border-primary/20 p-5 text-primary-foreground shadow-sm">
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "radial-gradient(circle at 15% 50%, rgba(212,156,47,0.34), transparent 55%), radial-gradient(circle at 85% 15%, rgba(255,255,255,0.12), transparent 45%), radial-gradient(circle at 70% 90%, rgba(46,125,91,0.30), transparent 50%)",
          }}
        />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E5B349]">
              Course Analytics
            </p>
            <h2 className="font-heading mt-1 text-xl font-bold tracking-tight text-primary-foreground sm:text-2xl">
              Teaching Performance Overview
            </h2>
            <p className="mt-1 text-sm text-primary-foreground/80 max-w-md">
              Enrollment trends, completion rates and per-course performance for your institute.
            </p>
          </div>
          <Badge className="self-start border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white backdrop-blur tabular-nums">
            {totalTrendEnrollments} recent enrollments
          </Badge>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 xl:grid-cols-5 stagger-children">
        <StatCard
          icon={<BookOpen className="h-4 w-4" />}
          label="Published Courses"
          value={data.totalPublishedCourses}
          tone="primary"
        />
        <StatCard
          icon={<Users className="h-4 w-4" />}
          label="Enrolled Students"
          value={data.totalEnrolledStudents}
          tone="soft"
        />
        <StatCard
          icon={<Award className="h-4 w-4" />}
          label="Completions"
          value={data.totalCompletions}
          tone="success"
          hint="certificates issued"
        />
        <StatCard
          icon={<Activity className="h-4 w-4" />}
          label="Active Learners"
          value={data.activeLearners}
          tone="warning"
          hint="last 7 days"
        />
        <StatCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="Avg Completion"
          value={`${data.avgCompletionRate}%`}
          tone="primary"
        />
      </div>

      {/* Interactive Trend + Course Comparison */}
      <div className="grid gap-4 lg:grid-cols-2">
        <DarkForestPerformanceChart
          title="Enrollment Trend"
          subtitle="New learners per day · last 30 days"
          data={trendData}
          xKey="label"
          series={[
            {
              key: "count",
              label: "Enrollments",
              color: "#D49C2F",
              totalHint: totalTrendEnrollments,
            },
          ]}
          height={260}
        />

        <DarkForestPerformanceChart
          title="Course Comparison"
          subtitle="Enrolled vs completed vs in-progress"
          data={comparisonData}
          xKey="name"
          series={[
            {
              key: "Enrolled",
              label: "Enrolled",
              color: "#D49C2F",
              totalHint: data.totalEnrolledStudents,
            },
            {
              key: "Completed",
              label: "Completed",
              color: "#5CC898",
              totalHint: data.totalCompletions,
            },
            {
              key: "In Progress",
              label: "In Progress",
              color: "#CFE0DE",
              totalHint: data.activeLearners,
            },
          ]}
          height={260}
        />
      </div>

      {/* Course performance table */}
      <Card className="rounded-xl border-border bg-card shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-border p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-success/15 text-success">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-heading text-sm font-semibold text-foreground">
                Course Performance
              </h3>
              <p className="text-xs text-muted-foreground">Per-course enrollment & completion breakdown</p>
            </div>
          </div>
        </div>
        {data.coursePerformance.length === 0 ? (
          <EmptyState
            className="m-4"
            icon={<BookOpen className="h-5 w-5" />}
            title="No courses yet"
            description="Create and publish courses to see performance metrics here."
          />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Course</TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">Enrolled</TableHead>
                  <TableHead className="hidden text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:table-cell">Completed</TableHead>
                  <TableHead className="hidden text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:table-cell">In Progress</TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Avg Completion</TableHead>
                  <TableHead className="hidden text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground md:table-cell">Published</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.coursePerformance.map((c) => (
                  <TableRow key={c.id} className="hover:bg-secondary/40">
                    <TableCell>
                      <div className="min-w-0 max-w-[260px]">
                        <p className="font-medium text-foreground truncate">{c.title}</p>
                        <p className="text-[11px] text-muted-foreground">Created {formatDate(c.createdAt)}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium text-foreground tabular-nums">{c.enrolled}</TableCell>
                    <TableCell className="hidden sm:table-cell text-right tabular-nums">
                      <span className="text-success font-medium">{c.completed}</span>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-right tabular-nums text-muted-foreground">{c.inProgress}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 w-32">
                        <Progress value={c.avgCompletion} className="h-1.5" />
                        <span className="text-xs font-medium text-foreground tabular-nums">{c.avgCompletion}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-right">
                      {c.isPublished ? (
                        <Badge className="bg-success/15 text-success">Published</Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">Draft</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}

function formatDateShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function buildEmptyTrendDays(days: number) {
  const out: { label: string; count: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push({
      label: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      count: 0,
    });
  }
  return out;
}

function StatCard({
  icon,
  label,
  value,
  hint,
  tone = "primary",
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  hint?: string;
  tone?: "primary" | "soft" | "success" | "warning";
}) {
  const tones: Record<string, string> = {
    primary: "bg-primary/10 text-primary",
    soft: "bg-secondary text-primary",
    success: "bg-success/15 text-success",
    warning: "bg-warning/15 text-warning",
  };
  return (
    <Card className="h-full group overflow-hidden rounded-xl border-border bg-card p-3.5 sm:p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md min-w-0">
      <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${tones[tone]} transition-transform group-hover:scale-105 shrink-0`}>
        {icon}
      </div>
      <p className="font-heading text-xl sm:text-2xl font-bold text-foreground leading-none tracking-tight mt-3 tabular-nums">
        {value}
      </p>
      <p className="text-[12px] font-medium text-foreground/90 mt-1.5 line-clamp-2 leading-snug">{label}</p>
      {hint && <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-snug">{hint}</p>}
    </Card>
  );
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="p-4">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <Skeleton className="h-7 w-16 mt-3" />
            <Skeleton className="h-3 w-24 mt-2" />
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <Skeleton className="h-5 w-40 mb-4" />
          <Skeleton className="h-[260px] w-full" />
        </Card>
        <Card className="p-5">
          <Skeleton className="h-5 w-40 mb-4" />
          <Skeleton className="h-[260px] w-full" />
        </Card>
      </div>
      <Card className="p-5">
        <Skeleton className="h-5 w-40 mb-4" />
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </Card>
    </div>
  );
}
