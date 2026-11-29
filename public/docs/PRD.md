# CourseLearn — Product Requirements Document (PRD)

> **Version:** 0.2.1  
> **Platform Type:** Multi-University Online Training & Learning Management System (LMS)  
> **Default Brand:** `CourseLearn` (Admin-configurable white-label branding)  
> **Languages & Direction:** Bilingual English (`en`, LTR) and Arabic (`ar`, full RTL mirroring)

---

## 1. Executive Summary & Product Vision

**CourseLearn** is a multi-institution online training and Learning Management System engineered for higher-education institutions, vocational academies, corporate/government training boards, and independent learners. It bridges **three core operational layers**:

1. **Platform Governance (Super Admin)** — Organizes institutions under a mandatory 3-tier **Learning Resources** taxonomy (Sector -> Category -> University/Institute), administers platform-wide subscription plans, manages white-label branding, oversees courses/materials/assignments/certificates, and monitors cross-platform engagement.
2. **Institutional Delivery (Universities & Instructors)** — Partner universities and education institutes manage institutional profiles, assign course-scoped instructors with electronic signatures, author structured multi-topic curricula (uploaded/YouTube/URL videos + timed MCQ video quizzes + PDF/DOC/PPT/Link materials + assignments + scheduled release dates), grade student submissions, moderate Q&A discussions, publish announcements, and track enrollment, assessment, and revenue analytics.
3. **Guided Student Learning (Students)** — Learners discover public catalogs, enroll via 2-step plan registration (or Free tier), study in a distraction-free 3-rail learning workspace featuring anti-seek video completion enforcement (`>= 85%` watch time), sequential topic unlocking, inline interactive video assessments (`>= 70%` pass score), personal timestamped notes and bookmarks, course Q&A discussions, assignment uploads, and verifiable digital certificates.

### Core Design & Architectural Principles
- **Zero-Data Resilience:** Every dashboard overview (Admin, University, Student) renders calibrated baseline charts, KPI cards, and helpful empty states even in a freshly initialized or zero-record environment.
- **Dual-Persistence Readiness:** Runs against production PostgreSQL via Prisma ORM (`DATABASE_URL`) and seamlessly falls back to a pre-seeded in-memory database (`mock-prisma.ts`) when `DATABASE_URL` is absent.
- **White-Label Portability:** Dynamic `PlatformSettings` (`appName`, `logoUrl`) propagates automatically across metadata, topbars, login screen, translations (`t()` token replacement), and issued certificate HTML/PDF documents.
- **Iframe-Safe Authentication:** Dual session transport (`httpOnly` `SameSite=None; Secure` cookie + `Authorization: Bearer <token>` stored in `sessionStorage`) guarantees compatibility across standalone tabs and embedded previews.

---

## 2. User Personas, Roles & Seeded Credentials

### 2.1 Role Matrix

| Role Code | Persona | Scope | Key Capabilities |
| :--- | :--- | :--- | :--- |
| `ADMIN` | Platform Super Administrator | Global Platform | Manage 3-tier Learning Resources (L1 Sectors, L2 Categories, Universities), CRUD Students, Courses, Topics, Videos, Materials, Assignments, Review Submissions, Subscription Plans, Certificates, Platform Branding (`appName`, `logoUrl`). |
| `UNIVERSITY` | University / Institute Owner | Own University (`universityId`) | Full control of own university's profile & branding, courses, topics, videos, materials, assignments, scheduling, announcements, instructors (create/deactivate/assign courses/signatures), discussions, students, revenue & analytics, certificate templates, submission grading. |
| `INSTRUCTOR` | Course-Scoped Faculty | Assigned Courses (`assignedCourseIds[]`) within Parent University | View scoped university overview & analytics, edit curriculum/topics/videos/questions/materials/assignments for assigned courses only, review submissions for assigned courses, reply/moderate discussions, view students/certificates. Cannot edit university profile, branding, instructors, or publish/delete courses owned by the university owner unless permitted. |
| `STUDENT` | Enrolled Learner | Accessible Courses (`FREE` + active plan `PAID`) | Browse catalog, watch video lessons, complete timed video MCQ quizzes, take timestamped notes & bookmarks, participate in course discussions, submit assignments, renew/switch plans, download/verify earned certificates. |
| *Guest* | Unauthenticated Visitor | Public Routes Only | Browse Landing Page, Course Catalog, Plans, About, Public University Profiles (`/#/university/:id`), Verify Certificates (`/api/public/certificates/[id]`), Sign In / 2-Step Sign Up. |

### 2.2 Pre-Seeded Demo Accounts (`/api/public/init` & `auth-switch.tsx`)

| Role | Email | Password | Pre-Seeded Context |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@courselearn.dev` | `admin123` | Platform Super Admin (`Admin User`) |
| **University** | `tech@courselearn.dev` | `tech123` | Partner Owner for **Tech University** (`Private Sectors` -> `Universities`) |
| **Student** | `demo@courselearn.dev` | `password123` | `Demo Student`, enrolled on active **Standard Plan** (`25 OMR / 3 Months`) |

> **Security Note for Instructors:** Instructor accounts require `Instructor.isActive === true`. Deactivated instructors are blocked at login (`403`) and rejected on subsequent `getCurrentUser()` session resolution.

---

## 3. Functional Requirements by Module

### 3.1 Public Portal & Marketing Site
- **Landing Page (`/#/`):**
  - Hero banner with dynamic platform branding, search CTA, quick stats from `/api/public/stats`, featured partner universities, published courses preview, subscription plan cards, and quick navigation.
- **Public Catalog (`/#/courses`):**
  - Searchable/filterable catalog of published courses (`FREE` and `PAID`), displaying level (`BEGINNER` | `INTERMEDIATE` | `ADVANCED`), topic/video counts, associated plan badges, and partner university attribution.
- **Subscription Plans (`/#/plans`):**
  - Displays active `SubscriptionPlan` cards (`OMR` currency by default), duration (`DAYS` | `WEEKS` | `MONTHS` | `YEARS`), feature/benefit lists, `Most Popular` highlight, and direct deep-link into Sign Up Step 2 (`/#/register?planId=<id>`).
- **Public University Profiles (`/#/university/:id`):**
  - Displays university logo, cover image, sector/category badges, bio, location, contact info, social links, published courses, and instructor roster. Reserved dashboard section slugs (`overview`, `courses`, `materials`, etc.) are guarded against unauthenticated access.
- **About (`/#/about`):** Institutional overview and platform mission.
- **Public Certificate Verification (`/api/public/certificates/[id]`):**
  - Unauthenticated lookup by `certificate.id` or `certificateNumber` (e.g., `LL-...`) returning a self-contained verifiable certificate HTML view with inline base64 logos and electronic signatures.

---

### 3.2 Authentication & 2-Step Registration (`/#/login`, `/#/register`)
- **Unified Sliding Auth Card (`AuthSwitch`):**
  - **Sign In:** Email + password login (`POST /api/auth/login`), password visibility toggle, optional *"Save email & password"* stored in `localStorage` (`courselearn_saved_accounts` max 6 + browser `PasswordCredential` API), saved-account quick chips with delete action, and 3 one-click Demo Credential chips (Admin, University, Student).
  - **Sign Up (2 Steps):**
    - *Step 1:* Name (`>= 2` chars), Email, Password (`>= 6` chars) with validation.
    - *Step 2:* Dynamic radio plan selector fetched from `GET /api/public/plans` plus a **Free** tier option (`planId: "FREE"`). Selecting a paid plan automatically creates an `ACTIVE` `Subscription` record (`addDurationToDate` for accurate month-end and leap-year handling). Submitting creates the `STUDENT` account (`POST /api/auth/register`), saves session token, and routes directly to `/#/student/overview`.
- **Self-Service Profile & Password:** Any authenticated user can update profile metadata (`name`, `phone`, `bio`, `profilePhoto` via `PUT /api/auth/profile`) and rotate passwords (`POST /api/auth/password`).

---

### 3.3 Admin Console (`/#/admin/*`)
1. **Overview (`overview`):**
   - KPI summary cards: Total Students, Courses (Free vs. Paid), Universities, Active vs. Expired Subscriptions, Video Lessons, Pending Assignment Reviews, Certificates Issued.
   - Interactive Recharts dashboards (`DarkForestPerformanceChart` for Course Performance with Bars/Trend toggle & `InteractiveDonutPanel` for Student Completion Buckets + Zero-data baseline mode).
   - Recent activity feeds (Students, Courses, Submissions, Certificates).
2. **Learning Resources — 3-Tier Institutional Taxonomy (`learning-resources`, `universities`, `universities/:id`):**
   - **Level 1 (Sectors):** e.g., *Private Sectors*, *Government Sectors* (`name`, `description`, `displayOrder`).
   - **Level 2 (Categories under Level 1):** e.g., *Universities*, *Education Institutes* under *Private Sectors*; *Public Universities* under *Government Sectors*.
   - **Level 3 (Universities / Education Institutes):** Every university **must** be assigned to a valid `(level1Id, level2Id)` pair where `level2.level1Id === level1Id`. Database enforces `NOT NULL` and `ON DELETE RESTRICT`, preventing deletion of a sector or category that still owns assigned universities.
   - Admin can create universities with login credentials (`email`, `password`), contact/location/social metadata, and inspect or manage university courses/details via `/#/admin/universities/:id`.
3. **Students (`students`):** List, search, inspect individual student progress/subscriptions (`GET/PUT/DELETE /api/admin/students/[id]`), or provision new student accounts.
4. **Courses & Curriculum Editor (`courses`, `courses/:id`):**
   - Full CRUD for courses (`universityId` assignment, `FREE`/`PAID`, `CoursePlanAccess` multi-plan linking, `level`, `category`, `availabilityMode`: `ALWAYS` | `SCHEDULED` | `LIMITED`, `startDate`, `endDate`, `enrollmentOpen`).
   - Publish/unpublish toggle (`PATCH /api/admin/courses/[id]/publish`), thumbnail upload (`POST /api/admin/courses/[id]/thumbnail`), topic creation & drag-and-drop reordering (`@dnd-kit`), video lesson authoring (`UPLOAD` | `YOUTUBE` | `URL`), learning materials, assignments, and per-course certificate template settings.
5. **Materials (`materials`), Assignments (`assignments`), Submissions (`submissions`):**
   - Cross-platform repositories and grading queue. Admin can review submissions (`PATCH /api/admin/submissions/[id]/review`) with `PASSED` / `FAILED` verdict and review notes, triggering student notifications and automatic certificate eligibility checks.
6. **Subscription Plans (`plans`):**
   - Manage `SubscriptionPlan` catalog (`name`, `price`, `currency`, `duration`, `durationUnit`, `features[]`, `benefits[]`, `isPopular`, `isActive`).
7. **Certificates (`certificates`):**
   - Audit issued certificates and inspect per-course `CertificateTemplate` configurations.
8. **Platform Settings (`settings`):**
   - Configure white-label `appName` and upload/reset platform `logoUrl` (`GET/POST/PUT/PATCH /api/admin/settings`).

---

### 3.4 University & Instructor Portal (`/#/university/*`)
Supports 17 navigable sections (`overview`, `courses`, `courses/:id`, `materials`, `scheduling`, `assignments`, `submissions`, `discussions`, `students`, `course-analytics`, `assessment-analytics`, `announcements`, `instructors`, `certificates`, `branding`, `revenue`, `settings`, `notifications`):
1. **Overview (`overview`):** Scoped KPIs (courses, published/draft split, active students, video lessons, pending reviews, certificates), `DarkForestPerformanceChart` (Course Lessons/Assignments/Certificates), and `InteractiveDonutPanel` (Submission Status Breakdown).
2. **Course Authoring (`courses`, `courses/:id`):**
   - Owner creates/publishes/deletes university courses and uploads thumbnails.
   - Owner & assigned Instructors edit Topics (`releaseDate` drip scheduling + drag-and-drop reorder), Video Lessons (`UPLOAD` `.mp4/.webm/.mov/.mkv`, `YOUTUBE`, external `URL`, publish toggle), Interactive `VideoQuestion` items (timestamped MCQs with options JSON & correct answer index), Learning Materials (`PDF` | `DOC` | `PRESENTATION` | `LINK`), Assignments (`instructions`, attachment `fileUrl`, `dueDate`, `allowResubmission`), and Certificate Templates.
3. **Scheduling (`scheduling`):** Configure course `availabilityMode` (`ALWAYS` | `SCHEDULED` | `LIMITED`), enrollment windows, and topic `releaseDate` drip schedules.
4. **Instructors (`instructors` — University Owner only):**
   - Provision `INSTRUCTOR` user accounts linked to the university, toggle `isActive`, assign/unassign specific `assignedCourseIds`, and upload an electronic `signatureUrl` PNG/SVG rendered on student completion certificates.
5. **Submissions & Grading (`submissions`):** Filter and grade submissions (`PASSED` | `FAILED`, with `REVIEWED` normalized to `PASSED`), inspect uploaded files, add feedback notes, notify students, and trigger `issueCertificateIfNeeded()`.
6. **Analytics (`course-analytics`, `assessment-analytics`, `revenue`):**
   - Course completion funnels, student enrollment tables (`students`), per-video MCQ pass/fail scores and attempt metrics (`assessment-analytics`), and subscription revenue attribution (`revenue`).
7. **Community & Communications (`discussions`, `announcements`, `notifications`):**
   - Pin/lock threads, post official replies (`isInstructor: true`), publish university-wide or course-specific announcements with optional attachments, and receive staff notifications when students post questions or submit assignments.
8. **Branding & Profile (`branding`, `settings` — Owner only):** Update university logo, cover image, contact details, location, and social links.

---

### 3.5 Student Learning Hub (`/#/student/*`)
1. **Subscription Guard (`StudentDashboard`):**
   - Protected routes (`overview`, `courses`, `assignments`, `certificates`, `learn/:courseId`) validate `Subscription.status`. When a student's latest paid subscription expires, an `ExpiredScreen` prompts renewal without losing prior progress. Free courses remain accessible when no paid plan is required.
2. **Overview (`overview`):**
   - Personalized greeting, active subscription countdown (`remainingDays`, `elapsedPercent`), KPI summary cards, `DarkForestPerformanceChart` (Course Progress % & Lessons Completed vs. Total), `InteractiveDonutPanel` (Available Courses breakdown: Completed / In Progress / Not Started), **Continue Learning** resume cards, and **Upcoming Activities** queue (overdue assignments first + pending assessments).
3. **Courses & Catalog (`courses`, `universities`):** Browse accessible & locked courses, filter by university/category/access type, or explore partner universities.
4. **3-Rail Learning Workspace (`/#/student/learn/:courseId`):**
   - **Left Rail (`56px` compact icon rail):** Quick switch between Overview/Curriculum, Notes, Bookmarks, Discussions, Materials, Assignments.
   - **Center Stage:**
     - **Video Player:** Supports HTML5 uploaded/URL videos and embedded YouTube IFrame API playback. Tracks exact `lastPosition` and accumulated `watchTimeSeconds`, caches snapshots in `localStorage`, and flushes progress before logout (`registerBeforeLogoutFlush`).
     - **Anti-Seek Completion Policy (`POST /api/student/progress`):** A lesson is marked `isCompleted: true` **only** when `duration > 0`, `lastPosition >= duration - 2`, AND `watchTimeSeconds >= duration * 0.85`. Skipping to the end without genuinely watching `85%` returns `rejectedCompletion: true` and keeps the lesson incomplete.
     - **Interactive Timed Video Assessment:** When a video has `VideoQuestion` items, prompts appear at timestamps (or in the quiz tab). Students must complete watching the video first (`403 VIDEO_NOT_COMPLETED` otherwise) and score **`>= 70%`** (`POST /api/student/videos/[id]/assessment`) to unlock the next topic and satisfy certificate rules. Retakes increment `attempts` while preserving prior `passed = true`.
     - **Tabs below player:** Lesson Description, Learning Materials, Timestamped Personal Notes (CRUD), Timestamped Bookmarks (jump-to-second), Course Q&A Discussions & Replies, Assignments & File Submission.
   - **Right Rail (`300px`):** Sequential topic accordion (`releaseDate` + prior-topic completion locking) showing completion checkmarks, quiz status, and overall course progress.
5. **Assignments (`assignments`):** Track due dates, upload solutions (`.pdf`, `.doc`, `.docx`, `.ppt`, `.pptx`, `.txt`, or images depending on endpoint validation), view status (`SUBMITTED` | `PASSED` | `FAILED`), and resubmit if `allowResubmission: true`.
6. **Certificates (`certificates`):**
   - **Idempotent Auto-Issuance (`issueCertificateIfNeeded`):** Triggered automatically upon completing the final video/assessment OR upon an instructor/admin marking the final assignment `PASSED`. Requires: (a) all published videos watched and their quizzes passed; (b) if published assignments exist, **all** marked `PASSED`; (c) `CertificateTemplate` absent or `isEnabled = true`.
   - Captures `LL-<base36-ts>-<hex>` certificate number, `PlatformSettings.appName`, `universityName`, and primary assigned instructor's `name` + `signatureUrl`.
   - Students can preview in-browser, open self-contained printable PDF view (`/api/student/certificates/[id]/pdf` via `window.print()`), or share `/api/public/certificates/[id]`.
7. **Study Tools & Account (`notes`, `bookmarks`, `discussions`, `notifications`, `subscription`, `profile`):** Unified cross-course management, plan renewal (`POST /api/student/subscription/renew`), notification read/mark-all-read, and profile editing.

---

## 4. Non-Functional Requirements

| Category | Requirement & Implementation |
| :--- | :--- |
| **Security & Auth** | PBKDF2-SHA512 (`120,000` iterations, `64`-byte key, `16`-byte random salt, `crypto.timingSafeEqual`), HMAC-SHA256 signed 7-day tokens, strict server-side role & course-ownership guards, quiz answer stripping on student `GET /questions`, HTML escaping on certificate templates. |
| **Accessibility & i18n** | Full English (`en`) and Arabic (`ar`) localization (`1,097` paired keys in `translations.ts`), dynamic `dir="rtl"` & `Noto_Kufi_Arabic` font activation, WCAG-compliant amber-on-light (`#B37E18`) vs. gold-on-dark (`#D49C2F`) contrast, keyboard focus rings, `prefers-reduced-motion` support. |
| **Performance** | Client SWR cache (`useApiFetch`, 15s fresh window, request deduplication, 25s `AbortController`, automatic retry on `5xx`), parallelized `Promise.all` API queries (e.g., 9-batch parallel overview query), `output: "standalone"` production bundle. |
| **Responsiveness** | Fluid layout across mobile (`375px+` with student `MobileBottomNav` and slide-over portal drawers), tablet, and desktop (`1024px+` persistent `256px` sidebar + 3-rail player). |
| **Zero-Error Resilience** | All charts and overviews gracefully handle empty/zero counts with baseline visuals and actionable empty-state cards; local `public/uploads/` paths resolve safely against directory traversal. |
