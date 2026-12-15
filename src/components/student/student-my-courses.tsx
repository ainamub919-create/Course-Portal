"use client";

import { useMemo, useState } from "react";
import { useAppStore } from "@/stores/app-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { UniversityBadge, type UniversityRef } from "@/components/shared/university-badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useApiFetch, apiPost, markApiCacheUrlStale } from "@/hooks/use-api";
import { toast } from "@/hooks/use-toast";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { CourseThumbnail } from "@/components/shared/course-thumbnail";
import {
  Search, BookOpen, Video, PlayCircle, CheckCircle2,
  ArrowRight, X, Building2, SlidersHorizontal, Signal,
  Lock, ShoppingBag, Unlock, Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPrice } from "@/types";
import { useI18n } from "@/lib/i18n/store";

interface CourseItem {
  id: string;
  title: string;
  description: string | null;
  thumbnail: string | null;
  category: string | null;
  accessType: "FREE" | "PAID";
  price: number;
  currency: string;
  hasAccess: boolean;
  isPurchased: boolean;
  purchasedAt?: string | null;
  availabilityMode?: "ALWAYS" | "SCHEDULED" | "LIMITED";
  startDate?: string | null;
  endDate?: string | null;
  enrollmentOpen?: boolean;
  canEnroll?: boolean;
  canAccessContent?: boolean;
  statusTag?: "OPEN" | "UPCOMING" | "ENDED" | "ENROLLMENT_CLOSED";
  lockReason?: string | null;
  level?: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  university?: UniversityRef | null;
  topicsCount: number;
  videosCount: number;
  completedVideos: number;
  completedTopics: number;
  percent: number;
  lastWatchedVideoId: string | null;
  lastWatchedVideoTitle: string | null;
  createdAt?: string;
  popularity?: number;
}

interface CoursesData {
  courses: CourseItem[];
  totalCount?: number;
  accessedCount?: number;
  universities?: UniversityRef[];
}

const LEVEL_LABELS = (t: (k: any) => string): Record<NonNullable<CourseItem["level"]>, string> => ({
  BEGINNER: t("common.beginner"),
  INTERMEDIATE: t("common.intermediate"),
  ADVANCED: t("common.advanced"),
});

const LEVEL_BADGE_CLASS: Record<NonNullable<CourseItem["level"]>, string> = {
  BEGINNER: "bg-success/15 text-success border-transparent",
  INTERMEDIATE: "bg-warning/15 text-warning border-transparent",
  ADVANCED: "bg-destructive/10 text-destructive border-transparent",
};

function durationBucket(topicsCount: number): "short" | "medium" | "long" {
  if (topicsCount >= 8) return "long";
  if (topicsCount >= 4) return "medium";
  return "short";
}

export function StudentMyCourses({ mode = "all" }: { mode?: "all" | "accessed" }) {
  const { t } = useI18n();
  const navigate = useAppStore((s) => s.navigate);
  const routeQuery = useAppStore((s) => s.query);
  const endpoint =
    mode === "accessed" ? "/api/student/courses?scope=accessed" : "/api/student/courses";
  const { data, loading, error, refetch } = useApiFetch<CoursesData>(endpoint);

  const [querySearch, setQuerySearch] = useState("");
  const [category, setCategory] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [levelFilter, setLevelFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [durationFilter, setDurationFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [universityFilter, setUniversityFilter] = useState<string>(
    routeQuery?.university || "all"
  );

  const [purchaseTarget, setPurchaseTarget] = useState<CourseItem | null>(null);
  const [purchasing, setPurchasing] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    (data?.courses || []).forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return Array.from(set).sort();
  }, [data]);

  const universities = data?.universities || [];

  const filtered = useMemo(() => {
    const q = querySearch.trim().toLowerCase();
    const list = (data?.courses || []).filter((c) => {
      if (mode === "accessed" && !c.hasAccess) return false;
      if (q) {
        const hay = (c.title + " " + (c.description || "") + " " + (c.category || "")).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (category !== "all" && c.category !== category) return false;
      if (universityFilter !== "all") {
        if (!c.university || c.university.id !== universityFilter) return false;
      }
      if (statusFilter === "in-progress") {
        if (!(c.hasAccess && c.completedVideos > 0 && c.percent < 100)) return false;
      } else if (statusFilter === "completed") {
        if (!(c.hasAccess && c.percent === 100 && c.videosCount > 0)) return false;
      } else if (statusFilter === "not-started") {
        if (!c.hasAccess || c.completedVideos > 0) return false;
      }
      if (levelFilter !== "all" && c.level !== levelFilter) return false;
      if (typeFilter !== "all" && c.accessType !== typeFilter) return false;
      if (durationFilter !== "all" && durationBucket(c.topicsCount) !== durationFilter) return false;
      return true;
    });

    if (sort === "alphabetical") {
      list.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }));
    } else if (sort === "popular") {
      list.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
    }
    return list;
  }, [data, mode, querySearch, category, statusFilter, universityFilter, levelFilter, typeFilter, durationFilter, sort]);

  const activeUniversity = useMemo(() => {
    if (universityFilter === "all") return null;
    const found = universities.find((u) => u.id === universityFilter);
    return found || null;
  }, [universityFilter, universities]);

  function clearUniversityFilter() {
    setUniversityFilter("all");
    if (routeQuery?.university) {
      navigate(["student", mode === "accessed" ? "accessed" : "courses"]);
    }
  }

  function clearAllFilters() {
    setQuerySearch("");
    setCategory("all");
    setStatusFilter("all");
    setLevelFilter("all");
    setTypeFilter("all");
    setDurationFilter("all");
    setSort("newest");
    setUniversityFilter("all");
    if (routeQuery?.university) {
      navigate(["student", mode === "accessed" ? "accessed" : "courses"]);
    }
  }

  async function confirmPurchase() {
    if (!purchaseTarget) return;
    setPurchasing(true);
    try {
      await apiPost(`/api/student/courses/${purchaseTarget.id}/purchase`, {});
      markApiCacheUrlStale("/api/student/courses");
      markApiCacheUrlStale("/api/student/courses?scope=accessed");
      markApiCacheUrlStale("/api/student/overview");
      markApiCacheUrlStale("/api/student/assignments");
      toast({
        title: t("courses.purchaseSuccess"),
        description: `${purchaseTarget.title} — ${t("courses.courseUnlockedDesc")}`,
      });
      setPurchaseTarget(null);
      refetch();
    } catch {
      /* toast shown by apiPost */
    } finally {
      setPurchasing(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full rounded-xl" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-80 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={<BookOpen className="h-5 w-5" />}
        title={t("myCourses.couldntLoadCourses")}
        description={error}
        action={<Button onClick={() => refetch()}>{t("common.retry")}</Button>}
      />
    );
  }

  const totalCourses = data?.courses.length || 0;
  const accessedCount = data?.accessedCount ?? (data?.courses.filter((c) => c.hasAccess).length || 0);
  const hasActiveFilters =
    querySearch !== "" ||
    category !== "all" ||
    statusFilter !== "all" ||
    universityFilter !== "all" ||
    levelFilter !== "all" ||
    typeFilter !== "all" ||
    durationFilter !== "all" ||
    sort !== "newest";

  return (
    <div className="space-y-6">
      {/* Mode Context Banner */}
      <Card className="border-border bg-gradient-to-br from-soft-sage/70 to-card shadow-sm">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-heading text-base font-semibold text-foreground">
              {mode === "accessed" ? t("nav.accessedCourses") : t("nav.allCourses")}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {mode === "accessed"
                ? t("courses.accessedCoursesDesc")
                : t("courses.allCoursesDesc")}
            </p>
          </div>
          {mode === "all" ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(["student", "accessed"])}
              className="gap-1.5 shrink-0"
            >
              <Unlock className="h-3.5 w-3.5 text-success" />
              {t("nav.accessedCourses")} ({accessedCount})
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(["student", "courses"])}
              className="gap-1.5 shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              {t("nav.allCourses")}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Active university filter banner */}
      {activeUniversity && (
        <Card className="border-accent/30 bg-gradient-to-br from-soft-sage to-card shadow-sm">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent shrink-0 ring-1 ring-accent/20">
                <Building2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  {t("myCourses.showingCoursesFrom")} {activeUniversity.name}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("myCourses.filteredTo").replace("{count}", String(filtered.length))}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={clearUniversityFilter}
              className="gap-1.5 shrink-0"
            >
              <X className="h-3.5 w-3.5" /> {t("myCourses.clearUniversityFilter")}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Faceted filters toolbar */}
      <Card className="p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
          <div className="relative">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={querySearch}
              onChange={(e) => setQuerySearch(e.target.value)}
              placeholder={t("myCourses.searchCourses")}
              className="ps-9 h-10"
              aria-label={t("myCourses.searchCourses")}
            />
          </div>
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="md:w-48 w-full h-10" aria-label={t("myCourses.sortCourses")}>
              <SlidersHorizontal className="h-4 w-4 text-muted-foreground me-1.5 shrink-0" />
              <SelectValue placeholder={t("myCourses.sortBy")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">{t("myCourses.newest")}</SelectItem>
              <SelectItem value="popular">{t("myCourses.mostPopular")}</SelectItem>
              <SelectItem value="alphabetical">{t("myCourses.aToZ")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="mt-3 grid gap-2.5 sm:gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 md:items-center">
          <Select value={universityFilter} onValueChange={setUniversityFilter}>
            <SelectTrigger className="w-full h-10" aria-label={t("courses.filterByUniversity")}>
              <Building2 className="h-4 w-4 text-muted-foreground me-1.5 shrink-0" />
              <SelectValue placeholder={t("common.allUniversities")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.allUniversities")}</SelectItem>
              {universities.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-full h-10" aria-label={t("myCourses.filterByCategory")}>
              <SelectValue placeholder={t("common.allCategories")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.allCategories")}</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={levelFilter} onValueChange={setLevelFilter}>
            <SelectTrigger className="w-full h-10" aria-label={t("myCourses.filterByLevel")}>
              <Signal className="h-4 w-4 text-muted-foreground me-1.5 shrink-0" />
              <SelectValue placeholder={t("common.allLevels")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.allLevels")}</SelectItem>
              <SelectItem value="BEGINNER">{t("common.beginner")}</SelectItem>
              <SelectItem value="INTERMEDIATE">{t("common.intermediate")}</SelectItem>
              <SelectItem value="ADVANCED">{t("common.advanced")}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full h-10" aria-label={t("myCourses.filterByType")}>
              <SelectValue placeholder={t("common.allTypes")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.allTypes")}</SelectItem>
              <SelectItem value="FREE">{t("common.free")}</SelectItem>
              <SelectItem value="PAID">{t("common.paid")}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={durationFilter} onValueChange={setDurationFilter}>
            <SelectTrigger className="w-full h-10" aria-label={t("myCourses.filterByDuration")}>
              <SelectValue placeholder={t("myCourses.allDurations")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("myCourses.allDurations")}</SelectItem>
              <SelectItem value="short">{t("myCourses.shortDuration")}</SelectItem>
              <SelectItem value="medium">{t("myCourses.mediumDuration")}</SelectItem>
              <SelectItem value="long">{t("myCourses.longDuration")}</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full h-10" aria-label={t("myCourses.filterByStatus")}>
              <SelectValue placeholder={t("myCourses.allStatus")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("myCourses.allStatus")}</SelectItem>
              <SelectItem value="not-started">{t("myCourses.notStarted")}</SelectItem>
              <SelectItem value="in-progress">{t("myCourses.inProgress")}</SelectItem>
              <SelectItem value="completed">{t("common.completed")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-border pt-3">
            <p className="text-xs text-muted-foreground">
              {t("myCourses.activeFilters")}{" "}
              <span className="font-medium text-foreground">
                {[
                  universityFilter !== "all" ? t("common.university") : null,
                  category !== "all" ? t("common.category") : null,
                  levelFilter !== "all" ? t("common.level") : null,
                  typeFilter !== "all" ? t("common.type") : null,
                  durationFilter !== "all" ? t("common.duration") : null,
                  statusFilter !== "all" ? t("common.status") : null,
                  sort !== "newest" ? t("common.sortBy") : null,
                  querySearch !== "" ? t("common.search") : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </p>
            <Button variant="ghost" size="sm" onClick={clearAllFilters} className="h-7 gap-1 text-muted-foreground self-start sm:self-auto">
              <X className="h-3 w-3" /> {t("myCourses.clearAll")}
            </Button>
          </div>
        )}
      </Card>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {t("myCourses.showingOfAccessible").replace("{count}", String(filtered.length)).replace("{total}", String(totalCourses))}
        </p>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={
            totalCourses === 0
              ? mode === "accessed"
                ? t("courses.noAccessedCoursesYet")
                : t("myCourses.noCoursesAvailable")
              : t("myCourses.noCoursesMatchFilters")
          }
          description={
            totalCourses === 0
              ? mode === "accessed"
                ? t("courses.noAccessedCoursesDesc")
                : t("courses.browseCatalogDesc")
              : t("courses.tryAdjusting")
          }
          action={
            totalCourses === 0 && mode === "accessed" ? (
              <Button onClick={() => navigate(["student", "courses"])} className="gap-2 shadow-sm">
                {t("nav.allCourses")} <ArrowRight className="h-4 w-4 rtl-mirror" />
              </Button>
            ) : hasActiveFilters ? (
              <Button variant="outline" onClick={clearAllFilters}>
                {t("myCourses.clearFilters")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <CourseCard
              key={c.id}
              course={c}
              onOpen={() => {
                if (c.hasAccess) {
                  navigate(["student", "learn", c.id]);
                } else if (c.canEnroll !== false) {
                  setPurchaseTarget(c);
                } else {
                  toast({
                    title: c.statusTag === "UPCOMING" ? "Course Not Open Yet" : c.statusTag === "ENDED" ? "Course Ended" : "Enrollment Closed",
                    description: c.lockReason || "Enrollment is currently unavailable for this course.",
                    variant: "destructive",
                  });
                }
              }}
            />
          ))}
        </div>
      )}

      {/* Purchase Confirmation Dialog */}
      <Dialog
        open={!!purchaseTarget}
        onOpenChange={(open) => {
          if (!open && !purchasing) setPurchaseTarget(null);
        }}
      >
        <DialogContent className="animate-scale-in w-[95vw] max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-semibold flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-accent" />
              {t("courses.purchaseCourse")}
            </DialogTitle>
            <DialogDescription>
              {t("courses.purchaseConfirmDesc")}
            </DialogDescription>
          </DialogHeader>

          {purchaseTarget && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-muted ring-1 ring-border">
                  <CourseThumbnail
                    thumbnail={purchaseTarget.thumbnail}
                    alt={purchaseTarget.title}
                    className="h-full w-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="font-heading text-sm font-semibold text-foreground line-clamp-2">
                    {purchaseTarget.title}
                  </h4>
                  {purchaseTarget.university && (
                    <div className="mt-1">
                      <UniversityBadge university={purchaseTarget.university} size="xs" />
                    </div>
                  )}
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {purchaseTarget.topicsCount} {t("courses.topics")} · {purchaseTarget.videosCount} {t("courses.lessons")}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-soft-sage/50 px-4 py-3">
                <span className="text-sm font-medium text-foreground">{t("courses.coursePrice")}</span>
                <span className="font-heading text-xl font-bold text-primary tabular-nums">
                  {formatPrice(purchaseTarget.price, purchaseTarget.currency)}
                </span>
              </div>
              {purchaseTarget.canEnroll === false && (
                <div className="rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-warning flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>{purchaseTarget.lockReason || "Enrollment is currently closed for this course."}</span>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={purchasing}
              onClick={() => setPurchaseTarget(null)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              disabled={purchasing || purchaseTarget?.canEnroll === false}
              onClick={confirmPurchase}
              className="gap-2 bg-[#D49C2F] text-[#1C2827] font-semibold hover:bg-[#C48D23]"
            >
              {purchasing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("courses.purchasing")}
                </>
              ) : (
                <>
                  <ShoppingBag className="h-4 w-4" />
                  {t("courses.confirmPurchase")}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CourseCard({ course, onOpen }: { course: CourseItem; onOpen: () => void }) {
  const { t } = useI18n();
  const isFree = course.accessType === "FREE" || course.price <= 0;
  const hasAccess = course.hasAccess;
  const enrollmentClosed = !hasAccess && course.canEnroll === false;
  const started = hasAccess && course.completedVideos > 0;
  const completed = hasAccess && course.videosCount > 0 && course.percent === 100;

  const closedLabel =
    course.statusTag === "UPCOMING"
      ? "Upcoming"
      : course.statusTag === "ENDED"
      ? "Ended"
      : "Enrollment Closed";

  return (
    <Card
      className={cn(
        "group card-glow flex flex-col overflow-hidden p-0 transition-all duration-200",
        enrollmentClosed
          ? "opacity-90 cursor-not-allowed"
          : "cursor-pointer hover:shadow-md hover:-translate-y-1",
        hasAccess ? "hover:border-accent/40" : "hover:border-primary/40"
      )}
      onClick={onOpen}
    >
      {/* Thumbnail */}
      <div className="relative h-44 overflow-hidden bg-muted shrink-0">
        <CourseThumbnail
          thumbnail={course.thumbnail}
          firstVideoUrl={(course as any).firstVideoUrl}
          firstVideoSource={(course as any).firstVideoSource}
          alt={course.title}
          className={cn("h-full w-full", !hasAccess && "opacity-90")}
          showPlayOverlay={hasAccess}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
        <div className="absolute top-2.5 start-2.5">
          <Badge
            className={
              isFree
                ? "bg-success/90 text-white border-transparent backdrop-blur-sm"
                : "bg-[#D49C2F] text-[#1C2827] font-semibold border-transparent shadow-sm"
            }
          >
            {isFree ? t("common.free") : formatPrice(course.price, course.currency)}
          </Badge>
        </div>

        <div className="absolute top-2.5 end-2.5">
          {completed ? (
            <Badge className="bg-success text-success-foreground border-transparent shadow-sm">
              <CheckCircle2 className="h-3 w-3" /> {t("common.completed")}
            </Badge>
          ) : enrollmentClosed ? (
            <Badge className="bg-black/75 text-white border-white/15 backdrop-blur-sm gap-1">
              <Lock className="h-3 w-3 text-[#E5B349]" /> {closedLabel}
            </Badge>
          ) : !hasAccess ? (
            <Badge className="bg-black/70 text-white border-white/15 backdrop-blur-sm gap-1">
              <Lock className="h-3 w-3 text-[#E5B349]" /> {t("common.locked")}
            </Badge>
          ) : course.isPurchased ? (
            <Badge className="bg-primary/90 text-primary-foreground border-transparent backdrop-blur-sm gap-1">
              <Unlock className="h-3 w-3" /> {t("courses.purchased")}
            </Badge>
          ) : null}
        </div>

        {/* Hover overlay */}
        {!enrollmentClosed && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/15 transition-colors duration-200">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 shadow-lg scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100 transition-all duration-200">
              {hasAccess ? (
                <PlayCircle className="h-6 w-6 text-primary" />
              ) : (
                <Lock className="h-5 w-5 text-[#B37E18]" />
              )}
            </div>
          </div>
        )}
      </div>

      <CardContent className="p-4 sm:p-5 flex-1 flex flex-col gap-3">
        <div className="space-y-1.5">
          {(course.level || course.category) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {course.level && (
                <Badge className={cn("text-[10px] px-1.5 py-0 h-5", LEVEL_BADGE_CLASS[course.level])}>
                  {LEVEL_LABELS(t)[course.level]}
                </Badge>
              )}
              {course.category && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 border-border/70 text-muted-foreground">
                  {course.category}
                </Badge>
              )}
            </div>
          )}
          <h3 className="font-heading text-base font-semibold text-foreground line-clamp-1 group-hover:text-accent transition-colors">
            {course.title}
          </h3>
          {course.university && (
            <UniversityBadge university={course.university} size="xs" />
          )}
          <p className="text-sm text-muted-foreground line-clamp-2 mt-1 min-h-[2.5rem]">
            {course.description || t("courses.noDescription")}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <BookOpen className="h-3 w-3 text-accent" /> {course.topicsCount} {t("courses.topics")}
          </span>
          <span className="flex items-center gap-1.5">
            <Video className="h-3 w-3 text-accent" /> {course.videosCount} {t("courses.lessons")}
          </span>
        </div>

        {hasAccess ? (
          <div>
            <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
              <span className={started ? "" : "font-medium"}>{started ? t("student.progress") : t("common.notStarted")}</span>
              <span className="font-medium text-foreground">{course.percent}%</span>
            </div>
            <Progress
              value={course.percent}
              className={`h-1.5 bg-muted ${completed ? "[&_[data-slot=progress-indicator]]:bg-success" : "[&_[data-slot=progress-indicator]]:bg-accent"}`}
            />
          </div>
        ) : (
          <div className="rounded-lg border border-border/80 bg-muted/40 px-3 py-2 text-xs text-muted-foreground flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#B37E18] shrink-0" />
            <span className="truncate">
              {enrollmentClosed
                ? course.lockReason || "Enrollment is currently closed"
                : t("courses.purchaseToUnlock")}
            </span>
          </div>
        )}

        <div className="mt-auto space-y-3">
          {hasAccess ? (
            <Button
              size="sm"
              variant={started ? "default" : "outline"}
              className="w-full gap-2 h-9 shadow-sm"
            >
              {started ? (
                <>
                  <PlayCircle className="h-4 w-4" /> {t("common.continueLearning")}
                </>
              ) : (
                <>
                  <PlayCircle className="h-4 w-4" /> {t("common.startLearning")}
                </>
              )}
            </Button>
          ) : enrollmentClosed ? (
            <Button
              size="sm"
              variant="outline"
              disabled
              className="w-full gap-2 h-9"
            >
              <Lock className="h-4 w-4" /> {closedLabel}
            </Button>
          ) : (
            <Button
              size="sm"
              className="w-full gap-2 h-9 shadow-sm bg-[#D49C2F] text-[#1C2827] font-semibold hover:bg-[#C48D23]"
            >
              <ShoppingBag className="h-4 w-4" /> {t("courses.buyCourse")} · {formatPrice(course.price, course.currency)}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
