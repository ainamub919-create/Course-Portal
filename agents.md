# CourseLearn — Engineering & AI Agent Guide (`agents.md`)

> **Purpose:** Operational handbook for engineers and autonomous coding agents working inside this repository. Follow every invariant below before editing code or adding features.

---

## 1. Repository Layout

```
├── prisma/schema.prisma                 # Source-of-truth 26-model PostgreSQL schema
├── public/                              # Static assets + runtime user uploads (/uploads/*)
├── src/
│   ├── app/
│   │   ├── globals.css                  # Tailwind v4 tokens, animations, RTL mirroring rules
│   │   ├── layout.tsx                   # Google Fonts, dynamic metadata, DirectionManager, Toaster
│   │   ├── page.tsx                     # Hash SPA entry & top-level role router
│   │   └── api/                         # 111 App Router API endpoints (public, auth, admin, university, student)
│   ├── components/
│   │   ├── admin/                       # Admin Console shells & views
│   │   ├── university/                  # University & Instructor Portal shells & views
│   │   ├── student/                     # Student Learning Hub, 3-rail player & mobile bottom nav
│   │   ├── public/                      # Landing, catalog, plans, university profile, login wrapper
│   │   ├── shared/                      # InteractiveCharts, DirectionManager, BrandLogo, LanguageSwitcher
│   │   └── ui/                          # shadcn/ui primitives + AuthSwitch (.tsx & .css)
│   ├── hooks/use-api.ts                 # SWR cache, authFetch wrapper, XHR progress uploader, logout flush
│   ├── lib/
│   │   ├── auth/                        # PBKDF2/HMAC crypto, dual cookie+Bearer transport, role/course guards
│   │   ├── i18n/                        # Zustand EN/AR store & 1,097-key translation dictionary
│   │   ├── db.ts                        # Dual PostgreSQL / mock-prisma connector
│   │   ├── mock-prisma.ts               # In-memory Prisma-compatible engine & seed data
│   │   ├── ensure-learning-resources.ts # Idempotent PostgreSQL DDL & sector/category backfill
│   │   ├── course-utils.ts              # Access control, progress stats, idempotent certificates
│   │   ├── certificate-html.ts          # Self-contained printable HTML certificate generator
│   │   ├── platform-settings.ts         # White-label branding & safe base64 upload resolver
│   │   ├── notifications.ts             # Staff & student notification fan-out helpers
│   │   └── storage.ts                   # Multipart upload saving under public/uploads/*
│   ├── stores/app-store.ts              # Zustand global auth, branding & hash state
│   └── types/index.ts                   # Shared DTOs & parseHash / buildHash helpers
```

---

## 2. Critical Architectural Invariants (Must Not Break)

### 2.1 Dual Database Parity (`prisma/schema.prisma` <-> `src/lib/mock-prisma.ts`)
- Whenever `DATABASE_URL` is unset, `src/lib/db.ts` boots `createMockPrisma()`.
- **Rule:** Any schema addition, column rename, relation change, or seed modification in `prisma/schema.prisma` **must** be mirrored simultaneously in `src/lib/mock-prisma.ts` (store arrays, relation filtering/includes, unique constraints, cascade/restrict delete rules).
- If modifying `ResourceLevel1`, `ResourceLevel2`, or `University`, also keep `ensureLearningResourcesSchema()` in `src/lib/ensure-learning-resources.ts` idempotent and safe when `$executeRawUnsafe` is absent.

### 2.2 Dual Authentication Transport (Iframe Compatibility)
- The app runs inside embedded iframe previews where third-party cookies may be blocked or delayed.
- **Never** rely solely on cookies on the client or server:
  - Client fetch/XHR calls **must** go through `authFetch`, `useApiFetch`, `apiPost`, `apiUpload`, or `apiUploadWithProgress` (`src/hooks/use-api.ts`) so `Authorization: Bearer <token>` from `sessionStorage` (`courselearn_session_token`) is attached alongside `credentials: "include"`.
  - Server route handlers **must** read identity via `src/lib/auth/index.ts` (`getCurrentUser`, `requireAdmin`, `requireStudent`, `requireUniversity`, `requireUniversityOwner`, `requireInstructor`, `requireUniversityCourseAccess`, `requireAssignedInstructorCourseAccess`).

### 2.3 Strict Role & Instructor Course Scoping
- **`UNIVERSITY` vs `INSTRUCTOR`:**
  - `requireUniversity()` intentionally allows both `UNIVERSITY` owners and **active** `INSTRUCTOR` accounts (`isActive === true`) belonging to a university.
  - `requireUniversityOwner()` allows `UNIVERSITY` owners **only** (use for branding, profile, instructor management, publishing/deleting university-level courses, announcements).
  - Read vs. Write endpoints for curriculum (`topics`, `videos`, `questions`, `materials`, `assignments`) use `requireUniversityCourseAccess(courseId)` or `requireAssignedInstructorCourseAccess(courseId)`—note carefully which mutations restrict specifically to instructors vs owners before changing guards, and always verify `course.universityId === user.universityId` + `canInstructorAccessCourse()`.
  - Deactivated instructors (`isActive === false`) must remain blocked both in `POST /api/auth/login` and `getCurrentUser()`.

### 2.4 Learning Resources 3-Tier Constraint
- Every `University` **must** reference a valid `level1Id` (`ResourceLevel1`) and `level2Id` (`ResourceLevel2`) where `level2.level1Id === level1Id`.
- Deletion of a `ResourceLevel1` or `ResourceLevel2` with assigned universities must remain blocked (`ON DELETE RESTRICT` in Postgres + `mock-prisma` check).

### 2.5 Anti-Seek Progress, Video Assessments & Idempotent Certificates
- **Video Progress (`POST /api/student/progress`):** Never trust client `isCompleted` blindly. Completion requires `effectiveDuration > 0 && lastPosition >= duration - 2 && watchTimeSeconds >= duration * 0.85`.
- **Quiz Security (`GET /api/student/videos/[id]/questions`):** Always strip `correctAnswer` before sending questions to students. Grading happens server-side in `POST /api/student/videos/[id]/assessment` (`>= 70%` pass threshold) and requires prior video completion (`403 VIDEO_NOT_COMPLETED`).
- **Certificates (`issueCertificateIfNeeded()`):** Remain strictly idempotent on `(studentId, courseId)`, honor `CertificateTemplate.isEnabled === false`, require all published videos + video quizzes + **all** published assignments marked `PASSED`, and capture live `PlatformSettings.appName`, `universityName`, and primary active instructor signature.
- **Certificate Rendering:** Never re-introduce Puppeteer/headless browser binaries; certificates render as self-contained printable HTML (`buildCertificateHtml` + `resolvePublicUploadAsDataUri`).

### 2.6 Client Caching & Logout Flush
- After any `POST`/`PUT`/`PATCH`/`DELETE` via `apiPost` or `apiUpload*`, `markApiCacheStale()` automatically triggers background SWR revalidation without blanking screens.
- `student-learning.tsx` registers `registerBeforeLogoutFlush()` so active playback position saves before `clearSessionToken()` fires on logout. Preserve this hook when modifying the player or auth helpers.

---

## 3. Known Codebase Quirks to Watch Out For

1. **Public vs. Dashboard University Route Whitelist (`src/components/public/public-site.tsx`):**
   - `UNIVERSITY_DASHBOARD_SECTIONS` in `public-site.tsx` (lines 25–34) currently lists `"overview"`, `"courses"`, `"materials"`, `"assignments"`, `"submissions"`, `"certificates"`, `"settings"`, `"revenue"`, whereas `UniversityDashboard` supports 17 sections (including `scheduling`, `discussions`, `students`, `course-analytics`, `assessment-analytics`, `announcements`, `instructors`, `branding`, `notifications`). If an unauthenticated visitor deep-links directly to `/#/university/instructors`, `PublicSite` currently routes it as a `<UniversityProfilePage id="instructors" />` lookup rather than redirecting home. Keep that list synchronized if adding or hardening public university profile routes.
2. **Legacy Cookie & Certificate Identifiers:**
   - The session cookie constant is named `lumina_session` and generated certificate numbers start with `LL-...` (`generateCertificateNumber()`). Do not rename them arbitrarily or existing sessions/verifications will break.
3. **Submission Status Normalization:**
   - `prisma/schema.prisma` has a comment `// SUBMITTED | REVIEWED`, while runtime submission review routes accept and write `SUBMITTED`, `PASSED`, and `FAILED` (normalizing `REVIEWED` -> `PASSED`). Always handle both `"PASSED"` and legacy `"REVIEWED"` in queries/aggregations.
4. **Build Configuration (`next.config.ts`):**
   - `typescript.ignoreBuildErrors: true` is active in `next.config.ts` and `npm run build` copies `.next/static` and `public` into `.next/standalone/`. Never assume `next build` alone catches every TS type issue—run `npm run lint` alongside builds.
5. **AuthSwitch `dir="ltr"` Isolation:**
   - `.auth-switch` forces `dir="ltr"` so its sliding `2000px` circular overlay maintains geometry in Arabic mode. Continue translating its text via `useI18n()` without removing `dir="ltr"` on the root container.

---

## 4. UI, Design System & i18n Conventions

- **Color & Contrast Rules (`src/app/globals.css`):**
  - Preserve the Forest-Slate (`#384C4B` / `#3D5250`), Sage-Mist (`#EDF3F2`), and Amber-Gold (`#D49C2F` / `#B37E18`) palette.
  - **Contrast discipline:** Use `--gold` (`#D49C2F` with `#1C2827` text) for solid gold buttons and dark-panel accents; use `--accent` (`#B37E18`) for amber text/icons on white/light cards to maintain WCAG AA contrast.
- **Icons:** Import exclusively from `lucide-react` (`^0.525.0`). Never author raw inline `<svg>` icons.
- **RTL & Bilingual Strings:**
  - Use CSS logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `rounded-s-full`).
  - Add `.rtl-mirror` to directional arrows/chevrons inside RTL layouts and `.ltr-isolate` around emails, URLs, and `LL-...` certificate IDs.
  - All `1,097` keys in `src/lib/i18n/translations.ts` must stay strictly symmetrical between `en` and `ar`. Use `{appName}` interpolation tokens (replaced dynamically by `useI18n().t()`) instead of hardcoding `"CourseLearn"` in user-facing copy.
- **Zero-Data Chart Stability:**
  - Always feed overview charts (`DarkForestPerformanceChart`, `InteractiveDonutPanel`) safe zero-baseline datasets and `emptyLabel` fallbacks so empty databases never crash or render blank boxes.

---

## 5. File Upload & Environment Rules

- **Uploads (`src/lib/storage.ts`):** Save via `saveUploadedFile(file, subDir)` into `public/uploads/<subDir>`. Never bypass extension validation (`ALLOWED_VIDEO_EXT`, `ALLOWED_DOC_EXT`, `ALLOWED_IMAGE_EXT`) or path-traversal guards in `resolvePublicUploadAsDataUri()`.
- **Environment:**
  - Keep secrets (`SESSION_SECRET`, `DATABASE_URL`, `GEMINI_API_KEY`) strictly in server-side modules (`process.env.*`), never in `NEXT_PUBLIC_*`.
  - Development server must bind port `3000` (`npm run dev` -> `next dev -p 3000 -H 0.0.0.0`).
  - Never use `window.alert`, `window.confirm`, or `window.open` (use shadcn dialogs/toasts for iframe safety).

---

## 6. Verification Checklist Before Finishing Any Change

1. **Linting & Static Checks:** Run `npm run lint` (`eslint .`) to verify syntax, hooks rules, and imports.
2. **Production Standalone Build:** Run `npm run build` (`npx prisma generate && next build && cp -r .next/static .next/standalone/.next/ && cp -r public .next/standalone/`).
3. **Database Schema Changes (when using PostgreSQL):** Regenerate client (`npx prisma generate`) and push/migrate (`npm run db:push` or `npm run db:migrate`), plus verify in-memory fallback (`mock-prisma.ts`) still matches.
4. **Role & RTL Smoke Test:** Verify affected flows across Admin, University/Instructor, and Student roles, toggling English (LTR) and Arabic (RTL) and confirming zero-data overview rendering.
