"use client";

import { useAppStore } from "@/stores/app-store";
import { useI18n } from "@/lib/i18n/store";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Users, BookOpen, FileText, ClipboardList, Inbox,
  CreditCard, Award, Settings, LogOut, FolderTree,
} from "lucide-react";
import { apiPost } from "@/hooks/use-api";

const NAV_SECTIONS = [
  {
    label: "nav.management" as const,
    items: [
      { label: "nav.overview" as const, icon: LayoutDashboard, segments: ["admin", "overview"] },
      { label: "admin.learningResources" as const, icon: FolderTree, segments: ["admin", "learning-resources"] },
      { label: "common.students" as const, icon: Users, segments: ["admin", "students"] },
      { label: "common.courses" as const, icon: BookOpen, segments: ["admin", "courses"] },
      { label: "common.learningMaterials" as const, icon: FileText, segments: ["admin", "materials"] },
    ],
  },
  {
    label: "nav.assessment" as const,
    items: [
      { label: "common.assignments" as const, icon: ClipboardList, segments: ["admin", "assignments"] },
      { label: "common.submissions" as const, icon: Inbox, segments: ["admin", "submissions"] },
    ],
  },
  {
    label: "nav.platform" as const,
    items: [
      { label: "common.subscriptionPlans" as const, icon: CreditCard, segments: ["admin", "plans"] },
      { label: "common.certificateManagement" as const, icon: Award, segments: ["admin", "certificates"] },
      { label: "nav.settings" as const, icon: Settings, segments: ["admin", "settings"] },
    ],
  },
];

export function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const segments = useAppStore((s) => s.segments);
  const navigate = useAppStore((s) => s.navigate);
  const user = useAppStore((s) => s.user);
  const refreshUser = useAppStore((s) => s.refreshUser);
  const current = segments[1] || "overview";

  async function logout() {
    await apiPost("/api/auth/logout", null, { method: "POST" });
    await refreshUser();
    navigate([""]);
  }

  const initials = (user?.name || "A")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <aside className="relative flex h-full w-full flex-col overflow-hidden bg-[#3D5250] text-white border-e border-white/10">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-5">
        <BrandLogo variant="dark" onClick={() => { navigate(["admin", "overview"]); onNavigate?.(); }} />
      </div>

      {/* Centered profile badge with amber-gold ring */}
      <div className="shrink-0 border-b border-white/10 px-4 py-5 text-center">
        <div className="mx-auto inline-flex rounded-full p-1 ring-2 ring-[#D49C2F]/85 ring-offset-2 ring-offset-[#3D5250]">
          <Avatar className="h-12 w-12">
            <AvatarFallback className="bg-[#2B3B3A] text-sm font-bold text-[#E5B349]">
              {initials}
            </AvatarFallback>
          </Avatar>
        </div>
        <p className="mt-2.5 font-heading text-sm font-semibold tracking-tight text-white truncate">
          {user?.name || t("dashboard.adminConsole")}
        </p>
        <p className="mt-0.5 text-[11px] text-[#B7C7C5] truncate">
          {user?.email || "admin@courselearn.dev"}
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
                const active =
                  current === item.segments[1] ||
                  (item.segments[1] === "learning-resources" && current === "universities");
                return (
                  <button
                    key={item.label}
                    onClick={() => { navigate(item.segments); onNavigate?.(); }}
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

      {/* Logout footer */}
      <div className="relative shrink-0 border-t border-white/10 bg-[#354846] p-3">
        <button
          onClick={logout}
          className="group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#D5E1DF] transition-all duration-200 hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0 text-[#D49C2F] transition-colors duration-200 group-hover:text-[#E5B349]" />
          <span>{t("common.logout")}</span>
        </button>
      </div>
    </aside>
  );
}
