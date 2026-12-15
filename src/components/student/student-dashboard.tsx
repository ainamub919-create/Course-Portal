"use client";

import { useAppStore } from "@/stores/app-store";
import { StudentSidebar } from "./student-sidebar";
import { StudentTopbar } from "./student-topbar";
import { StudentOverview } from "./student-overview";
import { StudentMyCourses } from "./student-my-courses";
import { StudentLearning } from "./student-learning";
import { StudentAssignments } from "./student-assignments";
import { StudentCertificates } from "./student-certificates";
import { StudentProfile } from "./student-profile";
import { StudentUniversities } from "./student-universities";
import { StudentNotes } from "./student-notes";
import { StudentBookmarks } from "./student-bookmarks";
import { StudentDiscussions } from "./student-discussions";
import { StudentNotifications } from "./student-notifications";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { cn } from "@/lib/utils";
import { useState } from "react";

export function StudentDashboard() {
  const segments = useAppStore((s) => s.segments);
  const navigate = useAppStore((s) => s.navigate);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const section = segments[1] || "overview";

  // /student/learn/:courseId → learning page (per-course access guarded by API)
  if (section === "learn" && segments[2]) {
    return (
      <StudentLearning
        courseId={segments[2]}
        onBack={() => navigate(["student", "courses"])}
      />
    );
  }

  let content: React.ReactNode;
  switch (section) {
    case "overview":
      content = <StudentOverview />;
      break;
    case "courses":
      content = <StudentMyCourses mode="all" />;
      break;
    case "accessed":
      content = <StudentMyCourses mode="accessed" />;
      break;
    case "universities":
      content = <StudentUniversities />;
      break;
    case "assignments":
      content = <StudentAssignments />;
      break;
    case "notes":
      content = <StudentNotes />;
      break;
    case "bookmarks":
      content = <StudentBookmarks />;
      break;
    case "discussions":
      content = <StudentDiscussions />;
      break;
    case "notifications":
      content = <StudentNotifications />;
      break;
    case "certificates":
      content = <StudentCertificates />;
      break;
    case "profile":
      content = <StudentProfile />;
      break;
    default:
      content = <StudentOverview />;
  }

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <div
        data-open={sidebarOpen ? "true" : "false"}
        className={cn(
          "portal-drawer fixed inset-y-0 left-0 rtl:left-auto rtl:right-0 z-50 w-64 transform transition-transform lg:translate-x-0 rtl:lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full rtl:translate-x-full lg:translate-x-0 rtl:lg:translate-x-0"
        )}
      >
        <StudentSidebar onNavigate={() => setSidebarOpen(false)} />
      </div>

      <div className="lg:pl-64">
        <StudentTopbar onToggleSidebar={() => setSidebarOpen((v) => !v)} />
        <main className="p-3 sm:p-4 md:p-6 lg:p-8 pb-24 lg:pb-8 animate-page-in" key={section}>{content}</main>
      </div>
      <MobileBottomNav />
    </div>
  );
}
