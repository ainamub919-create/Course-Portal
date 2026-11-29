"use client";

import { useAppStore } from "@/stores/app-store";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, BookOpen, PlayCircle, ClipboardList, CreditCard,
  Award, User, LogOut, GraduationCap, Building2,
  StickyNote, Bookmark, MessagesSquare, Bell,
} from "lucide-react";
import { useEffect } from "react";
import { apiPost, useApiFetch } from "@/hooks/use-api";
import { useI18n } from "@/lib/i18n/store";

const NAV = [
  { labelKey: "nav.dashboard", icon: LayoutDashboard, segments: ["student", "overview"] },
  { labelKey: "nav.exploreUniversities", icon: Building2, segments: ["student", "universities"] },
  { labelKey: "nav.exploreCourses", icon: BookOpen, segments: ["student", "courses"] },
  { labelKey: "nav.myAssignments", icon: ClipboardList, segments: ["student", "assignments"] },
  { labelKey: "nav.myNotes", icon: StickyNote, segments: ["student", "notes"] },
  { labelKey: "nav.myBookmarks", icon: Bookmark, segments: ["student", "bookmarks"] },
  { labelKey: "nav.discussions", icon: MessagesSquare, segments: ["student", "discussions"] },
  { labelKey: "nav.notifications", icon: Bell, segments: ["student", "notifications"] },
  { labelKey: "nav.mySubscription", icon: CreditCard, segments: ["student", "subscription"] },
  { labelKey: "nav.myCertificates", icon: Award, segments: ["student", "certificates"] },
  { labelKey: "nav.myProfile", icon: User, segments: ["student", "profile"] },
];

export function StudentSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const segments = useAppStore((s) => s.segments);
  const navigate = useAppStore((s) => s.navigate);
  const user = useAppStore((s) => s.user);
  const refreshUser = useAppStore((s) => s.refreshUser);
  const current = segments[1] || "overview";
  const { data: certData, refetch: refetchCerts } = useApiFetch<{
    certificates: { id: string }[];
  }>("/api/student/certificates");
  const certCount = certData?.certificates?.length ?? 0;

  useEffect(() => {
    refetchCerts();
  }, [current, refetchCerts]);

  useEffect(() => {
    const onFocus = () => refetchCerts();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refetchCerts]);

  async function logout() {
    await apiPost("/api/auth/logout", null, { method: "POST" });
    await refreshUser();
    navigate([""]);
  }

  const initials = (user?.name || "S")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <aside className="relative flex h-full w-full flex-col overflow-hidden bg-[#3D5250] text-white border-e border-white/10">
      {/* Brand header */}
      <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-5">
        <BrandLogo variant="dark" onClick={() => { navigate(["student", "overview"]); onNavigate?.(); }} />
      </div>

      {/* Student identity block with amber-gold ring */}
      <div className="shrink-0 border-b border-white/10 px-4 py-5 text-center">
        <div className="mx-auto inline-flex rounded-full p-1 ring-2 ring-[#D49C2F]/85 ring-offset-2 ring-offset-[#3D5250]">
          <Avatar className="h-12 w-12">
            {user?.profilePhoto ? <AvatarImage src={user.profilePhoto} alt={user?.name || ""} /> : null}
            <AvatarFallback className="bg-[#2B3B3A] text-sm font-bold text-[#E5B349]">
              {initials}
            </AvatarFallback>
          </Avatar>
        </div>
        <p className="mt-2.5 font-heading text-sm font-semibold tracking-tight text-white truncate">
          {user?.name || t("student.student")}
        </p>
        <p className="mt-0.5 text-[11px] text-[#B7C7C5] truncate">
          {user?.email}
        </p>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="ps-3 py-4">
          <nav className="space-y-1">
            <div className="flex items-center gap-2 px-3 pb-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B7C7C5]/75">
                {t("nav.learningHub")}
              </span>
              <span className="h-px flex-1 bg-white/10 me-3" />
            </div>
            {NAV.map((item) => {
              const active = current === item.segments[1];
              return (
                <button
                  key={item.labelKey}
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
                  <span className="flex-1 text-start truncate">{t(item.labelKey as any)}</span>
                  {item.segments[1] === "certificates" && certCount > 0 && (
                    <span
                      className={cn(
                        "inline-flex min-w-5 h-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums",
                        active
                          ? "bg-[#3D5250] text-white"
                          : "bg-[#D49C2F] text-[#1E2B2A]"
                      )}
                    >
                      {certCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Learning consistency block */}
          <div className="mt-5 me-3 rounded-xl border border-white/10 bg-[#2B3B3A]/75 p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#D49C2F]/20 text-[#E5B349]">
                <GraduationCap className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{t("student.keepLearning")}</p>
                <p className="text-[11px] text-[#B7C7C5] truncate">{t("student.stayConsistent")}</p>
              </div>
            </div>
          </div>
        </div>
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

// Unused export kept for tree-shaking clarity
export const _icons = { PlayCircle };
