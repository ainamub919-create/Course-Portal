"use client";

import { useEffect } from "react";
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
  Users, BookOpen, Award, CreditCard, FileText, ClipboardList,
  TrendingUp, ArrowRight, UserPlus, PlusCircle,
  CalendarDays, Video, Building2, RefreshCw, CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
} from "recharts";
import {
  DarkForestPerformanceChart,
  InteractiveDonutPanel,
} from "@/components/shared/interactive-charts";

interface OverviewData {
  totalStudents: number;
  totalCourses: number;
  totalFreeCourses: number;
  totalPaidCourses: number;
  totalActiveSubscriptions: number;
  totalExpiredSubscriptions: number;
  totalAssignments: number;
  totalSubmittedAssignments: number;
  totalCertificatesIssued: number;
  totalVideoLessons: number;
  pendingReviews: number;
  totalUniversities: number;
  recentStudents: { id: string; name: string; email: string; createdAt: string }[];
  recentCourses: { id: string; title: string; createdAt: string; isPublished: boolean }[];
  recentSubmissions: {
    id: string;
    studentName: string;
    assignmentTitle: string;
    submittedAt: string;
  }[];
  recentCertificates: {
    id: string;
    studentName: string;
    courseTitle: string;
    issuedAt: string;
  }[];
  coursePerformance: {
    id: string;
    title: string;
    lessons: number;
    topics: number;
    certificates: number;
  }[];
  studentCompletionBuckets: {
    notStarted: number;
    beginner: number;
    intermediate: number;
    advanced: number;
    completed: number;
  };
}

const CHART_GOLD = "#E0AC40";
const CHART_EMERALD = "#5CC298";
const PIE_COLORS = ["#C8D6D4", "#83A8A6", "#384C4B", "#D49C2F", "#2E7D5B"];

export function AdminOverview() {
  const { t } = useI18n();
  const navigate = useAppStore((s) => s.navigate);
  const query = useAppStore((s) => s.query);
  const { data, loading, error, refetch } = useApiFetch<OverviewData>("/api/admin/overview");

  useEffect(() => {
    if (query.action === "new") {
      // Section pages read query.action to auto-open create dialogs
    }
  }, [query.action]);

  const completionData = data
    ? [
        { name: t("common.notStarted"), value: data.studentCompletionBuckets.notStarted, color: PIE_COLORS[0] },
        { name: t("common.beginner"), value: data.studentCompletionBuckets.beginner, color: PIE_COLORS[1] },
        { name: t("common.intermediate"), value: data.studentCompletionBuckets.intermediate, color: PIE_COLORS[2] },
        { name: t("common.advanced"), value: data.studentCompletionBuckets.advanced, color: PIE_COLORS[3] },
        { name: t("common.completed"), value: data.studentCompletionBuckets.completed, color: PIE_COLORS[4] },
      ]
    : [];

  const totalCompletionStudents = completionData.reduce((s, d) => s + d.value, 0);

  const hasCourseBars = Boolean(data && data.coursePerformance.length > 0);
  const baselinePlatformData = data
    ? [
        { title: t("common.universities"), fullName: t("common.universities"), count: data.totalUniversities },
        { title: t("common.courses"), fullName: t("common.courses"), count: data.totalCourses },
        { title: t("common.lessons"), fullName: t("common.lessons"), count: data.totalVideoLessons },
        { title: t("common.students"), fullName: t("common.students"), count: data.totalStudents },
        { title: t("common.assignments"), fullName: t("common.assignments"), count: data.totalAssignments },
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
              {t("dashboard.adminConsole")}
            </p>
            <h2 className="font-heading mt-1 text-2xl font-bold tracking-tight text-white sm:text-[28px]">
              {t("dashboard.welcome")}, {t("dashboard.adminConsole")}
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
          {/* Primary stat cards — 6 KPI cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-6 stagger-children">
            <PremiumStatCard
              icon={<BookOpen className="h-5 w-5" />}
              label={t("dashboard.totalCourses")}
              value={data.totalCourses}
              hint={`${data.totalFreeCourses} ${t("common.free")} · ${data.totalPaidCourses} ${t("common.paid")}`}
              tone="primary"
            />
            <PremiumStatCard
              icon={<Users className="h-5 w-5" />}
              label={t("dashboard.totalStudents")}
              value={data.totalStudents}
              hint={`${data.totalActiveSubscriptions} ${t("common.active")}`}
              tone="soft"
            />
            <PremiumStatCard
              icon={<Video className="h-5 w-5" />}
              label={t("dashboard.totalVideoLessons")}
              value={data.totalVideoLessons}
              hint={t("courses.publishedLessons")}
              tone="primary"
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
              hint={t("certificates.issuedOn")}
              tone="green"
            />
            <PremiumStatCard
              icon={<Building2 className="h-5 w-5" />}
              label={t("dashboard.totalUniversities")}
              value={data.totalUniversities}
              hint={t("common.universities")}
              tone="soft"
            />
          </div>

          {/* Platform Data Summary strip — always visible even with zero data */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryTile
              label={t("common.courses")}
              primary={`${data.totalFreeCourses} ${t("common.free")}`}
              secondary={`${data.totalPaidCourses} ${t("common.paid")}`}
              icon={<BookOpen className="h-4 w-4 text-primary" />}
            />
            <SummaryTile
              label={t("common.subscriptionPlans")}
              primary={`${data.totalActiveSubscriptions} ${t("common.active")}`}
              secondary={`${data.totalExpiredSubscriptions} ${t("common.expired")}`}
              icon={<CreditCard className="h-4 w-4 text-primary" />}
            />
            <SummaryTile
              label={t("common.assignments")}
              primary={`${data.totalAssignments} ${t("common.assignments")}`}
              secondary={`${data.totalSubmittedAssignments} ${t("common.submissions")}`}
              icon={<ClipboardList className="h-4 w-4 text-warning" />}
            />
            <SummaryTile
              label={t("common.certificateManagement")}
              primary={`${data.totalCertificatesIssued} ${t("common.verified")}`}
              secondary={`${data.pendingReviews} ${t("dashboard.pendingReviews")}`}
              icon={<CheckCircle2 className="h-4 w-4 text-success" />}
            />
          </div>

          {/* Interactive Charts Row — Forest-Slate Dark Analytics Panel + Crisp White Interactive Donut */}
          <div className="grid gap-4 lg:grid-cols-5">
            <DarkForestPerformanceChart
              className="lg:col-span-3"
              title={t("dashboard.coursePerformance")}
              subtitle={
                hasCourseBars
                  ? `${t("common.lessons")} & ${t("common.certificateManagement")}`
                  : t("dashboard.snapshot")
              }
              data={
                hasCourseBars
                  ? data.coursePerformance.map((c) => ({
                      ...c,
                      fullName: c.title,
                      title: c.title.length > 16 ? `${c.title.slice(0, 16)}…` : c.title,
                    }))
                  : baselinePlatformData
              }
              xKey="title"
              series={
                hasCourseBars
                  ? [
                      {
                        key: "lessons",
                        label: t("common.lessons"),
                        color: CHART_GOLD,
                        totalHint: data.totalVideoLessons,
                      },
                      {
                        key: "certificates",
                        label: t("common.certificateManagement"),
                        color: CHART_EMERALD,
                        totalHint: data.totalCertificatesIssued,
                      },
                    ]
                  : [
                      {
                        key: "count",
                        label: t("common.overview"),
                        color: CHART_GOLD,
                      },
                    ]
              }
              footerRight={`${data.totalCourses} ${t("common.courses")}`}
              actionLabel={t("common.viewCourses")}
              onAction={() => navigate(["admin", "courses"])}
            />

            <InteractiveDonutPanel
              className="lg:col-span-2"
              title={t("dashboard.studentCompletion")}
              subtitle={
                totalCompletionStudents > 0
                  ? `${totalCompletionStudents.toLocaleString()} ${t("common.students")}`
                  : t("empty.noStudents")
              }
              segments={completionData}
              centerValue={totalCompletionStudents}
              centerLabel={t("common.students")}
              emptyLabel={t("empty.noStudents")}
              legendCols={2}
            />
          </div>

          {/* Recent activity — two columns */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Recent Students */}
            <Card className="card-elevated overflow-hidden border-border bg-card shadow-sm">
              <div className="flex items-center justify-between border-b border-border p-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-heading text-sm font-semibold text-foreground">{t("dashboard.recentStudents")}</h3>
                    <p className="text-xs text-muted-foreground">{t("dashboard.recentActivity")}</p>
                  </div>
                </div>
                <Button variant="ghost" size="sm" className="gap-1 text-xs text-muted-foreground hover:text-primary" onClick={() => navigate(["admin", "students"])}>
                  {t("common.viewAll")} <ArrowRight className="h-3 w-3 rtl-mirror" />
                </Button>
              </div>
              <div className="p-2">
                {data.recentStudents.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">{t("empty.noStudents")}</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {data.recentStudents.slice(0, 5).map((s) => (
                      <li key={s.id} className="flex items-center gap-3 px-3 py-3 transition-colors duration-200 rounded-md hover:bg-muted/40">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-semibold shrink-0">
                          {s.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground truncate">{s.name}</p>
                          <p className="text-xs text-muted-foreground truncate">{s.email}</p>
                        </div>
                        <span className="text-[11px] text-muted-foreground whitespace-nowrap tabular-nums">
                          {formatDateTime(s.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>

            {/* Recent Submissions */}
            <Card className="card-elevated overflow-hidden border-border bg-card shadow-sm">
              <div className="flex items-center justify-between border-b border-border p-5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-warning/15 text-warning">
                    <ClipboardList className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-heading text-sm font-semibold text-foreground">{t("dashboard.recentSubmissions")}</h3>
                    <p className="text-xs text-muted-foreground">{t("common.submissions")}</p>
                  </div>
                </div>
                <Button variant="ghost" size="sm" className="gap-1 text-xs text-muted-foreground hover:text-primary" onClick={() => navigate(["admin", "submissions"])}>
                  {t("common.viewAll")} <ArrowRight className="h-3 w-3 rtl-mirror" />
                </Button>
              </div>
              <div className="p-2">
                {data.recentSubmissions.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">{t("empty.noData")}</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {data.recentSubmissions.slice(0, 5).map((s) => (
                      <li key={s.id} className="flex items-center gap-3 px-3 py-3 transition-colors duration-200 rounded-md hover:bg-muted/40">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground shrink-0">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground truncate">{s.studentName}</p>
                          <p className="text-xs text-muted-foreground truncate">{s.assignmentTitle}</p>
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
          </div>

          {/* Quick actions */}
          <Card className="card-elevated border-dashed border-border bg-card/50 shadow-sm">
            <CardContent className="p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-heading text-sm font-semibold text-foreground">{t("dashboard.quickActions")}</h3>
                    <Badge variant="outline" className="text-[10px] uppercase tracking-wider text-muted-foreground">{t("dashboard.quickActions")}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{t("dashboard.snapshot")}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <QuickActionButton icon={<UserPlus className="h-4 w-4" />} label={t("dashboard.addStudent")} onClick={() => navigate(["admin", "students"], { action: "new" })} />
                  <QuickActionButton icon={<PlusCircle className="h-4 w-4" />} label={t("dashboard.createCourse")} onClick={() => navigate(["admin", "courses"], { action: "new" })} />
                  <QuickActionButton icon={<FileText className="h-4 w-4" />} label={t("dashboard.addMaterial")} onClick={() => navigate(["admin", "materials"], { action: "new" })} />
                  <QuickActionButton icon={<ClipboardList className="h-4 w-4" />} label={t("dashboard.createAssignment")} onClick={() => navigate(["admin", "assignments"], { action: "new" })} />
                  <QuickActionButton icon={<CreditCard className="h-4 w-4" />} label={t("dashboard.createPlan")} onClick={() => navigate(["admin", "plans"], { action: "new" })} />
                </div>
              </div>
            </CardContent>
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
    <Card className="border-border bg-card p-3.5 shadow-sm">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-primary shrink-0">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground truncate">
            {label}
          </p>
          <p className="font-heading text-sm font-semibold text-foreground tabular-nums truncate">
            {primary}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums truncate">{secondary}</p>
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
    <Card className={`group card-glow overflow-hidden border-border bg-card p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${borderClass}`}>
      <div className="flex flex-col gap-3 min-w-0">
        <div className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl icon-gradient ${toneClasses[tone]} transition-transform duration-200 group-hover:scale-105 shrink-0`}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="animate-count font-heading text-xl sm:text-2xl lg:text-[28px] font-bold text-foreground leading-none tracking-tight tabular-nums">
            {value.toLocaleString()}
          </p>
          <p className="mt-1.5 text-[13px] font-medium text-foreground/90 truncate">{label}</p>
          {hint && <p className="mt-0.5 text-[11px] text-muted-foreground truncate">{hint}</p>}
        </div>
      </div>
    </Card>
  );
}

function QuickActionButton({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <Button variant="outline" size="sm" className="h-9 gap-2 border-border bg-card transition-all duration-200 hover:border-primary/40 hover:bg-secondary/60 hover:text-primary" onClick={onClick}>
      <span className="text-primary">{icon}</span>
      {label}
    </Button>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-6 stagger-children">
        {Array.from({ length: 6 }).map((_, i) => (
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
          <Skeleton className="h-[260px] w-full" />
        </Card>
        <Card className="lg:col-span-2 p-5">
          <Skeleton className="h-5 w-40 mb-4" />
          <Skeleton className="h-[220px] w-full" />
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i} className="p-5">
            <Skeleton className="h-5 w-48 mb-4" />
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, j) => (
                <Skeleton key={j} className="h-12 w-full" />
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
