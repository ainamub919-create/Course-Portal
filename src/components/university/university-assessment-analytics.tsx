"use client";

import { useMemo } from "react";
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
import {
  DarkForestPerformanceChart,
  InteractiveDonutPanel,
} from "@/components/shared/interactive-charts";
import {
  ClipboardList, Repeat, TrendingUp, CheckCircle2, XCircle,
  BarChart3, Award, RefreshCw,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Cell,
} from "recharts";

interface AssessmentsData {
  totalAssessments: number;
  totalAttempts: number;
  avgScore: number;
  passRate: number;
  failRate: number;
  passedCount: number;
  retakeCount: number;
  assessmentDetails: {
    videoId: string;
    videoTitle: string;
    courseTitle: string;
    questionCount: number;
    participants: number;
    avgScore: number;
    highScore: number;
    lowScore: number;
    passRate: number;
    attempts: number;
  }[];
}

const CHART_PRIMARY = "#384C4B";
const CHART_SOFT = "#8FA6A3";
const CHART_SUCCESS = "#2E7D5B";
const CHART_WARNING = "#D49C2F";
const CHART_GRID = "#DCE5E4";
const CHART_AXIS = "#5D6F6D";
const CHART_HOVER = "#E3ECEB";

const SCORE_BUCKETS = [
  { label: "0-20", min: 0, max: 20 },
  { label: "21-40", min: 21, max: 40 },
  { label: "41-60", min: 41, max: 60 },
  { label: "61-80", min: 61, max: 80 },
  { label: "81-100", min: 81, max: 100 },
];

export function UniversityAssessmentAnalytics() {
  const { data, loading, error, refetch } = useApiFetch<AssessmentsData>(
    "/api/university/analytics/assessments"
  );

  const distribution = useMemo(() => {
    if (!data) return SCORE_BUCKETS.map((b) => ({ label: b.label, count: 0 }));
    return SCORE_BUCKETS.map((b) => ({
      label: b.label,
      count: data.assessmentDetails.filter((d) => d.avgScore >= b.min && d.avgScore <= b.max).length,
    }));
  }, [data]);

  const passFailData = useMemo(() => {
    if (!data) return [];
    const failed = Math.max(0, data.totalAssessments - data.passedCount);
    return [
      { name: "Passed", value: data.passedCount, color: CHART_SUCCESS },
      { name: "Failed", value: failed, color: CHART_WARNING },
    ];
  }, [data]);

  const comparisonData = useMemo(() => {
    if (!data || data.assessmentDetails.length === 0) {
      return [
        {
          name: "No Assessments Yet",
          "Avg Score": 0,
          "High Score": 0,
          "Low Score": 0,
        },
      ];
    }
    return data.assessmentDetails.slice(0, 10).map((a) => ({
      name: a.videoTitle.length > 16 ? a.videoTitle.slice(0, 16) + "…" : a.videoTitle,
      fullName: a.videoTitle,
      "Avg Score": a.avgScore,
      "High Score": a.highScore,
      "Low Score": a.lowScore,
    }));
  }, [data]);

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
        <div className="relative">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E5B349]">
            Assessment Analytics
          </p>
          <h2 className="font-heading mt-1 text-xl font-bold tracking-tight text-primary-foreground sm:text-2xl">
            Quiz & Test Performance
          </h2>
          <p className="mt-1 text-sm text-primary-foreground/80 max-w-md">
            Track assessment attempts, scores, pass rates and identify which quizzes need attention.
          </p>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 stagger-children">
        <StatCard
          icon={<ClipboardList className="h-4 w-4" />}
          label="Total Assessments"
          value={data.totalAssessments}
          tone="primary"
          hint={`${data.assessmentDetails.length} quizzes`}
        />
        <StatCard
          icon={<Repeat className="h-4 w-4" />}
          label="Total Attempts"
          value={data.totalAttempts}
          tone="soft"
          hint={`${data.retakeCount} retakes`}
        />
        <StatCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="Avg Score"
          value={`${data.avgScore}%`}
          tone="success"
        />
        <StatCard
          icon={<CheckCircle2 className="h-4 w-4" />}
          label="Pass Rate"
          value={`${data.passRate}%`}
          tone="warning"
          hint={`${data.passedCount} passed`}
        />
      </div>

      {/* Distribution + interactive donut */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Score distribution bar chart */}
        <Card className="rounded-2xl border-border bg-card shadow-sm overflow-hidden lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4 sm:p-5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-heading text-sm font-semibold text-foreground">
                  Score Distribution
                </h3>
                <p className="text-xs text-muted-foreground">Quizzes bucketed by average score</p>
              </div>
            </div>
            <Badge variant="outline" className="text-xs tabular-nums shrink-0">
              avg {data.avgScore}%
            </Badge>
          </div>
          <div className="p-3 sm:p-4">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={distribution} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: CHART_AXIS }}
                  tickLine={false}
                  axisLine={{ stroke: CHART_GRID }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: CHART_AXIS }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                  allowDecimals={false}
                  domain={[0, (max: number) => Math.max(4, max)]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#22302F",
                    borderRadius: 12,
                    border: "1px solid rgba(212,156,47,0.4)",
                    fontSize: 12,
                    color: "#FFFFFF",
                    boxShadow: "0 10px 24px rgba(43,59,58,0.22)",
                  }}
                  labelStyle={{ color: "#E5B349", fontWeight: 600 }}
                  itemStyle={{ color: "#FFFFFF" }}
                  cursor={{ fill: CHART_HOVER }}
                />
                <Bar dataKey="count" name="Quizzes" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {distribution.map((entry, idx) => {
                    const bucket = SCORE_BUCKETS[idx];
                    const color =
                      bucket.min >= 81
                        ? CHART_SUCCESS
                        : bucket.min >= 61
                          ? CHART_PRIMARY
                          : bucket.min >= 41
                            ? CHART_SOFT
                            : CHART_WARNING;
                    return <Cell key={entry.label} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Interactive Pass/Fail Donut */}
        <InteractiveDonutPanel
          title="Pass / Fail"
          subtitle="Click a slice or legend item to focus"
          segments={passFailData}
          centerValue={`${data.passRate}%`}
          centerLabel="pass rate"
          emptyLabel="No attempts"
          legendCols={2}
        />
      </div>

      {/* Interactive Score comparison per assessment */}
      <DarkForestPerformanceChart
        title="Per-Assessment Score Range"
        subtitle="Avg, high, and low score percentages per quiz — toggle Bars or Trend"
        data={comparisonData}
        xKey="name"
        valueSuffix="%"
        yDomainMax={100}
        series={[
          { key: "Low Score", label: "Low Score", color: "#D49C2F" },
          { key: "Avg Score", label: "Avg Score", color: "#CFE0DE" },
          { key: "High Score", label: "High Score", color: "#5CC898" },
        ]}
        height={265}
      />

      {/* Assessment performance table */}
      <Card className="rounded-xl border-border bg-card shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-border p-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-heading text-sm font-semibold text-foreground">
                Assessment Performance
              </h3>
              <p className="text-xs text-muted-foreground">Detailed results per quiz</p>
            </div>
          </div>
        </div>
        {data.assessmentDetails.length === 0 ? (
          <EmptyState
            className="m-4"
            icon={<ClipboardList className="h-5 w-5" />}
            title="No assessments yet"
            description="Add quiz questions to your videos to see assessment analytics here."
          />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Assessment</TableHead>
                  <TableHead className="hidden text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:table-cell">Course</TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">Participants</TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">Avg</TableHead>
                  <TableHead className="hidden text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground md:table-cell">High</TableHead>
                  <TableHead className="hidden text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground md:table-cell">Low</TableHead>
                  <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Pass Rate</TableHead>
                  <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">Attempts</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.assessmentDetails.map((a) => (
                  <TableRow key={a.videoId} className="hover:bg-secondary/40">
                    <TableCell>
                      <div className="min-w-0 max-w-[240px]">
                        <p className="font-medium text-foreground truncate">{a.videoTitle}</p>
                        <p className="text-[11px] text-muted-foreground">{a.questionCount} questions</p>
                      </div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-sm text-foreground/80 truncate max-w-[200px]">
                      {a.courseTitle}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium text-foreground">{a.participants}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      <ScorePill score={a.avgScore} />
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-right tabular-nums text-success font-medium">{a.highScore}%</TableCell>
                    <TableCell className="hidden md:table-cell text-right tabular-nums text-warning font-medium">{a.lowScore}%</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 w-28">
                        <Progress value={a.passRate} className="h-1.5" />
                        <span className="text-xs font-medium text-foreground tabular-nums">{a.passRate}%</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{a.attempts}</TableCell>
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

function ScorePill({ score }: { score: number }) {
  const cls =
    score >= 70
      ? "bg-success/15 text-success"
      : score >= 50
        ? "bg-warning/15 text-warning"
        : "bg-destructive/10 text-destructive";
  const Icon = score >= 70 ? CheckCircle2 : XCircle;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ${cls}`}>
      <Icon className="h-3 w-3" />
      {score}%
    </span>
  );
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="p-4">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <Skeleton className="h-7 w-16 mt-3" />
            <Skeleton className="h-3 w-24 mt-2" />
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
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
