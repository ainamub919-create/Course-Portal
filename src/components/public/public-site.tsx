"use client";

import { useAppStore } from "@/stores/app-store";
import { PublicNavbar } from "./public-navbar";
import { PublicFooter } from "./public-footer";
import { HomePage } from "./home-page";
import { CoursesPage } from "./courses-page";
import { AboutPage } from "./about-page";
import { LoginPage } from "./login-page";
import { UniversityProfilePage } from "./university-profile-page";
import { NotFoundPage } from "./not-found-page";
import { FullPageLoader } from "@/components/shared/full-page-loader";
import { useEffect } from "react";

/**
 * Reserved sub-route names used by the authenticated University Dashboard
 * (e.g. /#/university/overview, /#/university/courses). When an
 * unauthenticated visitor lands on any of these we redirect them home —
 * they are not allowed to view the protected dashboard surfaces.
 *
 * Anything else under /#/university/<something> is treated as a public
 * university ID and rendered via <UniversityProfilePage />.
 */
const UNIVERSITY_DASHBOARD_SECTIONS = new Set([
  "overview",
  "courses",
  "materials",
  "scheduling",
  "notifications",
  "assignments",
  "submissions",
  "discussions",
  "students",
  "course-analytics",
  "assessment-analytics",
  "announcements",
  "instructors",
  "certificates",
  "branding",
  "revenue",
  "settings",
  "analytics",
]);

export function PublicSite() {
  const segments = useAppStore((s) => s.segments);
  const navigate = useAppStore((s) => s.navigate);

  const first = segments[0] || "";
  const second = segments[1] || "";

  // Is this a /#/university/<dashboard-section> URL that should be guarded?
  const isProtectedUniversityRoute =
    first === "university" &&
    (!second || UNIVERSITY_DASHBOARD_SECTIONS.has(second));

  // If someone lands on /admin or /student while not authenticated (or while
  // auth is still resolving), don't show "Page not found". Instead:
  //  - If we know the user is null, redirect to home immediately.
  //  - If auth is still loading, show the full-page loader.
  // The page.tsx effect also handles this, but doing it here prevents the
  // NotFoundPage flash that happens between authLoading flipping to false
  // and the redirect effect running.
  useEffect(() => {
    if (
      first === "admin" ||
      first === "student" ||
      isProtectedUniversityRoute
    ) {
      // user is null here (otherwise the dashboard would render)
      navigate([""]);
    }
  }, [first, isProtectedUniversityRoute, navigate]);

  if (first === "admin" || first === "student" || isProtectedUniversityRoute) {
    // Show loader while the redirect above takes effect
    return <FullPageLoader />;
  }

  // Auth pages get the unified animated Sign In / Sign Up panel (no navbar/footer)
  if (first === "login") {
    return <LoginPage initialMode="signin" />;
  }
  if (first === "register") {
    return <LoginPage initialMode="signup" />;
  }

  // Institute public profile — /#/institutes/:id, /#/universities/:id, or /#/university/:id
  // Renders when visiting /#/institutes/<id> or /#/universities/<id>
  // or /#/university/<id> when <id> is NOT a reserved dashboard section name.
  if (
    ((first === "universities" || first === "institutes") && second) ||
    ((first === "university" || first === "institute") &&
      second &&
      !UNIVERSITY_DASHBOARD_SECTIONS.has(second))
  ) {
    return (
      <div className="min-h-screen flex flex-col bg-background overflow-x-hidden">
        <PublicNavbar />
        <main className="flex-1 overflow-x-hidden">
          <UniversityProfilePage universityId={second} />
        </main>
        <PublicFooter />
      </div>
    );
  }

  let page: React.ReactNode;
  switch (first) {
    case "":
    case "home":
      page = <HomePage />;
      break;
    case "courses":
    case "universities":
    case "institutes":
      page = <CoursesPage />;
      break;
    case "about":
      page = <AboutPage />;
      break;
    default:
      page = (
        <NotFoundPage
          onHome={() => navigate([""])}
          onBrowseCourses={() => navigate(["courses"])}
        />
      );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background overflow-x-hidden">
      <PublicNavbar />
      <main className="flex-1 overflow-x-hidden">{page}</main>
      <PublicFooter />
    </div>
  );
}
