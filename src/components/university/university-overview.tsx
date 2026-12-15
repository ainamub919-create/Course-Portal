"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { useApiFetch } from "@/hooks/use-api";
import { useAppStore } from "@/stores/app-store";
import { useI18n } from "@/lib/i18n/store";
import { formatDateTime } from "@/types";
import {
  BookOpen, Award, ClipboardList, Video, FileText, Inbox,
  TrendingUp, ArrowRight, PlusCircle, CalendarDays, UserCog,
  Users, RefreshCw, BarChart3, CheckCircle2,
} from "lucide-react";
import {
  DarkForestPerformanceChart,
  InteractiveDonutPanel,
} from "@/components/shared/interactive-charts";

interface OverviewData {
  totalCourses: number;
  totalPublishedCourses: number;
  totalDraftCourses?: number;
  totalVideoLessons: number;
  pendingReviews: number;
  totalCertificatesIssued: number;
  totalAssignments: number;
  totalSubmittedAssignments: number;
  totalStudents: number;
  submissionBreakdown?: {
    pending: number;
    reviewed: number;
    passed: number;
    failed: number;
  };
  courseMetrics?: {
    id: string;
    title: string;
    lessons: number;
    assignments: number;
    certificates: number;
    isPublished: boolean;
  }[];
  recentSubmissions: {
    id: string;
    studentName: string;
    studentEmail: string;
    assignmentTitle: string;
    courseTitle: string;
    submittedAt: string;
    status: "SUBMITTED" | "PASSED" | "FAILED" | "REVIEWED";
  }[];
  recentCourses: {
    id: string;
    title: string;
    createdAt: string;
    isPublished: boolean;
  }[];
}

const CHART_FOREST = "#384C4B";
const CHART_TEAL = "#6B908E";
const CHART_SUCCESS = "#2E7D5B";
const CHART_GOLD = "#D49C2F";
const CHART_BRIGHT_GOLD = "#E0AC40";
const CHART_MINT = "#5CC298";
const CHART_LIGHT_TEAL = "#93B5B3";

export function UniversityOverview() {
  const { t } = useI18n();
  const navigate = useAppStore((s) => s.navigate);
  const user = useAppStore((s) => s.user);
  const { data, loading, error, refetch } = useApiFetch<OverviewData>("/api/university/overview");

  const draftCourses = data
    ? (data.totalDraftCourses ?? Math.max(0, data.totalCourses - data.totalPublishedCourses))
    : 0;

  const reviewedCount = data?.submissionBreakdown
    ? data.submissionBreakdown.reviewed +
      data.submissionBreakdown.passed +
      data.submissionBreakdown.failed
    : Math.max(0, (data?.totalSubmittedAssignments ?? 0) - (data?.pendingReviews ?? 0));

  const statusDistribution = data
    ? [
        { name: t("common.published"), value: data.totalPublishedCourses, color: CHART_FOREST },
        { name: t("common.draft"), value: draftCourses, color: CHART_TEAL },
        { name: t("dashboard.pendingReviews"), value: data.submissionBreakdown?.pending ?? data.pendingReviews, color: CHART_GOLD },
        { name: t("common.completed"), value: reviewedCount, color: CHART_SUCCESS },
      ]
    : [];

  const totalDistribution = statusDistribution.reduce((sum, item) => sum + item.value, 0);
  const hasCourseMetrics = Boolean(data?.courseMetrics && data.courseMetrics.length > 0);

  const baselineSummaryData = data
    ? [
        { title: t("common.courses"), fullName: t("common.courses"), count: data.totalCourses },
        { title: t("common.lessons"), fullName: t("common.lessons"), count: data.totalVideoLessons },
        { title: t("common.assignments"), fullName: t("common.assignments"), count: data.totalAssignments },
        { title: t("common.submissions"), fullName: t("common.submissions"), count: data.totalSubmittedAssignments },
        { title: t("common.students"), fullName: t("common.students"), count: data.totalStudents },
        { title: t("common.certificate"), fullName: t("common.certificate"), count: data.totalCertificatesIssued },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="hero-gradient relative overflow-hidden rounded-2xl border border-white/10 p-6 text-white shadow-[0_8px_24px_rgba(43,59,58,0.14)]">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 85% 20%, rgba(212,156,47,0.30), transparent 48%), radial-gradient(circle at 15% 85%, rgba(92,194,152,0.16), transparent 45%)",
          }}
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E5B349]">
              {user?.role === "INSTRUCTOR" ? t("common.instructor") : t("common.university")}
            </p>
            <h2 className="font-heading mt-1 text-2xl font-bold tracking-tight text-white sm:text-[28px]">
              {t("dashboard.welcome")}, {user?.universityName || user?.name || t("common.university")}
            </h2>
            <p className="mt-1.5 text-sm text-[#CFE0DE] max-w-md">
              {t("dashboard.snapshot")}
            </p>
          </div>
          <Badge className="self-start gap-1.5 border-[#D49C2F]/35 bg-[#2B3B3A]/80 px-3.5 py-1.5 text-xs font-medium text-[#E5B349] backdrop-blur">
            <CalendarDays className="h-3.5 w-3.5" />
            {new Date().toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </Badge>
        </div>
      </div>

      {loading ? (
        <OverviewSkeleton />
      ) : error ? (
        <EmptyState
          icon={<TrendingUp className="h-5 w-5" />}
          title={t("common.error")}
          description={error}
          action={
            <Button onClick={refetch} className="gap-2">
              <RefreshCw className="h-4 w-4" /> {t("common.retry")}
            </Button>
          }
        />
      ) : data ? (
        <>
          {/* Primary stat cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 stagger-children">
            <PremiumStatCard
              icon={<BookOpen className="h-5 w-5" />}
              label={t("dashboard.totalCourses")}
              value={data.totalCourses}
              hint={`${data.totalPublishedCourses} ${t("common.published")} · ${draftCourses} ${t("common.draft")}`}
              tone="primary"
            />
            <PremiumStatCard
              icon={<Video className="h-5 w-5" />}
              label={t("dashboard.totalVideoLessons")}
              value={data.totalVideoLessons}
              hint={t("courses.publishedLessons")}
              tone="soft"
            />
            <PremiumStatCard
              icon={<ClipboardList className="h-5 w-5" />}
              label={t("dashboard.pendingReviews")}
              value={data.pendingReviews}
              hint={`${data.totalSubmittedAssignments} ${t("common.submissions")}`}
              tone="amber"
              urgent={data.pendingReviews > 0}
            />
            <PremiumStatCard
              icon={<Award className="h-5 w-5" />}
              label={t("dashboard.certificatesIssued")}
              value={data.totalCertificatesIssued}
              hint={`${data.totalStudents} ${t("dashboard.activeLearners")}`}
              tone="green"
            />
          </div>

          {/* Compact Data Summary Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryTile
              icon={<BookOpen className="h-4 w-4 text-primary" />}
              label={t("common.courses")}
              primary={`${data.totalPublishedCourses} ${t("common.published")}`}
              secondary={`${draftCourses} ${t("common.draft")}`}
            />
            <SummaryTile
              icon={<Users className="h-4 w-4 text-primary" />}
              label={t("dashboard.activeLearners")}
              primary={`${data.totalStudents} ${t("common.students")}`}
              secondary={`${data.totalVideoLessons} ${t("common.lessons")}`}
            />
            <SummaryTile
              icon={<ClipboardList className="h-4 w-4 text-warning" />}
              label={t("common.assignments")}
              primary={`${data.totalAssignments} ${t("common.assignments")}`}
              secondary={`${data.totalSubmittedAssignments} ${t("common.submissions")}`}
            />
            <SummaryTile
              icon={<CheckCircle2 className="h-4 w-4 text-success" />}
              label={t("common.certificateManagement")}
              primary={`${data.totalCertificatesIssued} ${t("common.verified")}`}
              secondary={`${reviewedCount} ${t("common.submissions")}`}
            />
          </div>

          {/* Interactive Analytics Charts Row */}
          <div className="grid gap-4 lg:grid-cols-5">
            <DarkForestPerformanceChart
              className="lg:col-span-3"
              title={t("dashboard.coursePerformance")}
              subtitle={
                hasCourseMetrics
                  ? `${t("common.lessons")}, ${t("common.assignments")} & ${t("common.certificateManagement")}`
                  : t("dashboard.snapshot")
              }
              data={
                hasCourseMetrics
                  ? (data.courseMetrics || []).map((c) => ({
                      ...c,
                      fullName: c.title,
                      title: c.title.length > 16 ? `${c.title.slice(0, 16)}…` : c.title,
                    }))
                  : baselineSummaryData
              }
              xKey="title"
              series={
                hasCourseMetrics
                  ? [
                      {
                        key: "lessons",
                        label: t("common.lessons"),
                        color: CHART_BRIGHT_GOLD,
                        totalHint: data.totalVideoLessons,
                      },
                      {
                        key: "assignments",
                        label: t("common.assignments"),
                        color: CHART_LIGHT_TEAL,
                        totalHint: data.totalAssignments,
                      },
                      {
                        key: "certificates",
                        label: t("common.certificateManagement"),
                        color: CHART_MINT,
                        totalHint: data.totalCertificatesIssued,
                      },
                    ]
                  : [
                      {
                        key: "count",
                        label: t("common.overview"),
                        color: CHART_BRIGHT_GOLD,
                      },
                    ]
              }
              footerRight={`${data.totalCourses} ${t("common.courses")}`}
              actionLabel={t("common.analytics")}
              onAction={() => navigate(["university", "course-analytics"])}
            />

            <InteractiveDonutPanel
              className="lg:col-span-2"
              title={`${t("courses.courseStatus")} & ${t("common.submissions")}`}
              subtitle={
                totalDistribution > 0
                  ? `${totalDistribution.toLocaleString()} ${t("common.results")}`
                  : t("empty.noData")
              }
              segments={statusDistribution}
              centerValue={data.totalCourses}
              centerLabel={t("common.courses")}
              emptyLabel={t("empty.noData")}
              legendCols={2}
            />
          </div>

          {/* Recent activity + quick actions row */}
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Recent submissions */}
            <Card className="overflow-hidden border-border bg-card shadow-sm lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4 sm:p-5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-warning/15 text-warning shrink-0">
                    <Inbox className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-heading text-sm font-semibold text-foreground">
                      {t("dashboard.recentSubmissions")}
                    </h3>
                    <p className="text-xs text-muted-foreground">{t("common.submissions")}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1 text-xs text-muted-foreground hover:text-primary shrink-0"
                  onClick={() => navigate(["university", "submissions"])}
                >
                  {t("common.viewAll")} <ArrowRight className="h-3 w-3 rtl-mirror" />
                </Button>
              </div>
              <div className="p-2">
                {data.recentSubmissions.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">
                    {t("empty.noData")}
                  </p>
                ) : (
                  <ul className="divide-y divide-border max-h-80 overflow-y-auto scrollbar-thin">
                    {data.recentSubmissions.slice(0, 6).map((s) => (
                      <li
                        key={s.id}
                        className="flex items-center gap-3 px-3 py-3 transition-colors duration-200 rounded-md hover:bg-muted/40"
                      >
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground shrink-0">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground truncate">
                            {s.studentName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {s.assignmentTitle} · {s.courseTitle}
                          </p>
                        </div>
                        <span className="text-[11px] text-muted-foreground whitespace-nowrap tabular-nums">
                          {formatDateTime(s.submittedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>

            {/* Quick actions card */}
            <Card className="border-dashed border-border bg-card/50 shadow-sm">
              <CardContent className="p-5">
                <h3 className="font-heading text-sm font-semibold text-foreground">
                  {t("dashboard.quickActions")}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5 mb-4">
                  {t("dashboard.snapshot")}
                </p>
                <div className="flex flex-col gap-2">
                  <QuickActionButton
                    icon={<PlusCircle className="h-4 w-4" />}
                    label={t("dashboard.createCourse")}
                    onClick={() => navigate(["university", "courses"], { action: "new" })}
                  />
                  <QuickActionButton
                    icon={<FileText className="h-4 w-4" />}
                    label={t("dashboard.addMaterial")}
                    onClick={() => navigate(["university", "materials"], { action: "new" })}
                  />
                  <QuickActionButton
                    icon={<ClipboardList className="h-4 w-4" />}
                    label={t("dashboard.createAssignment")}
                    onClick={() => navigate(["university", "assignments"], { action: "new" })}
                  />
                  <QuickActionButton
                    icon={<Inbox className="h-4 w-4" />}
                    label={t("common.submissions")}
                    onClick={() => navigate(["university", "submissions"])}
                  />
                  {user?.role === "UNIVERSITY" && (
                    <QuickActionButton
                      icon={<UserCog className="h-4 w-4" />}
                      label={t("common.instructors")}
                      onClick={() => navigate(["university", "instructors"])}
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Recent courses */}
          <Card className="overflow-hidden border-border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4 sm:p-5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading text-sm font-semibold text-foreground">
                    {t("dashboard.recentCourses")}
                  </h3>
                  <p className="text-xs text-muted-foreground">{t("dashboard.recentCourses")}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="gap-1 text-xs text-muted-foreground hover:text-primary shrink-0"
                onClick={() => navigate(["university", "courses"])}
              >
                {t("common.viewAll")} <ArrowRight className="h-3 w-3 rtl-mirror" />
              </Button>
            </div>
            <div className="p-2">
              {data.recentCourses.length === 0 ? (
                <EmptyState
                  className="m-4"
                  icon={<BookOpen className="h-5 w-5" />}
                  title={t("empty.noCourses")}
                  description={t("empty.noCoursesDesc")}
                  action={
                    <Button
                      onClick={() => navigate(["university", "courses"], { action: "new" })}
                      className="gap-2"
                    >
                      <PlusCircle className="h-4 w-4" /> {t("dashboard.createCourse")}
                    </Button>
                  }
                />
              ) : (
                <ul className="divide-y divide-border">
                  {data.recentCourses.slice(0, 5).map((c) => (
                    <li
                      key={c.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-3 transition-colors duration-200 rounded-md hover:bg-muted/40"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                          <BookOpen className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground line-clamp-1">{c.title}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {formatDateTime(c.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2 ps-12 sm:ps-0 shrink-0">
                        {c.isPublished ? (
                          <Badge className="bg-success/15 text-success">{t("common.published")}</Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            {t("common.draft")}
                          </Badge>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 gap-1 text-xs"
                          onClick={() => navigate(["university", "courses", c.id])}
                        >
                          {t("common.manage")} <ArrowRight className="h-3 w-3 rtl-mirror" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function SummaryTile({
  icon,
  label,
  primary,
  secondary,
}: {
  icon: React.ReactNode;
  label: string;
  primary: string;
  secondary: string;
}) {
  return (
    <Card className="h-full border-border bg-card p-3.5 shadow-sm">
      <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-primary shrink-0 mt-0.5">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground line-clamp-2 leading-snug">
            {label}
          </p>
          <p className="font-heading text-sm font-semibold text-foreground tabular-nums mt-0.5 leading-snug break-words">
            {primary}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums line-clamp-2 leading-snug">{secondary}</p>
        </div>
      </div>
    </Card>
  );
}

function PremiumStatCard({
  icon,
  label,
  value,
  hint,
  tone,
  urgent,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint?: string;
  tone: "primary" | "soft" | "amber" | "green";
  urgent?: boolean;
}) {
  const toneClasses = {
    primary: "bg-primary/10 text-primary",
    soft: "bg-secondary text-primary",
    amber: "bg-warning/15 text-warning",
    green: "bg-success/15 text-success",
  };
  const borderClass = urgent ? "ring-1 ring-warning/30" : "";

  return (
    <Card
      className={`h-full group card-glow overflow-hidden border-border bg-card p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${borderClass}`}
    >
      <div className="flex flex-col gap-3 min-w-0">
        <div
          className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl icon-gradient ${toneClasses[tone]} transition-transform duration-200 group-hover:scale-105 shrink-0`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="animate-count font-heading text-xl sm:text-2xl lg:text-[28px] font-bold text-foreground leading-none tracking-tight tabular-nums">
            {value.toLocaleString()}
          </p>
          <p className="mt-1.5 text-[13px] font-medium text-foreground/90 line-clamp-2 leading-snug">{label}</p>
          {hint && <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-2 leading-snug">{hint}</p>}
        </div>
      </div>
    </Card>
  );
}

function QuickActionButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="hover-lift h-9 w-full justify-start gap-2 border-border bg-card transition-all duration-200 hover:border-primary/30 hover:bg-secondary/50"
      onClick={onClick}
    >
      <span className="text-primary">{icon}</span>
      {label}
    </Button>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 stagger-children">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="p-5">
            <Skeleton className="h-10 w-10 rounded-lg mb-3" />
            <Skeleton className="h-8 w-16 mb-2" />
            <Skeleton className="h-3 w-24" />
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3 p-5">
          <Skeleton className="h-5 w-40 mb-4" />
          <Skeleton className="h-[250px] w-full" />
        </Card>
        <Card className="lg:col-span-2 p-5">
          <Skeleton className="h-5 w-40 mb-4" />
          <Skeleton className="h-[215px] w-full" />
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 p-5">
          <Skeleton className="h-5 w-48 mb-4" />
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, j) => (
              <Skeleton key={j} className="h-12 w-full" />
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <Skeleton className="h-5 w-40 mb-4" />
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, j) => (
              <Skeleton key={j} className="h-9 w-full" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
