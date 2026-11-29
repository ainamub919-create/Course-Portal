"use client";

import { useAppStore } from "@/stores/app-store";
import { useI18n } from "@/lib/i18n/store";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import {
  Building2, BookOpen, FileText, ClipboardList, Inbox,
  Award, Settings, LogOut, GraduationCap,
  Users, BarChart3, PieChart, TrendingUp,
  Megaphone, UserCog, CalendarDays, Palette,
  MessageSquare, Bell,
} from "lucide-react";
import { apiPost } from "@/hooks/use-api";
import { UniversityLogo } from "@/components/shared/university-badge";

const NAV_SECTIONS = [
  {
    label: "nav.teaching" as const,
    items: [
      { label: "nav.overview" as const, icon: Building2, segments: ["university", "overview"] },
      { label: "common.courses" as const, icon: BookOpen, segments: ["university", "courses"] },
      { label: "common.learningMaterials" as const, icon: FileText, segments: ["university", "materials"] },
      { label: "common.scheduling" as const, icon: CalendarDays, segments: ["university", "scheduling"] },
      { label: "common.notifications" as const, icon: Bell, segments: ["university", "notifications"] },
    ],
  },
  {
    label: "nav.assessment" as const,
    items: [
      { label: "common.assignments" as const, icon: ClipboardList, segments: ["university", "assignments"] },
      { label: "common.submissions" as const, icon: Inbox, segments: ["university", "submissions"] },
      { label: "common.discussions" as const, icon: MessageSquare, segments: ["university", "discussions"] },
    ],
  },
  {
    label: "nav.insights" as const,
    items: [
      { label: "common.students" as const, icon: Users, segments: ["university", "students"] },
      { label: "common.courseAnalytics" as const, icon: BarChart3, segments: ["university", "course-analytics"] },
      { label: "common.assessmentAnalytics" as const, icon: PieChart, segments: ["university", "assessment-analytics"] },
      { label: "common.revenue" as const, icon: TrendingUp, segments: ["university", "revenue"] },
    ],
  },
  {
    label: "nav.organization" as const,
    items: [
      { label: "common.announcements" as const, icon: Megaphone, segments: ["university", "announcements"] },
      { label: "common.instructors" as const, icon: UserCog, segments: ["university", "instructors"] },
      { label: "common.certificateManagement" as const, icon: Award, segments: ["university", "certificates"] },
      { label: "common.branding" as const, icon: Palette, segments: ["university", "branding"] },
      { label: "nav.settings" as const, icon: Settings, segments: ["university", "settings"] },
    ],
  },
];

export function UniversitySidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const segments = useAppStore((s) => s.segments);
  const navigate = useAppStore((s) => s.navigate);
  const refreshUser = useAppStore((s) => s.refreshUser);
  const user = useAppStore((s) => s.user);
  const isInstructor = user?.role === "INSTRUCTOR";
  const current = segments[1] || "overview";

  async function logout() {
    await apiPost("/api/auth/logout", null, { method: "POST" });
    await refreshUser();
    navigate([""]);
  }

  const uniName = user?.universityName || user?.name || "University";
  const uniInitials = uniName
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <aside className="relative flex h-full w-full flex-col overflow-hidden bg-[#3D5250] text-white border-e border-white/10">
      {/* University brand identity with amber-gold circular frame */}
      <div className="shrink-0 border-b border-white/10 px-4 py-5 text-center">
        <div className="mx-auto inline-flex rounded-full p-1 ring-2 ring-[#D49C2F]/85 ring-offset-2 ring-offset-[#3D5250]">
          <UniversityLogo
            src={user?.universityLogo}
            alt={uniName}
            className="h-12 w-12 rounded-full object-cover bg-white"
            fallback={
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#2B3B3A] text-[#E5B349]">
                <GraduationCap className="h-6 w-6" />
              </span>
            }
          />
        </div>
        <p className="mt-2.5 font-heading text-sm font-semibold tracking-tight text-white truncate">
          {uniName}
        </p>
        <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#B7C7C5]">
          {isInstructor ? "Instructor Console" : t("dashboard.adminConsole")}
        </p>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <nav className="space-y-5 ps-3 py-4">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label} className="space-y-1">
              <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B7C7C5]/75">
                {t(section.label)}
              </p>
              {section.items.map((item) => {
                const active = current === item.segments[1];
                return (
                  <button
                    key={item.label}
                    onClick={() => {
                      navigate(item.segments);
                      onNavigate?.();
                    }}
                    className={cn(
                      "group relative flex w-full items-center gap-3 px-3.5 py-2.5 text-sm transition-all duration-200 whitespace-nowrap",
                      active
                        ? "rounded-s-full bg-background text-foreground font-semibold shadow-sm"
                        : "rounded-lg me-3 font-medium text-[#D5E1DF] hover:bg-white/10 hover:text-white"
                    )}
                  >
                    <item.icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors duration-200",
                        active
                          ? "text-[#B37E18]"
                          : "text-[#D49C2F] group-hover:text-[#E5B349]"
                      )}
                    />
                    <span className="truncate">{t(item.label)}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* User account + logout footer */}
      <div className="relative shrink-0 border-t border-white/10 bg-[#354846] p-3">
        <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-[#2B3B3A]/80 px-3 py-2">
          <Avatar className="h-8 w-8 ring-1 ring-[#D49C2F]/60">
            <AvatarFallback className="bg-[#3D5250] text-[#E5B349] text-[11px] font-semibold">
              {uniInitials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-white truncate">{user?.name}</p>
            <p className="text-[10px] text-[#B7C7C5] truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="group flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium text-[#D5E1DF] transition-all duration-200 hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0 text-[#D49C2F] transition-colors duration-200 group-hover:text-[#E5B349]" />
          <span>{t("common.logout")}</span>
        </button>
      </div>
    </aside>
  );
}
