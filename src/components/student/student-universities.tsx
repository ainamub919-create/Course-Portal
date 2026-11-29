"use client";

import { useMemo, useState } from "react";
import { useAppStore } from "@/stores/app-store";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { UniversityLogo } from "@/components/shared/university-badge";
import { useApiFetch } from "@/hooks/use-api";
import {
  Building2, BookOpen, Search, ArrowRight, GraduationCap, RefreshCw,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/store";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface UniversityListItem {
  id: string;
  name: string;
  logo: string | null;
  description: string | null;
  level1Id?: string | null;
  level1Name?: string | null;
  level2Id?: string | null;
  level2Name?: string | null;
  courseCount: number;
}

interface LearningResourceGroup {
  id: string;
  name: string;
  level2: { id: string; name: string; level1Id: string }[];
}

interface UniversitiesData {
  universities: UniversityListItem[];
  learningResources?: LearningResourceGroup[];
}

export function StudentUniversities() {
  const { t } = useI18n();
  const navigate = useAppStore((s) => s.navigate);
  const { data, loading, error, refetch } = useApiFetch<UniversitiesData>(
    "/api/public/universities"
  );
  const [q, setQ] = useState("");
  const [level1Filter, setLevel1Filter] = useState<string>("all");
  const [level2Filter, setLevel2Filter] = useState<string>("all");

  const universities = useMemo(() => data?.universities || [], [data?.universities]);
  const level1Groups = useMemo(() => data?.learningResources || [], [data?.learningResources]);
  const level2Options = useMemo(() => {
    if (level1Filter === "all") {
      return level1Groups.flatMap((g) => g.level2);
    }
    return level1Groups.find((g) => g.id === level1Filter)?.level2 || [];
  }, [level1Groups, level1Filter]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return universities.filter((u) => {
      if (level1Filter !== "all" && u.level1Id !== level1Filter) return false;
      if (level2Filter !== "all" && u.level2Id !== level2Filter) return false;
      if (query) {
        const hay = `${u.name} ${u.description || ""} ${u.level1Name || ""} ${u.level2Name || ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [universities, q, level1Filter, level2Filter]);

  const totalCourses = useMemo(
    () => universities.reduce((sum, u) => sum + u.courseCount, 0),
    [universities]
  );

  function openUniversity(universityId: string) {
    navigate(["student", "courses"], { university: universityId });
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-10 w-full max-w-md rounded-md" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={<Building2 className="h-5 w-5" />}
        title={t("universities.couldntLoad")}
        description={error}
        action={
          <Button onClick={refetch} className="gap-2">
            <RefreshCw className="h-4 w-4" /> {t("common.retry")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="hero-gradient relative overflow-hidden border-primary/20 shadow-sm">
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full opacity-55"
          style={{ background: "radial-gradient(circle, rgba(212,156,47,0.36), transparent 70%)" }}
        />
        <CardContent className="relative p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="text-primary-foreground">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/95 backdrop-blur-sm mb-3">
              <Building2 className="h-3.5 w-3.5 text-[#E5B349]" />
              <span>{t("universities.partnerUniversities")}</span>
            </div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">
              {t("universities.browseByUniversity")}
            </h1>
            <p className="text-white/80 mt-2 max-w-xl text-sm md:text-base">
              {t("universities.browseByDesc")}
            </p>
          </div>
          <div className="flex gap-6 self-start md:self-center">
            <div className="text-center">
              <p className="font-heading text-3xl font-bold text-[#E5B349] leading-none tabular-nums">
                {universities.length}
              </p>
              <p className="text-xs text-white/75 mt-1">{t("universities.universitiesShort")}</p>
            </div>
            <div className="text-center">
              <p className="font-heading text-3xl font-bold text-white leading-none tabular-nums">
                {totalCourses}
              </p>
              <p className="text-xs text-white/75 mt-1">{t("universities.publishedCourses")}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Search & Learning Resource Level Filters */}
      <Card className="p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("universities.searchPlaceholder")}
              className="ps-9 h-10"
              aria-label={t("universities.searchAria")}
            />
          </div>
          {level1Groups.length > 0 && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center shrink-0">
              <Select
                value={level1Filter}
                onValueChange={(val) => {
                  setLevel1Filter(val);
                  setLevel2Filter("all");
                }}
              >
                <SelectTrigger className="h-10 w-full sm:w-48">
                  <SelectValue placeholder={t("admin.allSectors")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("admin.allSectors")}</SelectItem>
                  {level1Groups.map((l1) => (
                    <SelectItem key={l1.id} value={l1.id}>
                      {l1.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {level2Options.length > 0 && (
                <Select value={level2Filter} onValueChange={setLevel2Filter}>
                  <SelectTrigger className="h-10 w-full sm:w-48">
                    <SelectValue placeholder={t("admin.allCategories")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("admin.allCategories")}</SelectItem>
                    {level2Options.map((l2) => (
                      <SelectItem key={l2.id} value={l2.id}>
                        {l2.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
        </div>
      </Card>

      <p className="text-sm text-muted-foreground">
        {t("universities.showingOf").replace("{count}", String(filtered.length)).replace("{total}", String(universities.length))}
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title={universities.length === 0 ? t("universities.noUniversitiesYet") : t("universities.noMatchesFound")}
          description={
            universities.length === 0
              ? t("universities.willAppearHere")
              : t("universities.tryAdjusting")
          }
          action={
            universities.length > 0 ? (
              <Button
                variant="outline"
                onClick={() => {
                  setQ("");
                  setLevel1Filter("all");
                  setLevel2Filter("all");
                }}
              >
                {t("universities.clearSearch")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((u) => (
            <UniversityCard
              key={u.id}
              university={u}
              onOpen={() => openUniversity(u.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function UniversityCard({
  university,
  onOpen,
}: {
  university: UniversityListItem;
  onOpen: () => void;
}) {
  const { t } = useI18n();
  return (
    <Card
      className="group flex flex-col overflow-hidden p-0 cursor-pointer shadow-sm transition-all duration-200 hover:shadow-md hover:-translate-y-1 hover:border-accent/40"
      onClick={onOpen}
    >
      <div className="relative flex h-28 items-center justify-center bg-gradient-to-br from-soft-sage via-card to-accent/[0.06]">
        <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: "radial-gradient(circle at 30% 30%, rgba(212,156,47,0.16), transparent 62%)" }} />
        <UniversityLogo
          src={university.logo}
          alt={`${university.name} logo`}
          className="relative h-16 w-16 rounded-xl object-cover bg-white ring-1 ring-border shadow-sm transition-transform duration-200 group-hover:scale-105"
          fallback={
            <div className="relative flex h-16 w-16 items-center justify-center rounded-xl bg-primary text-primary-foreground ring-1 ring-primary/30 shadow-sm transition-transform duration-200 group-hover:scale-105">
              <GraduationCap className="h-8 w-8" />
            </div>
          }
        />
      </div>
      <CardContent className="flex flex-1 flex-col gap-3 p-5">
        <div>
          {(university.level1Name || university.level2Name) && (
            <p className="text-xs text-muted-foreground mb-1 truncate">
              {[university.level1Name, university.level2Name].filter(Boolean).join(" · ")}
            </p>
          )}
          <h3 className="font-heading text-base font-semibold text-foreground line-clamp-1 group-hover:text-accent transition-colors">
            {university.name}
          </h3>
          <p className="text-sm text-muted-foreground line-clamp-3 mt-1 min-h-[3.75rem]">
            {university.description || t("courses.noDescription")}
          </p>
        </div>
        <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
          <Badge className="bg-soft-sage text-primary border-transparent">
            <BookOpen className="h-3 w-3" />
            {t("universities.coursesCount").replace("{count}", String(university.courseCount))}
          </Badge>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
            {t("universities.viewCourses")}
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 rtl-mirror" />
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
