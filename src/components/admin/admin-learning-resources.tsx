"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { SafeImage } from "@/components/shared/safe-image";
import { UniversityLogo } from "@/components/shared/university-badge";
import { useApiFetch, apiPost, apiUpload } from "@/hooks/use-api";
import { useAppStore } from "@/stores/app-store";
import { useI18n } from "@/lib/i18n/store";
import { toast } from "@/hooks/use-toast";
import { formatDate } from "@/types";
import { cn } from "@/lib/utils";
import {
  Building2,
  FolderTree,
  Layers,
  GraduationCap,
  BookOpen,
  Search,
  Plus,
  Pencil,
  Trash2,
  Eye,
  Mail,
  Calendar,
  Upload,
  ChevronRight,
  RefreshCw,
  X,
} from "lucide-react";

// ─── Types ──────────────────────────────────────────────────────────────
interface Level2Item {
  id: string;
  level1Id: string;
  level1Name: string;
  name: string;
  description: string | null;
  displayOrder: number;
  createdAt: string;
  instituteCount: number;
}

interface Level1Item {
  id: string;
  name: string;
  description: string | null;
  displayOrder: number;
  createdAt: string;
  level2Count: number;
  instituteCount: number;
  level2: Level2Item[];
}

interface InstituteRow {
  id: string;
  name: string;
  logo: string | null;
  description: string | null;
  email: string;
  level1Id: string | null;
  level1Name: string | null;
  level2Id: string | null;
  level2Name: string | null;
  courseCount: number;
  createdAt: string;
}

interface LearningResourcesResponse {
  level1: Level1Item[];
  level2: Level2Item[];
  institutes: InstituteRow[];
  summary: {
    totalLevel1: number;
    totalLevel2: number;
    totalInstitutes: number;
    totalCourses: number;
    unassignedInstitutes: number;
  };
}

type DeleteTarget =
  | { kind: "level1"; item: Level1Item }
  | { kind: "level2"; item: Level2Item }
  | { kind: "institute"; item: InstituteRow }
  | null;

// ─── Main Component ─────────────────────────────────────────────────────
export function AdminLearningResources() {
  const { t } = useI18n();
  const query = useAppStore((s) => s.query);
  const navigate = useAppStore((s) => s.navigate);

  const { data, loading, error, refetch } =
    useApiFetch<LearningResourcesResponse>("/api/admin/learning-resources");

  const [selectedLevel1Id, setSelectedLevel1Id] = useState<string | null>(null);
  const [selectedLevel2Id, setSelectedLevel2Id] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // Dialog state
  const [level1DialogOpen, setLevel1DialogOpen] = useState(false);
  const [editLevel1, setEditLevel1] = useState<Level1Item | null>(null);

  const [level2DialogOpen, setLevel2DialogOpen] = useState(false);
  const [editLevel2, setEditLevel2] = useState<Level2Item | null>(null);

  const [instituteDialogOpen, setInstituteDialogOpen] = useState(false);
  const [editInstitute, setEditInstitute] = useState<InstituteRow | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [deleting, setDeleting] = useState(false);

  // Query param triggers (e.g. ?action=new or ?action=edit&id=...)
  const [lastQueryKey, setLastQueryKey] = useState<string>("");
  const currentQueryKey = `${query.action || ""}:${query.id || ""}`;
  if (currentQueryKey !== lastQueryKey) {
    setLastQueryKey(currentQueryKey);
    if (query.action === "new") {
      setEditInstitute(null);
      setInstituteDialogOpen(true);
    } else if (query.action === "edit" && query.id && data?.institutes) {
      const match = data.institutes.find((u) => u.id === query.id);
      if (match) {
        setEditInstitute(match);
        setInstituteDialogOpen(true);
      }
    }
  }

  useEffect(() => {
    if (query.action === "edit" && query.id && data?.institutes && !editInstitute) {
      const match = data.institutes.find((u) => u.id === query.id);
      if (match) {
        setEditInstitute(match);
        setInstituteDialogOpen(true);
      }
    }
  }, [query.action, query.id, data?.institutes, editInstitute]);

  const level1List = useMemo(() => data?.level1 || [], [data?.level1]);
  const level2List = useMemo(() => data?.level2 || [], [data?.level2]);
  const institutesList = useMemo(() => data?.institutes || [], [data?.institutes]);

  // Keep selections valid if items are deleted
  const activeLevel1 = useMemo(
    () => level1List.find((l1) => l1.id === selectedLevel1Id) || null,
    [level1List, selectedLevel1Id]
  );

  const visibleLevel2 = useMemo(() => {
    if (!activeLevel1) return level2List;
    return level2List.filter((l2) => l2.level1Id === activeLevel1.id);
  }, [level2List, activeLevel1]);

  const activeLevel2 = useMemo(
    () => visibleLevel2.find((l2) => l2.id === selectedLevel2Id) || null,
    [visibleLevel2, selectedLevel2Id]
  );

  const visibleInstitutes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return institutesList.filter((inst) => {
      if (activeLevel1 && inst.level1Id !== activeLevel1.id) return false;
      if (activeLevel2 && inst.level2Id !== activeLevel2.id) return false;
      if (q) {
        const hay = `${inst.name} ${inst.email} ${inst.level1Name || ""} ${inst.level2Name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [institutesList, activeLevel1, activeLevel2, search]);

  function selectLevel1(id: string | null) {
    setSelectedLevel1Id(id);
    setSelectedLevel2Id(null);
  }

  function selectLevel2(item: Level2Item | null) {
    if (!item) {
      setSelectedLevel2Id(null);
      return;
    }
    setSelectedLevel1Id(item.level1Id);
    setSelectedLevel2Id(item.id);
  }

  function openAddLevel2() {
    if (level1List.length === 0) {
      toast({
        title: t("admin.noLevel1Yet"),
        description: t("admin.noLevel1Desc"),
        variant: "destructive",
      });
      setEditLevel1(null);
      setLevel1DialogOpen(true);
      return;
    }
    setEditLevel2(null);
    setLevel2DialogOpen(true);
  }

  function openAddInstitute() {
    if (level1List.length === 0 || level2List.length === 0) {
      toast({
        title: t("admin.learningResources"),
        description: t("admin.createLevelsFirst"),
        variant: "destructive",
      });
      if (level1List.length === 0) {
        setEditLevel1(null);
        setLevel1DialogOpen(true);
      } else {
        setEditLevel2(null);
        setLevel2DialogOpen(true);
      }
      return;
    }
    setEditInstitute(null);
    setInstituteDialogOpen(true);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === "level1") {
        await apiPost(
          `/api/admin/learning-resources/level1/${deleteTarget.item.id}`,
          null,
          { method: "DELETE" }
        );
        if (selectedLevel1Id === deleteTarget.item.id) {
          setSelectedLevel1Id(null);
          setSelectedLevel2Id(null);
        }
      } else if (deleteTarget.kind === "level2") {
        await apiPost(
          `/api/admin/learning-resources/level2/${deleteTarget.item.id}`,
          null,
          { method: "DELETE" }
        );
        if (selectedLevel2Id === deleteTarget.item.id) {
          setSelectedLevel2Id(null);
        }
      } else {
        await apiPost(
          `/api/admin/universities/${deleteTarget.item.id}`,
          null,
          { method: "DELETE" }
        );
      }
      toast({
        title: t("common.success"),
        description: deleteTarget.item.name,
      });
      setDeleteTarget(null);
      refetch();
    } catch {
      /* toast handled in apiPost */
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-20 rounded-xl" />
        <div className="grid gap-4 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-xl lg:col-span-3" />
          <Skeleton className="h-96 rounded-xl lg:col-span-4" />
          <Skeleton className="h-96 rounded-xl lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={<FolderTree className="h-5 w-5" />}
        title={t("common.error")}
        description={error}
        action={
          <Button onClick={refetch} className="gap-2">
            <RefreshCw className="h-4 w-4" /> {t("common.retry")}
          </Button>
        }
      />
    );
  }

  const summary = data?.summary || {
    totalLevel1: 0,
    totalLevel2: 0,
    totalInstitutes: 0,
    totalCourses: 0,
    unassignedInstitutes: 0,
  };

  return (
    <div className="space-y-5">
      {/* ─── KPI Summary Strip ─── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryMetric
          icon={<FolderTree className="h-4 w-4 text-primary" />}
          label={t("admin.level1Sectors")}
          value={summary.totalLevel1}
        />
        <SummaryMetric
          icon={<Layers className="h-4 w-4 text-primary" />}
          label={t("admin.level2Categories")}
          value={summary.totalLevel2}
        />
        <SummaryMetric
          icon={<Building2 className="h-4 w-4 text-primary" />}
          label={t("admin.institutes")}
          value={summary.totalInstitutes}
        />
        <SummaryMetric
          icon={<BookOpen className="h-4 w-4 text-success" />}
          label={t("admin.totalCourses")}
          value={summary.totalCourses}
        />
      </div>

      {/* ─── Head of Institutes Header & Workflow Bar ─── */}
      <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">
                {t("admin.learningResources")}
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 rtl-mirror" />
              <span>1. {t("admin.level1")}</span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 rtl-mirror" />
              <span>2. {t("admin.level2")}</span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60 rtl-mirror" />
              <span>3. {t("admin.institutes")}</span>
            </div>
            <p className="text-sm text-muted-foreground max-w-2xl">
              {t("admin.learningResourcesDesc")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="h-10 sm:h-9 gap-1.5 whitespace-nowrap shrink-0"
              onClick={() => {
                setEditLevel1(null);
                setLevel1DialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> {t("admin.addLevel1")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-10 sm:h-9 gap-1.5 whitespace-nowrap shrink-0"
              onClick={openAddLevel2}
            >
              <Plus className="h-4 w-4" /> {t("admin.addLevel2")}
            </Button>
            <Button
              size="sm"
              className="h-10 sm:h-9 gap-1.5 whitespace-nowrap shrink-0"
              onClick={openAddInstitute}
            >
              <Plus className="h-4 w-4" /> {t("admin.addInstitute")}
            </Button>
          </div>
        </div>
      </div>

      {/* ─── 3-Column Cascading Explorer ─── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* Column 1: Level 1 (Sectors) */}
        <section className="rounded-xl border border-border bg-card overflow-hidden lg:col-span-3">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <h2 className="font-heading text-sm font-semibold text-foreground truncate">
                {t("admin.level1Sectors")}
              </h2>
              <p className="text-xs text-muted-foreground tabular-nums">
                {level1List.length} {t("admin.level1")}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0"
              onClick={() => {
                setEditLevel1(null);
                setLevel1DialogOpen(true);
              }}
              aria-label={t("admin.addLevel1")}
              title={t("admin.addLevel1")}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {level1List.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm font-medium text-foreground">
                {t("admin.noLevel1Yet")}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("admin.noLevel1Desc")}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={() => {
                  setEditLevel1(null);
                  setLevel1DialogOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> {t("admin.addLevel1")}
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border max-h-[320px] lg:max-h-[600px] overflow-y-auto scrollbar-thin">
              <button
                onClick={() => selectLevel1(null)}
                className={cn(
                  "flex w-full items-center justify-between px-4 py-3 text-start text-sm transition-colors hover:bg-muted/40",
                  !activeLevel1
                    ? "bg-primary/[0.06] text-primary font-semibold"
                    : "text-foreground"
                )}
              >
                <span className="truncate">{t("admin.allSectors")}</span>
                <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                  {institutesList.length}
                </span>
              </button>

              {level1List.map((l1) => {
                const selected = activeLevel1?.id === l1.id;
                return (
                  <div
                    key={l1.id}
                    className={cn(
                      "group flex items-center gap-2 px-4 py-3 transition-colors",
                      selected ? "bg-primary/[0.06]" : "hover:bg-muted/40"
                    )}
                  >
                    <button
                      onClick={() => selectLevel1(l1.id)}
                      className="min-w-0 flex-1 text-start"
                    >
                      <p
                        className={cn(
                          "text-sm truncate",
                          selected
                            ? "font-semibold text-primary"
                            : "font-medium text-foreground"
                        )}
                      >
                        {l1.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums truncate">
                        {l1.level2Count} {t("admin.level2")} · {l1.instituteCount}{" "}
                        {t("admin.institutes").toLowerCase()}
                      </p>
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setEditLevel1(l1);
                          setLevel1DialogOpen(true);
                        }}
                        aria-label={`${t("admin.editLevel1")} ${l1.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTarget({ kind: "level1", item: l1 })}
                        aria-label={`${t("admin.deleteLevel1")} ${l1.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Column 2: Level 2 (Categories under selected Level 1) */}
        <section className="rounded-xl border border-border bg-card overflow-hidden lg:col-span-4">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <h2 className="font-heading text-sm font-semibold text-foreground truncate">
                {t("admin.level2Categories")}
              </h2>
              <p className="text-xs text-muted-foreground truncate tabular-nums">
                {activeLevel1
                  ? `${activeLevel1.name} · ${visibleLevel2.length}`
                  : `${t("admin.allSectors")} · ${visibleLevel2.length}`}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0"
              onClick={openAddLevel2}
              aria-label={t("admin.addLevel2")}
              title={t("admin.addLevel2")}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {visibleLevel2.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm font-medium text-foreground">
                {t("admin.noLevel2Yet")}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("admin.noLevel2Desc")}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={openAddLevel2}
              >
                <Plus className="h-3.5 w-3.5" /> {t("admin.addLevel2")}
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border max-h-[320px] lg:max-h-[600px] overflow-y-auto scrollbar-thin">
              <button
                onClick={() => selectLevel2(null)}
                className={cn(
                  "flex w-full items-center justify-between px-4 py-3 text-start text-sm transition-colors hover:bg-muted/40",
                  !activeLevel2
                    ? "bg-primary/[0.06] text-primary font-semibold"
                    : "text-foreground"
                )}
              >
                <span className="truncate">{t("admin.allCategories")}</span>
                <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                  {activeLevel1 ? activeLevel1.instituteCount : institutesList.length}
                </span>
              </button>

              {visibleLevel2.map((l2) => {
                const selected = activeLevel2?.id === l2.id;
                return (
                  <div
                    key={l2.id}
                    className={cn(
                      "group flex items-center gap-2 px-4 py-3 transition-colors",
                      selected ? "bg-primary/[0.06]" : "hover:bg-muted/40"
                    )}
                  >
                    <button
                      onClick={() => selectLevel2(l2)}
                      className="min-w-0 flex-1 text-start"
                    >
                      <p
                        className={cn(
                          "text-sm truncate",
                          selected
                            ? "font-semibold text-primary"
                            : "font-medium text-foreground"
                        )}
                      >
                        {l2.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums truncate">
                        {l2.level1Name} · {l2.instituteCount}{" "}
                        {t("admin.institutes").toLowerCase()}
                      </p>
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setEditLevel2(l2);
                          setLevel2DialogOpen(true);
                        }}
                        aria-label={`${t("admin.editLevel2")} ${l2.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTarget({ kind: "level2", item: l2 })}
                        aria-label={`${t("admin.deleteLevel2")} ${l2.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Column 3: Universities & Education Institutes */}
        <section className="rounded-xl border border-border bg-card overflow-hidden lg:col-span-5">
          <div className="border-b border-border px-4 py-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-heading text-sm font-semibold text-foreground truncate">
                  {t("admin.institutes")}
                </h2>
                <p className="text-xs text-muted-foreground truncate tabular-nums">
                  {activeLevel1 ? activeLevel1.name : t("admin.allSectors")}
                  {activeLevel2 ? ` / ${activeLevel2.name}` : ""} ·{" "}
                  {visibleInstitutes.length}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {(activeLevel1 || activeLevel2 || search.trim()) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1 text-xs whitespace-nowrap"
                    onClick={() => {
                      setSelectedLevel1Id(null);
                      setSelectedLevel2Id(null);
                      setSearch("");
                    }}
                  >
                    <X className="h-3.5 w-3.5" /> {t("admin.showAllInstitutes")}
                  </Button>
                )}
                <Button
                  size="sm"
                  className="h-8 gap-1 text-xs whitespace-nowrap shrink-0"
                  onClick={openAddInstitute}
                >
                  <Plus className="h-3.5 w-3.5" /> {t("common.create")}
                </Button>
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("common.search")}
                className="h-10 sm:h-9 ps-9"
                aria-label={t("common.search")}
              />
            </div>
          </div>

          {visibleInstitutes.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm font-medium text-foreground">
                {search.trim() ? t("empty.noResults") : t("empty.noUniversities")}
              </p>
              <p className="text-xs text-muted-foreground">
                {search.trim()
                  ? t("empty.tryDifferent")
                  : t("admin.createLevelsFirst")}
              </p>
              {!search.trim() && (
                <Button size="sm" onClick={openAddInstitute} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" /> {t("admin.addInstitute")}
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-border max-h-[420px] lg:max-h-[600px] overflow-y-auto scrollbar-thin">
              {visibleInstitutes.map((inst) => (
                <InstituteListRow
                  key={inst.id}
                  institute={inst}
                  onView={() => navigate(["admin", "universities", inst.id])}
                  onEdit={() => {
                    setEditInstitute(inst);
                    setInstituteDialogOpen(true);
                  }}
                  onDelete={() =>
                    setDeleteTarget({ kind: "institute", item: inst })
                  }
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ─── Level 1 Dialog ─── */}
      <Level1FormDialog
        open={level1DialogOpen}
        onOpenChange={setLevel1DialogOpen}
        target={editLevel1}
        onSaved={() => {
          setLevel1DialogOpen(false);
          setEditLevel1(null);
          refetch();
          toast({ title: t("common.success") });
        }}
      />

      {/* ─── Level 2 Dialog ─── */}
      <Level2FormDialog
        open={level2DialogOpen}
        onOpenChange={setLevel2DialogOpen}
        target={editLevel2}
        level1Options={level1List}
        defaultLevel1Id={selectedLevel1Id || level1List[0]?.id || ""}
        onSaved={() => {
          setLevel2DialogOpen(false);
          setEditLevel2(null);
          refetch();
          toast({ title: t("common.success") });
        }}
      />

      {/* ─── University / Education Institute Dialog ─── */}
      <InstituteFormDialog
        open={instituteDialogOpen}
        onOpenChange={(open) => {
          setInstituteDialogOpen(open);
          if (!open) setEditInstitute(null);
        }}
        target={editInstitute}
        level1Options={level1List}
        level2Options={level2List}
        defaultLevel1Id={selectedLevel1Id || ""}
        defaultLevel2Id={selectedLevel2Id || ""}
        onSaved={() => {
          setInstituteDialogOpen(false);
          setEditInstitute(null);
          refetch();
          toast({ title: t("common.success") });
        }}
      />

      {/* ─── Delete Confirmation ─── */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTarget?.kind === "level1"
                ? t("admin.deleteLevel1")
                : deleteTarget?.kind === "level2"
                  ? t("admin.deleteLevel2")
                  : t("admin.deleteUniversityTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.kind === "level1"
                ? t("admin.deleteLevel1Confirm").replace(
                    "{name}",
                    deleteTarget.item.name
                  )
                : deleteTarget?.kind === "level2"
                  ? t("admin.deleteLevel2Confirm").replace(
                      "{name}",
                      deleteTarget.item.name
                    )
                  : deleteTarget?.kind === "institute"
                    ? t("admin.deleteUniversityConfirm").replace(
                        "{name}",
                        deleteTarget.item.name
                      )
                    : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={confirmDelete}
            >
              {t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Summary Metric Tile ────────────────────────────────────────────────
function SummaryMetric({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="h-full rounded-xl border border-border bg-card px-3.5 py-3.5 flex items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-soft-sage mt-0.5">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground line-clamp-2 leading-snug">{label}</p>
        <p className="font-heading text-xl font-bold text-foreground tabular-nums leading-tight mt-0.5">
          {value.toLocaleString()}
        </p>
      </div>
    </div>
  );
}

// ─── Institute List Row ─────────────────────────────────────────────────
function InstituteListRow({
  institute,
  onView,
  onEdit,
  onDelete,
}: {
  institute: InstituteRow;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useI18n();
  const initials = useMemo(
    () =>
      institute.name
        .split(/\s+/)
        .map((w) => w[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase(),
    [institute.name]
  );

  return (
    <div className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between">
      <button
        onClick={onView}
        className="flex min-w-0 flex-1 items-start gap-3 text-start"
      >
        <UniversityLogo
          src={institute.logo}
          alt={`${institute.name} logo`}
          className="h-11 w-11 shrink-0 rounded-lg bg-background object-contain p-1 ring-1 ring-border"
          fallback={
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-soft-sage text-primary font-heading text-sm font-bold ring-1 ring-border">
              {initials || <GraduationCap className="h-5 w-5" />}
            </div>
          }
        />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-heading text-sm font-semibold text-foreground truncate hover:text-primary transition-colors">
            {institute.name}
          </p>
          <p className="text-xs text-muted-foreground truncate">
            {[institute.level1Name, institute.level2Name]
              .filter(Boolean)
              .join(" · ")}{" "}
            {(institute.level1Name || institute.level2Name) ? "· " : ""}
            <span className="tabular-nums">{institute.courseCount}</span>{" "}
            {t("common.courses").toLowerCase()}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
              <Mail className="h-3 w-3 shrink-0" />
              <span className="truncate">{institute.email}</span>
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Calendar className="h-3 w-3 shrink-0" />
              {formatDate(institute.createdAt)}
            </span>
          </div>
        </div>
      </button>

      <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1 text-xs whitespace-nowrap"
          onClick={onView}
        >
          <Eye className="h-3.5 w-3.5" /> {t("admin.viewDetails")}
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={onEdit}
          aria-label={`${t("common.edit")} ${institute.name}`}
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:border-destructive/40"
          onClick={onDelete}
          aria-label={`${t("common.delete")} ${institute.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ─── Level 1 Form Dialog ────────────────────────────────────────────────
function Level1FormDialog({
  open,
  onOpenChange,
  target,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  target: Level1Item | null;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const isEdit = !!target;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (target) {
      setName(target.name);
      setDescription(target.description || "");
    } else if (open) {
      setName("");
      setDescription("");
    }
  }, [target, open]);

  async function submit() {
    if (!name.trim()) {
      toast({
        title: `${t("common.name")} ${t("common.required")}`,
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      if (isEdit && target) {
        await apiPost(
          `/api/admin/learning-resources/level1/${target.id}`,
          { name: name.trim(), description: description.trim() || null },
          { method: "PUT" }
        );
      } else {
        await apiPost("/api/admin/learning-resources", {
          type: "level1",
          name: name.trim(),
          description: description.trim() || null,
        });
      }
      onSaved();
    } catch {
      /* toast handled by apiPost */
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-semibold">
            {isEdit ? t("admin.editLevel1") : t("admin.addLevel1")}
          </DialogTitle>
          <DialogDescription>{t("admin.noLevel1Desc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="l1-name" className="text-xs font-medium text-muted-foreground">
              {t("common.name")}
            </Label>
            <Input
              id="l1-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("admin.level1Placeholder")}
              className="h-9"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="l1-desc" className="text-xs font-medium text-muted-foreground">
              {t("common.description")}{" "}
              <span className="text-muted-foreground/70">({t("common.optional")})</span>
            </Label>
            <Textarea
              id="l1-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-9" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button disabled={saving} className="h-9" onClick={submit}>
            {saving
              ? t("common.saving")
              : isEdit
                ? t("profile.saveChanges")
                : t("common.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Level 2 Form Dialog ────────────────────────────────────────────────
function Level2FormDialog({
  open,
  onOpenChange,
  target,
  level1Options,
  defaultLevel1Id,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  target: Level2Item | null;
  level1Options: Level1Item[];
  defaultLevel1Id: string;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const isEdit = !!target;
  const [level1Id, setLevel1Id] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (target) {
      setLevel1Id(target.level1Id);
      setName(target.name);
      setDescription(target.description || "");
    } else if (open) {
      setLevel1Id(defaultLevel1Id || level1Options[0]?.id || "");
      setName("");
      setDescription("");
    }
  }, [target, open, defaultLevel1Id, level1Options]);

  async function submit() {
    if (!level1Id) {
      toast({
        title: `${t("admin.chooseLevel1")} ${t("common.required")}`,
        variant: "destructive",
      });
      return;
    }
    if (!name.trim()) {
      toast({
        title: `${t("common.name")} ${t("common.required")}`,
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      if (isEdit && target) {
        await apiPost(
          `/api/admin/learning-resources/level2/${target.id}`,
          {
            level1Id,
            name: name.trim(),
            description: description.trim() || null,
          },
          { method: "PUT" }
        );
      } else {
        await apiPost("/api/admin/learning-resources", {
          type: "level2",
          level1Id,
          name: name.trim(),
          description: description.trim() || null,
        });
      }
      onSaved();
    } catch {
      /* toast handled by apiPost */
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-semibold">
            {isEdit ? t("admin.editLevel2") : t("admin.addLevel2")}
          </DialogTitle>
          <DialogDescription>{t("admin.noLevel2Desc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t("admin.chooseLevel1")}
            </Label>
            <Select value={level1Id} onValueChange={setLevel1Id}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue placeholder={t("admin.chooseLevel1")} />
              </SelectTrigger>
              <SelectContent>
                {level1Options.map((l1) => (
                  <SelectItem key={l1.id} value={l1.id}>
                    {l1.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="l2-name" className="text-xs font-medium text-muted-foreground">
              {t("common.name")}
            </Label>
            <Input
              id="l2-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("admin.level2Placeholder")}
              className="h-9"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="l2-desc" className="text-xs font-medium text-muted-foreground">
              {t("common.description")}{" "}
              <span className="text-muted-foreground/70">({t("common.optional")})</span>
            </Label>
            <Textarea
              id="l2-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-9" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button disabled={saving} className="h-9" onClick={submit}>
            {saving
              ? t("common.saving")
              : isEdit
                ? t("profile.saveChanges")
                : t("common.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── University / Education Institute Form Dialog ───────────────────────
interface InstituteFormValues {
  level1Id: string;
  level2Id: string;
  name: string;
  email: string;
  password: string;
  description: string;
  logoFile: File | null;
  logoPreview: string | null;
}

function InstituteFormDialog({
  open,
  onOpenChange,
  target,
  level1Options,
  level2Options,
  defaultLevel1Id,
  defaultLevel2Id,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  target: InstituteRow | null;
  level1Options: Level1Item[];
  level2Options: Level2Item[];
  defaultLevel1Id: string;
  defaultLevel2Id: string;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const isEdit = !!target;
  const [values, setValues] = useState<InstituteFormValues>({
    level1Id: "",
    level2Id: "",
    name: "",
    email: "",
    password: "",
    description: "",
    logoFile: null,
    logoPreview: null,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (target) {
      const initialL1 = target.level1Id || defaultLevel1Id || level1Options[0]?.id || "";
      const validL2ForL1 = level2Options.filter((l2) => l2.level1Id === initialL1);
      const initialL2 =
        target.level2Id && validL2ForL1.some((l2) => l2.id === target.level2Id)
          ? target.level2Id
          : validL2ForL1[0]?.id || "";
      setValues({
        level1Id: initialL1,
        level2Id: initialL2,
        name: target.name,
        email: target.email,
        password: "",
        description: target.description || "",
        logoFile: null,
        logoPreview: target.logo,
      });
    } else if (open) {
      const initialL1 = defaultLevel1Id || level1Options[0]?.id || "";
      const validL2ForL1 = level2Options.filter((l2) => l2.level1Id === initialL1);
      const initialL2 =
        defaultLevel2Id && validL2ForL1.some((l2) => l2.id === defaultLevel2Id)
          ? defaultLevel2Id
          : validL2ForL1[0]?.id || "";
      setValues({
        level1Id: initialL1,
        level2Id: initialL2,
        name: "",
        email: "",
        password: "",
        description: "",
        logoFile: null,
        logoPreview: null,
      });
    }
  }, [target, open, defaultLevel1Id, defaultLevel2Id, level1Options, level2Options]);

  const filteredLevel2 = useMemo(
    () => level2Options.filter((l2) => l2.level1Id === values.level1Id),
    [level2Options, values.level1Id]
  );

  function handleLevel1Change(newL1Id: string) {
    const matchingL2 = level2Options.filter((l2) => l2.level1Id === newL1Id);
    setValues((v) => ({
      ...v,
      level1Id: newL1Id,
      level2Id: matchingL2[0]?.id || "",
    }));
  }

  function onLogoSelected(file: File | null) {
    if (!file) {
      setValues((v) => ({ ...v, logoFile: null, logoPreview: target?.logo || null }));
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    setValues((v) => ({ ...v, logoFile: file, logoPreview: previewUrl }));
  }

  async function submit() {
    if (!values.level1Id) {
      toast({
        title: `${t("admin.chooseLevel1")} ${t("common.required")}`,
        variant: "destructive",
      });
      return;
    }
    if (!values.level2Id) {
      toast({
        title: `${t("admin.chooseLevel2")} ${t("common.required")}`,
        variant: "destructive",
      });
      return;
    }
    if (!values.name.trim()) {
      toast({
        title: `${t("admin.instituteName")} ${t("common.required")}`,
        variant: "destructive",
      });
      return;
    }
    if (!values.email.trim()) {
      toast({
        title: `${t("common.email")} ${t("common.required")}`,
        variant: "destructive",
      });
      return;
    }
    if (!isEdit && !values.password) {
      toast({
        title: `${t("common.password")} ${t("common.required")}`,
        variant: "destructive",
      });
      return;
    }
    if (values.password && values.password.length < 6) {
      toast({
        title: t("common.password"),
        description: t("common.required"),
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("level1Id", values.level1Id);
      fd.append("level2Id", values.level2Id);
      fd.append("name", values.name.trim());
      fd.append("email", values.email.trim());
      if (values.password) fd.append("password", values.password);
      if (values.description.trim()) {
        fd.append("description", values.description.trim());
      }
      if (values.logoFile) fd.append("logo", values.logoFile);

      const url = isEdit
        ? `/api/admin/universities/${target!.id}`
        : "/api/admin/universities";

      await apiUpload(url, fd);
      onSaved();
    } catch {
      /* toast handled by apiUpload */
    } finally {
      setSaving(false);
    }
  }

  const previewInitials = values.name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg font-semibold">
            {isEdit ? t("admin.editInstitute") : t("admin.addInstitute")}
          </DialogTitle>
          <DialogDescription>
            {t("admin.learningResourcesDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 max-h-[62vh] overflow-y-auto pe-1">
          {/* Hierarchy level selectors */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-lg border border-border bg-muted/30 p-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                1. {t("admin.chooseLevel1")}
              </Label>
              <Select value={values.level1Id} onValueChange={handleLevel1Change}>
                <SelectTrigger className="h-9 w-full bg-card">
                  <SelectValue placeholder={t("admin.chooseLevel1")} />
                </SelectTrigger>
                <SelectContent>
                  {level1Options.map((l1) => (
                    <SelectItem key={l1.id} value={l1.id}>
                      {l1.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                2. {t("admin.chooseLevel2")}
              </Label>
              <Select
                value={values.level2Id}
                onValueChange={(val) =>
                  setValues((v) => ({ ...v, level2Id: val }))
                }
                disabled={filteredLevel2.length === 0}
              >
                <SelectTrigger className="h-9 w-full bg-card">
                  <SelectValue
                    placeholder={
                      filteredLevel2.length === 0
                        ? t("admin.noLevel2Yet")
                        : t("admin.chooseLevel2")
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {filteredLevel2.map((l2) => (
                    <SelectItem key={l2.id} value={l2.id}>
                      {l2.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {filteredLevel2.length === 0 && (
              <p className="sm:col-span-2 text-xs text-destructive">
                {t("admin.createLevelsFirst")}
              </p>
            )}
          </div>

          {/* Logo upload */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t("admin.universityLogo")}
            </Label>
            <div className="flex items-center gap-3">
              <div className="h-14 w-14 overflow-hidden rounded-lg bg-muted flex items-center justify-center shrink-0 ring-1 ring-border">
                <SafeImage
                  src={values.logoPreview}
                  alt=""
                  className="h-full w-full object-contain p-1"
                  fallback={
                    previewInitials ? (
                      <span className="font-heading text-base font-bold text-primary">
                        {previewInitials}
                      </span>
                    ) : (
                      <Building2 className="h-5 w-5 text-muted-foreground" />
                    )
                  }
                />
              </div>
              <div className="flex-1 space-y-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs text-primary hover:underline">
                  <Upload className="h-3.5 w-3.5" />
                  {values.logoFile ? t("common.edit") : t("common.upload")}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      onLogoSelected(f);
                    }}
                  />
                </label>
                <p className="text-xs text-muted-foreground">
                  {t("admin.universityLogo")}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inst-name" className="text-xs font-medium text-muted-foreground">
              3. {t("admin.instituteName")}
            </Label>
            <Input
              id="inst-name"
              value={values.name}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
              placeholder={t("admin.instituteName")}
              className="h-9"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inst-email" className="text-xs font-medium text-muted-foreground">
              {t("common.email")}
            </Label>
            <Input
              id="inst-email"
              type="email"
              value={values.email}
              onChange={(e) => setValues({ ...values, email: e.target.value })}
              placeholder={t("common.email")}
              className="h-9"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inst-pass" className="text-xs font-medium text-muted-foreground">
              {t("common.password")}{" "}
              {isEdit && (
                <span className="text-muted-foreground/70">({t("common.optional")})</span>
              )}
            </Label>
            <Input
              id="inst-pass"
              type="password"
              value={values.password}
              onChange={(e) => setValues({ ...values, password: e.target.value })}
              placeholder={t("common.password")}
              className="h-9"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inst-desc" className="text-xs font-medium text-muted-foreground">
              {t("common.description")}{" "}
              <span className="text-muted-foreground/70">({t("common.optional")})</span>
            </Label>
            <Textarea
              id="inst-desc"
              value={values.description}
              onChange={(e) =>
                setValues({ ...values, description: e.target.value })
              }
              placeholder={t("admin.universityDesc")}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" className="h-9" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            disabled={saving || !values.level1Id || !values.level2Id || filteredLevel2.length === 0}
            className="h-9"
            onClick={submit}
          >
            {saving
              ? t("common.saving")
              : isEdit
                ? t("profile.saveChanges")
                : t("common.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
