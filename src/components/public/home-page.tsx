"use client";

import { useState, useMemo } from "react";
import { useAppStore } from "@/stores/app-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { HoloTiltCard } from "@/components/ui/holo-card";
import GlassFolder, { type FolderFile, type FolderVariant } from "@/components/ui/glass-folder-cards";
import { EmptyState } from "@/components/shared/empty-state";
import { CourseThumbnail } from "@/components/shared/course-thumbnail";
import { UniversityBadge, UniversityLogo } from "@/components/shared/university-badge";
import { ImpactStatsSection } from "@/components/public/impact-stats-section";
import { useApiFetch } from "@/hooks/use-api";
import {
  ArrowRight, BookOpen, Award, Clock, CheckCircle2,
  GraduationCap, Video, FileText, ShieldCheck,
  Building2, PlayCircle, Timer, Trophy, ChevronDown, Handshake
} from "lucide-react";
import { formatPrice, type CoursePublic } from "@/types";
import { useI18n } from "@/lib/i18n/store";

export function HomePage() {
  const { t } = useI18n();
  const navigate = useAppStore((s) => s.navigate);

  const { data: coursesData, loading: coursesLoading } = useApiFetch<{ courses: CoursePublic[] }>(
    "/api/public/courses"
  );
  const { data: uniData } = useApiFetch<{ universities: { id: string; name: string; logo: string | null; description: string | null; courseCount: number }[] }>(
    "/api/public/universities"
  );
  const { data: statsData } = useApiFetch<{
    universities: number;
    courses: number;
    lessons: number;
    students: number;
    certificates: number;
  }>("/api/public/stats");

  const [openFolderId, setOpenFolderId] = useState<string | null>(null);

  const courses = useMemo(() => coursesData?.courses || [], [coursesData?.courses]);
  const featured = courses.slice(0, 6);

  // Use universities from the dedicated API, falling back to course-derived data
  const universities = useMemo(() => {
    if (uniData?.universities && uniData.universities.length > 0) {
      return uniData.universities.slice(0, 6);
    }
    const map = new Map<string, { id: string; name: string; logo?: string | null; courseCount: number }>();
    for (const c of courses) {
      if (!c.university) continue;
      const existing = map.get(c.university.id);
      if (existing) existing.courseCount += 1;
      else map.set(c.university.id, { id: c.university.id, name: c.university.name, logo: c.university.logo ?? null, courseCount: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.courseCount - a.courseCount).slice(0, 6);
  }, [uniData, courses]);

  const universityFolders = useMemo(() => {
    return universities.map((u) => {
      const uniCourses = courses.filter((c) => c.university?.id === u.id);
      const catCounts = new Map<string, { label: string; raw: string; count: number }>();
      for (const c of uniCourses) {
        const raw = (c.category || "").trim();
        const label = raw || t("common.allCategories");
        const key = raw || "__uncategorized__";
        const prev = catCounts.get(key);
        if (prev) prev.count += 1;
        else catCounts.set(key, { label, raw, count: 1 });
      }
      const groups = Array.from(catCounts.values());
      const files: FolderFile[] =
        groups.length > 0
          ? groups.map((g) => ({
              name: g.label,
              meta: `${g.count} ${t("common.courses")}`,
            }))
          : [
              {
                name: t("public.exploreCatalog"),
                meta: `${u.courseCount} ${t("public.coursesPublished")}`,
              },
            ];
      return {
        university: u,
        coursesCount: u.courseCount || uniCourses.length,
        categoriesCount: groups.filter((g) => g.raw !== "").length || groups.length,
        groups,
        files,
      };
    });
  }, [universities, courses, t]);

  return (
    <div>
      {/* ─────────── Hero ─────────── */}
      <section className="relative overflow-hidden border-b border-border bg-[#EDF3F2]">
        {/* Minimal ambient backdrop for open hero space */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div className="bg-dot-subtle absolute inset-0 opacity-75" />
          <div
            className="animate-ambient-drift absolute -top-24 right-[-6%] h-[420px] w-[420px] rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(212,156,47,0.20) 0%, rgba(212,156,47,0.04) 55%, transparent 72%)",
            }}
          />
          <div
            className="animate-ambient-drift absolute -bottom-28 left-[-6%] h-[380px] w-[380px] rounded-full"
            style={{
              animationDelay: "-7s",
              background:
                "radial-gradient(circle, rgba(56,76,75,0.12) 0%, rgba(56,76,75,0.03) 55%, transparent 72%)",
            }}
          />
          <div className="animate-float-slow absolute left-[6%] top-12 hidden h-28 w-28 rounded-full border border-primary/10 lg:block" />
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
            {/* Left column */}
            <div className="space-y-6 animate-fade-in-up">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                {t("public.heroLabel")}
              </p>
              <h1 className="font-heading text-3xl font-bold leading-[1.10] tracking-tight text-foreground sm:text-4xl lg:text-[46px] text-balance">
                {t("public.heroTitleAlt")}
              </h1>
              <p className="text-base text-muted-foreground max-w-xl leading-relaxed md:text-lg">
                {t("public.heroDescAlt")}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  size="lg"
                  onClick={() => navigate(["courses"])}
                  className="group gap-2 h-11 px-6 bg-[#D49C2F] text-[#1C2827] font-semibold hover:bg-[#C48D23] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md whitespace-nowrap rounded-full"
                >
                  {t("common.exploreCourses")}
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl-mirror" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => {
                    const el = document.getElementById("featured-universities");
                    if (el) el.scrollIntoView({ behavior: "smooth" });
                    else navigate(["courses"]);
                  }}
                  className="gap-2 h-11 px-6 border-primary/25 bg-card text-foreground hover:bg-soft-sage transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap rounded-full"
                >
                  <Building2 className="h-4 w-4 text-primary" />
                  {t("public.discoverUniversities")}
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Video className="h-4 w-4 text-accent" /> {t("public.recordedVideoLessons")}
                </span>
                <span className="flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-accent" /> {t("public.verifiableCertificatesShort")}
                </span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-accent" /> {t("public.structuredLearningPaths")}
                </span>
              </div>
            </div>

            {/* Right column — Deep Forest-Slate showcase wrapped in a flexible gradient curve */}
            <div className="relative animate-fade-in-up">
              <div
                aria-hidden="true"
                className="hero-curve-aura pointer-events-none absolute -inset-5 sm:-inset-7"
              />
              <div
                aria-hidden="true"
                className="hero-curve-ribbon pointer-events-none hidden sm:block absolute -inset-3"
              />
              <div className="hero-card-frame">
                <div className="forest-analytics-panel relative rounded-[15px] p-5 sm:p-6 text-white space-y-4">
                {/* Top: institute identity strip */}
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D49C2F]/20 text-[#E5B349] ring-1 ring-[#D49C2F]/35">
                      <GraduationCap className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-heading text-sm font-semibold tracking-tight text-white truncate">
                        {t("public.multiUniversityCatalog")}
                      </p>
                      <p className="text-xs text-[#B7C7C5] truncate">
                        {t("public.browseCoursesAcrossInstitutions")}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#5CC898]">
                    {t("public.live")}
                  </span>
                </div>

                {/* Partner institute quick-links */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {universities.slice(0, 4).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => navigate(["universities", u.id])}
                      className="group flex w-full items-center gap-2 rounded-xl border border-white/15 bg-[#2B3B3A] px-3 py-2 text-start text-xs font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D49C2F] hover:bg-[#324544] hover:text-[#E5B349]"
                    >
                      <UniversityLogo
                        src={u.logo}
                        alt=""
                        className="h-4 w-4 rounded object-cover shrink-0 transition-transform duration-200 group-hover:scale-110"
                        fallback={<Building2 className="h-3.5 w-3.5 text-[#E5B349] shrink-0" />}
                      />
                      <span className="truncate flex-1">{u.name}</span>
                    </button>
                  ))}
                  {universities.length === 0 && (
                    <span className="text-xs text-[#B7C7C5] sm:col-span-2">{t("empty.noUniversities")}</span>
                  )}
                </div>

                {/* Featured course card inside forest panel */}
                {featured[0] && (
                  <button
                    type="button"
                    onClick={() => navigate(["courses"])}
                    className="group w-full text-start rounded-xl border border-white/10 bg-[#2B3B3A]/90 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D49C2F]/60 hover:bg-[#243332] hover:shadow-md"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D49C2F] text-[#1C2827] transition-transform duration-200 group-hover:scale-105">
                        <PlayCircle className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center gap-2 text-xs text-[#B7C7C5]">
                          <span className="font-semibold text-[#E5B349]">
                            {featured[0].accessType === "FREE" ? t("common.free") : formatPrice(featured[0].price, featured[0].currency)}
                          </span>
                          {featured[0].category && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{featured[0].category}</span>
                            </>
                          )}
                        </div>
                        <p className="font-heading text-sm font-semibold tracking-tight text-white line-clamp-1">
                          {featured[0].title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#B7C7C5] line-clamp-1">
                          {featured[0].description || t("courses.noDescription")}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-[#CFE0DE] tabular-nums">
                      <span className="flex items-center gap-1.5">
                        <Video className="h-3.5 w-3.5 text-[#E5B349]" /> {featured[0].videosCount} {t("courses.lessons")}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-[#E5B349]" /> {featured[0].topicsCount} {t("courses.topics")}
                      </span>
                    </div>
                  </button>
                )}

                {/* Bottom: verified certificate preview */}
                <div className="group flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.08]">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2E7D5B]/30 text-[#5CC898] transition-transform duration-200 group-hover:scale-105">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-heading text-sm font-semibold tracking-tight text-white">
                      {t("public.certificateEarnedShort")}
                    </p>
                    <p className="text-xs text-[#B7C7C5]">{t("public.verifiableId")} · {t("public.feature.certificates")}</p>
                  </div>
                  <ShieldCheck className="h-5 w-5 text-[#E5B349] shrink-0 transition-transform duration-200 group-hover:scale-110" />
                </div>
              </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────── Animated Impact Statistics ─────────── */}
      <ImpactStatsSection
        universities={statsData?.universities ?? universities.length}
        courses={statsData?.courses ?? courses.length}
        lessons={statsData?.lessons ?? 0}
        students={statsData?.students ?? 0}
        certificates={statsData?.certificates ?? 0}
      />

      {/* ─────────── Featured Universities ─────────── */}
      <section id="featured-universities" className="mx-auto max-w-7xl px-4 md:px-6 lg:px-8 py-16">
        <div className="mb-8 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              {t("public.featuredUniversities")}
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground md:text-[28px]">
              {t("public.learnFromTrustedInstitutions")}
            </h2>
          </div>
          <Button
            variant="outline"
            onClick={() => navigate(["courses"])}
            className="gap-2 h-9 border-border bg-card hover:bg-soft-sage"
          >
            {t("public.browseAllCourses")}
            <ArrowRight className="h-4 w-4 rtl-mirror" />
          </Button>
        </div>

        {coursesLoading && universities.length === 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="p-5 shadow-sm">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-12 w-12 rounded-lg" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="mt-4 h-3 w-full" />
              </Card>
            ))}
          </div>
        ) : universities.length === 0 ? (
          <Card className="relative overflow-hidden border-dashed p-10 text-center">
            <div aria-hidden="true" className="bg-dot-subtle pointer-events-none absolute inset-0 opacity-60" />
            <div className="relative">
              <div className="animate-float-slow mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-soft-sage text-primary ring-1 ring-border">
                <Building2 className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium text-foreground">{t("empty.noUniversities")}</p>
              <p className="text-xs text-muted-foreground mt-1">{t("empty.noUniversitiesDesc")}</p>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 gap-y-10 pt-2 sm:grid-cols-2 lg:grid-cols-3 justify-items-center">
            {universityFolders.map((entry, idx) => {
              const u = entry.university;
              const metaSummary =
                entry.categoriesCount > 0
                  ? `${entry.categoriesCount} ${t("common.category")} · ${entry.coursesCount} ${t("common.courses")}`
                  : `${entry.coursesCount} ${t("public.coursesPublished")}`;

              const variants: FolderVariant[] = ["sage-gold", "gold", "emerald", "forest"];
              const variant = variants[idx % variants.length];

              return (
                <GlassFolder
                  key={u.id}
                  width={296}
                  label={u.name}
                  meta={metaSummary}
                  variant={variant}
                  art="none"
                  seed={idx * 7 + 3}
                  files={entry.files}
                  action="more"
                  open={openFolderId === u.id}
                  onOpenChange={(isOpen) => setOpenFolderId(isOpen ? u.id : null)}
                  appearDelay={Math.min(idx * 90, 360)}
                  onFileSelect={(file) => {
                    const matched = entry.groups.find((g) => g.label === file.name);
                    setOpenFolderId(null);
                    navigate(["courses"], {
                      university: u.id,
                      ...(matched?.raw ? { category: matched.raw } : {}),
                    });
                  }}
                  menu={[
                    {
                      label: t("common.viewCourses"),
                      onSelect: () => {
                        setOpenFolderId(null);
                        navigate(["courses"], { university: u.id });
                      },
                    },
                    {
                      label: t("admin.viewDetails"),
                      onSelect: () => {
                        setOpenFolderId(null);
                        navigate(["universities", u.id]);
                      },
                    },
                  ]}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* ─────────── Explore Courses ─────────── */}
      <section id="courses" className="border-y border-border bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 md:px-6 lg:px-8 py-16">
          <div className="mb-8 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                {t("common.exploreCourses")}
              </p>
              <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground md:text-[28px]">
                {t("public.startLearningPopular")}
              </h2>
            </div>
            <Button
              variant="outline"
              onClick={() => navigate(["courses"])}
              className="gap-2 h-9 border-border bg-card hover:bg-soft-sage"
            >
              {t("public.viewAllCourses")}
              <ArrowRight className="h-4 w-4 rtl-mirror" />
            </Button>
          </div>

          {coursesLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="overflow-hidden p-0">
                  <Skeleton className="h-44 w-full rounded-none" />
                  <div className="space-y-3 p-5">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-6 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                </Card>
              ))}
            </div>
          ) : featured.length === 0 ? (
            <div className="relative overflow-hidden rounded-xl border border-dashed border-border bg-card/70 p-4">
              <div aria-hidden="true" className="bg-dot-subtle pointer-events-none absolute inset-0 opacity-60" />
              <div className="relative">
                <EmptyState
                  icon={<BookOpen className="h-5 w-5 animate-float-slow" />}
                  title={t("public.noCoursesPublishedYet")}
                  description={t("public.noCoursesPublishedDesc")}
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 stagger-children">
              {featured.map((c) => (
                <CourseCardMini key={c.id} course={c} onOpen={() => navigate(["courses"])} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ─────────── How It Works ─────────── */}
      <section className="relative overflow-hidden mx-auto max-w-7xl px-4 md:px-6 lg:px-8 py-20">
        {/* Ambient open-space accent */}
        <div
          aria-hidden="true"
          className="animate-ambient-drift pointer-events-none absolute left-1/2 top-8 -z-10 h-64 w-[36rem] -translate-x-1/2 rounded-full opacity-50"
          style={{
            background: "radial-gradient(ellipse, rgba(212,156,47,0.10), transparent 70%)",
          }}
        />
        <div className="mb-12 space-y-2 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">{t("public.howItWorks")}</p>
          <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground md:text-[28px]">
            {t("public.threeStepsToCertificate")}
          </h2>
          <p className="mx-auto max-w-2xl text-sm text-muted-foreground md:text-base">
            {t("public.howItWorksDesc")}
          </p>
        </div>
        <div className="relative">
          {/* Subtle animated flow connector across open gap behind step cards */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden md:block absolute left-14 right-14 top-1/2 -z-10 h-px -translate-y-1/2 overflow-hidden bg-border"
          >
            <div className="animate-line-flow h-full w-1/3 bg-gradient-to-r from-transparent via-accent/70 to-transparent" />
          </div>
          <div className="grid gap-5 md:grid-cols-3 stagger-children">
            {[
              { icon: BookOpen, step: "01", title: t("public.stepDiscover"), desc: t("public.stepDiscoverDesc") },
              { icon: ShieldCheck, step: "02", title: t("public.stepChoose"), desc: t("public.stepChooseDesc") },
              { icon: Award, step: "03", title: t("public.stepLearnEarn"), desc: t("public.stepLearnEarnDesc") },
            ].map((s) => (
              <HoloTiltCard
                key={s.step}
                className="group"
                contentClassName="p-6"
                maxTilt={7}
                foil={0.95}
              >
                <div className="absolute end-5 top-5 font-heading text-3xl font-bold tabular-nums text-soft-sage transition-all duration-300 group-hover:scale-105 group-hover:text-accent/25">
                  {s.step}
                </div>
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-soft-sage text-accent transition-all duration-200 group-hover:scale-105 group-hover:bg-primary group-hover:text-primary-foreground">
                  <s.icon className="h-5 w-5" />
                </div>
                <h3 className="font-heading text-base font-semibold tracking-tight text-foreground pe-10">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.desc}</p>
              </HoloTiltCard>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────── Interactive Learning ─────────── */}
      <section className="border-y border-border bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 md:px-6 lg:px-8 py-20">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="space-y-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                {t("public.interactiveLearning")}
              </p>
              <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground md:text-[28px]">
                {t("public.builtForActiveLearning")}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
                {t("public.interactiveLearningDesc")}
              </p>
              <div className="space-y-3 pt-2">
                {[
                  { icon: Video, title: t("public.feature.videoBased"), desc: t("public.feature.videoBasedDesc") },
                  { icon: Timer, title: t("public.feature.timedQuestions"), desc: t("public.feature.timedQuestionsDesc") },
                  { icon: FileText, title: t("public.feature.assignments"), desc: t("public.feature.assignmentsDesc") },
                  { icon: Trophy, title: t("public.feature.certificates"), desc: t("public.feature.certificatesDesc") },
                ].map((f) => (
                  <HoloTiltCard
                    key={f.title}
                    className="group rounded-lg"
                    contentClassName="flex items-start gap-3 p-4"
                    maxTilt={5}
                    foil={0.9}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-soft-sage text-accent transition-all duration-200 group-hover:scale-105 group-hover:bg-primary group-hover:text-primary-foreground">
                      <f.icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-heading text-sm font-semibold tracking-tight text-foreground">
                        {f.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{f.desc}</p>
                    </div>
                  </HoloTiltCard>
                ))}
              </div>
            </div>

            {/* Visual: assessment mockup */}
            <div className="relative">
              <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg hover:border-accent/40">
                <div className="flex items-center justify-between bg-[#384C4B] px-6 py-4 text-white">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D49C2F] text-[#1C2827]">
                      <Timer className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-heading text-sm font-semibold tracking-tight text-white">
                        {t("public.assessmentMockup")}
                      </p>
                      <p className="text-xs text-[#CFE0DE]">{t("public.question2Of5")}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-full bg-[#2B3B3A] px-3 py-1 text-xs font-semibold text-[#E5B349] tabular-nums">
                    <Clock className="h-3 w-3" /> 00:47
                  </div>
                </div>
                <div className="p-6">
                <p className="text-sm font-medium text-foreground">
                  {t("public.contentFunnelQuestion")}
                </p>
                <div className="mt-4 space-y-2">
                  {[
                    { label: t("public.increaseSocialFollowers"), selected: false },
                    { label: t("public.guideProspectsConversion"), selected: true },
                    { label: t("public.reduceAdSpend"), selected: false },
                    { label: t("public.improveEmailDeliverability"), selected: false },
                  ].map((opt) => (
                    <div
                      key={opt.label}
                      className={`flex items-center gap-3 rounded-lg border p-3 text-sm transition-all duration-200 ${
                        opt.selected
                          ? "border-primary bg-soft-sage text-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-border/80 hover:bg-muted/30"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                          opt.selected ? "border-primary bg-primary text-primary-foreground" : "border-border"
                        }`}
                      >
                        {opt.selected && <CheckCircle2 className="h-3 w-3" />}
                      </span>
                      {opt.label}
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                  <span className="text-xs text-muted-foreground">{t("public.autoGradedOnSubmit")}</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                    <ShieldCheck className="h-3.5 w-3.5" /> {t("public.verifiedProgress")}
                  </span>
                </div>
                </div>
              </div>
              <div className="animate-float-slow hidden lg:block absolute -bottom-3 -right-3 -z-10 h-full w-full rounded-2xl border border-[#D49C2F]/25 bg-soft-sage" />
            </div>
          </div>
        </div>
      </section>

      {/* ─────────── Institute Partnership ─────────── */}
      <section className="relative overflow-hidden border-y border-border bg-soft-sage/40">
        <div
          aria-hidden="true"
          className="bg-dot-subtle pointer-events-none absolute inset-0 opacity-45"
        />
        <div className="relative mx-auto max-w-7xl px-4 md:px-6 lg:px-8 py-20">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="space-y-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                {t("public.universityPartnership")}
              </p>
              <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground md:text-[28px]">
                {t("public.bringInstitutionToCourseLearn")}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
                {t("public.partnershipDescAlt")}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  size="lg"
                  onClick={() => navigate(["register"])}
                  className="gap-2 h-11 px-6 bg-[#D49C2F] text-[#1C2827] font-semibold hover:bg-[#C48D23] rounded-full shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <Handshake className="h-4 w-4" />
                  {t("public.becomePartner")}
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => navigate(["about"])}
                  className="h-11 px-6 border-border bg-card hover:bg-soft-sage rounded-full transition-all duration-200 hover:-translate-y-0.5"
                >
                  {t("public.learnMore")}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 stagger-children">
              {[
                { icon: Building2, title: t("public.publishCourses"), desc: t("public.publishCoursesDesc") },
                { icon: Video, title: t("public.deliverLessons"), desc: t("public.deliverLessonsDesc") },
                { icon: FileText, title: t("public.assessLearners"), desc: t("public.assessLearnersDesc") },
                { icon: Award, title: t("public.issueCertificates"), desc: t("public.issueCertificatesDesc") },
              ].map((f) => (
                <HoloTiltCard
                  key={f.title}
                  className="group"
                  contentClassName="p-5"
                  maxTilt={7}
                  foil={0.95}
                >
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-soft-sage text-accent transition-all duration-200 group-hover:scale-105 group-hover:bg-primary group-hover:text-primary-foreground">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-heading text-sm font-semibold tracking-tight text-foreground">
                    {f.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{f.desc}</p>
                </HoloTiltCard>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─────────── FAQ ─────────── */}
      <section className="mx-auto max-w-3xl px-4 md:px-6 lg:px-8 py-20">
        <div className="mb-10 space-y-2 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">{t("public.faqAlt")}</p>
          <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground md:text-[28px]">
            {t("public.faq")}
          </h2>
        </div>
        <div className="space-y-3">
          {[
            {
              q: t("public.faqStarted"),
              a: t("public.faqStartedAns"),
            },
            {
              q: t("public.faqCertificatesVerifiable"),
              a: t("public.faqCertificatesVerifiableAns"),
            },
            {
              q: t("public.faqProgressTracking"),
              a: t("public.faqProgressTrackingAns"),
            },
            {
              q: t("public.faqMultipleUniversities"),
              a: t("public.faqMultipleUniversitiesAns"),
            },
          ].map((item) => (
            <details
              key={item.q}
              className="group landing-card rounded-lg border border-border bg-card p-0 shadow-sm [&[open]]:shadow-md"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
                <span className="font-heading text-sm font-semibold tracking-tight text-foreground">
                  {item.q}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">
                {item.a}
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* ─────────── CTA ─────────── */}
      <section className="hero-gradient text-primary-foreground border-t border-white/10">
        {/* Minimal ambient side rings in spacious dark CTA footer band */}
        <div
          aria-hidden="true"
          className="animate-ring-breathe pointer-events-none hidden md:block absolute -left-16 top-1/2 h-56 w-56 -translate-y-1/2 rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="animate-ambient-drift pointer-events-none hidden md:block absolute -right-12 -bottom-16 h-64 w-64 rounded-full"
          style={{
            background: "radial-gradient(circle, rgba(212,156,47,0.22), transparent 68%)",
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 md:px-6 lg:px-8 py-16 text-center md:py-20">
          <h2 className="font-heading text-2xl font-semibold tracking-tight md:text-[32px] text-balance">
            {t("public.readyToStartJourney")}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#CFE0DE] md:text-base">
            {t("public.ctaCreateAccount")}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button
              size="lg"
              onClick={() => navigate(["register"])}
              className="group gap-2 h-11 px-6 bg-[#D49C2F] text-[#1C2827] font-semibold hover:bg-[#C48D23] rounded-full shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              {t("common.getStarted")}
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl-mirror" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate(["courses"])}
              className="h-11 border-white/25 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white rounded-full transition-all duration-200 hover:-translate-y-0.5"
            >
              {t("public.browseCoursesShort")}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function CourseCardMini({ course, onOpen }: { course: CoursePublic; onOpen: () => void }) {
  const { t } = useI18n();
  return (
    <Card
      className="group landing-card card-elevated cursor-pointer overflow-hidden p-0"
      onClick={onOpen}
    >
      <div className="relative h-44 overflow-hidden bg-muted">
        <CourseThumbnail
          thumbnail={course.thumbnail}
          firstVideoUrl={(course as any).firstVideoUrl}
          firstVideoSource={(course as any).firstVideoSource}
          alt={course.title}
          className="h-full w-full"
          showPlayOverlay
        />
      </div>
      <CardContent className="space-y-2.5 p-5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className={course.accessType === "FREE" ? "font-semibold text-success" : "font-semibold text-accent"}>
            {course.accessType === "FREE" ? t("common.free") : formatPrice(course.price, course.currency)}
          </span>
          {course.category && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{course.category}</span>
            </>
          )}
        </div>
        <h3 className="font-heading text-[15px] font-semibold tracking-tight text-foreground line-clamp-1 transition-colors group-hover:text-primary">
          {course.title}
        </h3>
        {course.university && (
          <UniversityBadge university={course.university} size="xs" />
        )}
        <p className="min-h-[2.5rem] text-sm text-muted-foreground line-clamp-2">
          {course.description || t("courses.noDescription")}
        </p>
        <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground tabular-nums">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" /> {course.topicsCount} {t("courses.topics")}
            </span>
            <span className="flex items-center gap-1.5">
              <Video className="h-3.5 w-3.5" /> {course.videosCount} {t("courses.lessons")}
            </span>
          </div>
          <ArrowRight className="h-3.5 w-3.5 text-accent opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 rtl-mirror" />
        </div>
      </CardContent>
    </Card>
  );
}
