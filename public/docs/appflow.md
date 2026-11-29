# CourseLearn — Application Flows & API Reference (`appflow.md`)

> **Routing Model:** Client Hash SPA (`window.location.hash`) orchestrated by `src/app/page.tsx` + Zustand (`useAppStore`)  
> **Backend API:** **111 Next.js App Router endpoints** under `src/app/api/**`

---

## 1. Application Boot & Client Routing Flow

```
Browser loads / (src/app/layout.tsx -> src/app/page.tsx)
   │
   ├──► Mount Effects (parallel):
   │      ├── GET /api/public/init      (idempotently seeds Admin, Demo Student, Tech University, Learning Resources, Plans)
   │      ├── GET /api/auth/me          (restores session via httpOnly cookie OR sessionStorage Bearer token)
   │      ├── GET /api/public/settings  (hydrates dynamic appName & logoUrl into Zustand & document.title/favicon)
   │      └── parseHash(window.location.hash) -> segments[], query{}
   │
   └──► Auth Loading Complete -> Role & Route Guard Switch:
          ├── authLoading === true                      ──► <FullPageLoader />
          ├── role === "ADMIN"                          ──► Ensure #/admin*    -> <AdminDashboard />
          ├── role === "UNIVERSITY" | "INSTRUCTOR"      ──► Ensure #/university* -> <UniversityDashboard />
          ├── role === "STUDENT"                        ──► Redirect #/admin, #/university, #/login, #/register -> #/student
          │                                                 Otherwise <StudentDashboard /> (allows public #/* too)
          └── role === null (Guest)                     ──► Redirect #/admin*, #/student*, reserved #/university/<section> -> #/
                                                            Allows #/, #/courses, #/plans, #/about, #/login, #/register,
                                                            and #/university/<publicUniversityId> -> <PublicSite />
```

### Authenticated Portal Sections by Hash Route

| Portal | Sections Supported via `/#/<portal>/<section>` |
| :--- | :--- |
| **Admin** (`AdminDashboard`) | `overview` (default), `learning-resources`, `universities`, `universities/:id`, `students`, `courses`, `courses/:id`, `materials`, `assignments`, `submissions`, `plans`, `certificates`, `settings` |
| **University / Instructor** (`UniversityDashboard`) | `overview` (default), `courses`, `courses/:id`, `materials`, `scheduling`, `assignments`, `submissions`, `discussions`, `students`, `course-analytics`, `assessment-analytics`, `announcements`, `instructors`, `certificates`, `branding`, `revenue`, `settings`, `notifications` |
| **Student** (`StudentDashboard`) | `overview` (default), `courses`, `learn/:courseId`, `universities`, `assignments`, `notes`, `bookmarks`, `discussions`, `certificates`, `subscription`, `notifications`, `profile` |

> **Student Subscription Gate:** Sections `overview`, `courses`, `assignments`, `certificates` (and learning entry) check `/api/student/subscription`. If the student's latest paid subscription has `status === "EXPIRED"`, `<ExpiredScreen />` intercepts the view until the student renews via `/api/student/subscription/renew`.

---

## 2. Core End-to-End Business Workflows

### 2.1 Authentication & 2-Step Registration (`AuthSwitch`)
1. **Login (`POST /api/auth/login`):**
   - Validates credentials with `verifyPassword()` (PBKDF2-SHA512 + `timingSafeEqual`).
   - If `user.role === "INSTRUCTOR"`, checks `instructor.isActive`; inactive instructors receive `403`.
   - Signs 7-day HMAC-SHA256 `SessionPayload`, sets `lumina_session` `httpOnly; SameSite=None; Secure` cookie, and returns `{ token, user }`.
   - Client stores `token` in `sessionStorage` (`courselearn_session_token`), clears `apiCache`, optionally saves credentials in `localStorage` (`courselearn_saved_accounts`), and navigates to the role dashboard.
2. **2-Step Student Sign Up (`POST /api/auth/register`):**
   - *Step 1:* Validates `name`, `email`, `password` (`>= 6` chars).
   - *Step 2:* Fetches active plans (`GET /api/public/plans`) and offers paid plans + `"FREE"`.
   - Server hashes password, creates `User` (`role: "STUDENT"`), and if `planId !== "FREE"`, computes `expiryDate = addDurationToDate(now, plan.duration, plan.durationUnit)` and creates an `ACTIVE` `Subscription` snapshot inside a transaction/write sequence.
3. **Logout (`POST /api/auth/logout`):**
   - Executes registered `beforeLogoutFlush()` callback (flushing unsaved video watch position up to `1500ms`), clears `sessionStorage` token and `apiCache`, and expires the `lumina_session` cookie.

### 2.2 Admin 3-Tier Learning Resources Flow
1. **Create Level 1 Sector** (`POST /api/admin/learning-resources` with `type: "level1"`).
2. **Create Level 2 Category** (`POST /api/admin/learning-resources` with `type: "level2"`, selecting parent `level1Id`).
3. **Create / Assign University** (`POST /api/admin/universities` or `PUT /api/admin/universities/[id]`):
   - Backend validates `level1Id` and `level2Id` exist **and** `level2.level1Id === level1Id`; rejects invalid pairs (`400`).
   - Deleting a Sector or Category containing universities is rejected (`409 Conflict` / DB `RESTRICT`).

### 2.3 Video Playback, Anti-Seek Progress & Timed Assessments
1. Student opens `/#/student/learn/:courseId` (`GET /api/student/courses/[id]`).
2. `canStudentAccessCourse()` authorizes `FREE` courses immediately or `PAID` courses if the student holds an `ACTIVE` subscription included in `CoursePlanAccess`.
3. Player restores `lastPosition` from `/api/student/progress` (merged with `localStorage` cache `courselearn_vp_*`) and periodically posts `{ videoId, lastPosition, watchTimeSeconds, duration, isCompleted }`.
4. **Strict Anti-Seek Check (`POST /api/student/progress`):**
   - Completion (`isCompleted: true`) is awarded **only** if:
     - `effectiveDuration > 0`
     - `Math.max(lastPos, existing.lastPosition) >= effectiveDuration - 2`
     - `mergedWatchTime >= effectiveDuration * 0.85`
   - If the client sends `isCompleted: true` prematurely, server returns `rejectedCompletion: true` and keeps `isCompleted: false`.
5. **Timed Video Assessment (`GET /api/student/videos/[id]/questions`, `POST /api/student/videos/[id]/assessment`):**
   - Questions return without `correctAnswer`.
   - Submitting answers requires `VideoProgress.isCompleted === true` (`403 VIDEO_NOT_COMPLETED` otherwise).
   - Server scores answers (`0–100`), sets `passed = score >= 70` (retaining `true` if previously passed), increments `attempts`, and triggers `issueCertificateIfNeeded()`.

### 2.4 Assignment Submission, Grading & Idempotent Certificate Issuance
1. Student uploads assignment deliverable (`POST /api/student/assignments/[id]/submit`), restricted by `allowResubmission` if already submitted. `notifyCourseStaff()` alerts the university owner and assigned active instructors.
2. University Owner, assigned Instructor, or Admin reviews submission (`PATCH /api/university/submissions/[id]/review` or `/api/admin/submissions/[id]/review`):
   - Normalizes status (`PASSED` / `FAILED`; `REVIEWED` -> `PASSED`).
   - Sends student `Notification` (`ASSIGNMENT_GRADED`).
   - Calls `issueCertificateIfNeeded(studentId, courseId)`.
3. **`issueCertificateIfNeeded()` Gates:**
   - Returns early if certificate already exists for `(studentId, courseId)`.
   - Verifies all published videos completed **and** all videos with questions have `passed === true`.
   - If course has published assignments, verifies **every** published assignment has a `PASSED` submission.
   - Verifies `CertificateTemplate` is not explicitly disabled (`isEnabled !== false`).
   - Captures live `PlatformSettings.appName`, `universityName`, primary active assigned instructor `name` + `signatureUrl`, renders template placeholders, generates `LL-<ts>-<hex>`, creates `Certificate`, and notifies student (`CERTIFICATE_ISSUED`).

---

## 3. Complete API Endpoint Directory (111 Routes)

### 3.1 Public, Health & Auth Routes (16 Endpoints)
| Endpoint | Methods | Auth Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `/api` | `GET` | Public | API health/status check |
| `/api/public/init` | `GET` | Public | Idempotent bootstrap of sectors, categories, Tech University, plans, demo users |
| `/api/public/stats` | `GET` | Public | Landing page aggregate counts |
| `/api/public/settings` | `GET` | Public | Platform `appName` & `logoUrl` |
| `/api/public/plans` | `GET` | Public | Active subscription plans list |
| `/api/public/courses` | `GET` | Public | Published courses catalog |
| `/api/public/universities` | `GET` | Public | Partner universities directory (with sector/category metadata) |
| `/api/public/universities/[id]` | `GET` | Public | Single public university profile, courses & instructors |
| `/api/public/certificates/[id]` | `GET` | Public | Verifiable HTML certificate lookup by ID or `certificateNumber` |
| `/api/auth/login` | `POST` | Public | Email/password login -> cookie + Bearer token |
| `/api/auth/register` | `POST` | Public | 2-step student sign up + optional paid plan enrollment |
| `/api/auth/logout` | `POST` | Public | Clear `lumina_session` cookie |
| `/api/auth/me` | `GET` | `getCurrentUser` | Current authenticated user profile (`{ user }`) |
| `/api/auth/profile` | `PUT` | `getCurrentUser` | Update `name`, `phone`, `bio`, `profilePhoto` |
| `/api/auth/password` | `POST` | `getCurrentUser` | Verify current password & set new PBKDF2 hash |
| `/api/notifications` | `GET`, `PATCH` | `getCurrentUser` | Cross-role notification feed & mark-read handler |

### 3.2 Admin Routes (34 Endpoints — Guarded by `requireAdmin`)
| Endpoint | Methods | Purpose |
| :--- | :--- | :--- |
| `/api/admin/overview` | `GET` | Global KPIs, course performance bars, completion buckets, recent feeds |
| `/api/admin/learning-resources` | `GET`, `POST` | Full 3-tier hierarchy tree + create Sector (`level1`) or Category (`level2`) |
| `/api/admin/learning-resources/level1/[id]` | `PUT`, `DELETE` | Update or delete Sector (`DELETE` blocked if universities exist) |
| `/api/admin/learning-resources/level2/[id]` | `PUT`, `DELETE` | Update or delete Category (`DELETE` blocked if universities exist) |
| `/api/admin/universities` | `GET`, `POST` | List/filter universities; create university + owner account under `(level1Id, level2Id)` |
| `/api/admin/universities/[id]` | `GET`, `POST`, `PUT`, `DELETE` | Inspect details, assign/create courses (`POST`), update metadata/category, delete |
| `/api/admin/students` | `GET`, `POST` | List/search students; manually create student accounts |
| `/api/admin/students/[id]` | `GET`, `PUT`, `DELETE` | Student details + progress/subscriptions; edit/delete student |
| `/api/admin/courses` | `GET`, `POST` | List all courses; create course (`universityId`, `CoursePlanAccess`, schedule) |
| `/api/admin/courses/[id]` | `GET`, `PUT`, `DELETE` | Full course detail with curriculum; update or delete course |
| `/api/admin/courses/[id]/publish` | `PATCH` | Toggle `isPublished` |
| `/api/admin/courses/[id]/thumbnail` | `POST` | Multipart upload course thumbnail |
| `/api/admin/courses/[id]/topics` | `GET`, `POST` | List or create topics inside course |
| `/api/admin/courses/[id]/topics/reorder` | `POST` | Persist drag-and-drop topic `displayOrder` |
| `/api/admin/topics/[id]` | `PUT`, `DELETE` | Update or delete topic |
| `/api/admin/courses/[id]/videos` | `GET`, `POST` | List or add video lesson (file upload, YouTube, or URL) |
| `/api/admin/videos/[id]` | `PUT`, `DELETE` | Edit or delete video lesson |
| `/api/admin/videos/[id]/publish` | `PATCH` | Toggle video `isPublished` |
| `/api/admin/materials` | `GET` | Cross-platform learning materials list |
| `/api/admin/courses/[id]/materials` | `GET`, `POST` | Course materials list & file/link upload |
| `/api/admin/materials/[id]` | `PUT`, `DELETE` | Edit or delete learning material |
| `/api/admin/assignments` | `GET` | Cross-platform assignments list |
| `/api/admin/courses/[id]/assignments` | `GET`, `POST` | Course assignments list & creation |
| `/api/admin/assignments/[id]` | `PUT`, `DELETE` | Edit or delete assignment |
| `/api/admin/submissions` | `GET` | Submissions queue filterable by status/course |
| `/api/admin/submissions/[id]` | `GET` | Single submission detail |
| `/api/admin/submissions/[id]/review` | `PATCH` | Grade submission (`PASSED`/`FAILED`), notify student, auto-issue certificate |
| `/api/admin/plans` | `GET`, `POST` | List all plans; create subscription plan |
| `/api/admin/plans/[id]` | `PUT`, `DELETE` | Update or delete plan |
| `/api/admin/plans/[id]/activate` | `PATCH` | Toggle `isActive` on plan |
| `/api/admin/certificates` | `GET` | Audit all issued certificates |
| `/api/admin/certificates/templates` | `GET` | Audit all course certificate templates |
| `/api/admin/courses/[id]/certificate` | `GET`, `PUT` | Read or upsert course `CertificateTemplate` |
| `/api/admin/settings` | `GET`, `POST`, `PUT`, `PATCH` | Read/update `PlatformSettings` (`appName`, logo upload, logo reset) |

*(Note: 34 routes under `/api/admin/**` above — exact count matches the `src/app/api/admin` directory tree.)*

### 3.3 University & Instructor Routes (38 Endpoints)
Guarded by `requireUniversity`, `requireUniversityOwner`, `requireUniversityCourseAccess`, or `requireAssignedInstructorCourseAccess` (see `agents.md` for instructor scoping details).

| Endpoint | Methods | Auth Guard | Purpose |
| :--- | :--- | :--- | :--- |
| `/api/university/overview` | `GET` | `requireUniversity` | Scoped KPIs, course metrics, submission breakdown |
| `/api/university/analytics/overview` | `GET` | `requireUniversity` | Completion & engagement analytics |
| `/api/university/analytics/assessments` | `GET` | `requireUniversity` | Video MCQ quiz scores & attempt analytics |
| `/api/university/revenue` | `GET` | `requireUniversity` | Subscription/plan revenue attribution |
| `/api/university/profile` | `GET`, `POST`, `PUT` | `requireUniversity` / `Owner` | Read or update university profile & logo/cover uploads |
| `/api/university/branding` | `GET`, `POST`, `PUT`, `PATCH` | `requireUniversity` / `Owner` | Dedicated institutional branding & media endpoints |
| `/api/university/instructors` | `GET`, `POST` | `requireUniversity` / `Owner` | List instructors; create instructor account + course assignment |
| `/api/university/instructors/[id]` | `GET`, `PUT`, `DELETE` | `requireUniversity` / `Owner` | Update active state, assigned courses, signature upload, or delete |
| `/api/university/announcements` | `GET`, `POST` | `requireUniversity` / `Owner` | List announcements; publish notice |
| `/api/university/announcements/[id]` | `PUT`, `DELETE` | `requireUniversityOwner` | Update or delete announcement |
| `/api/university/courses` | `GET`, `POST` | `requireUniversity` / `Owner` | List university/assigned courses; create course |
| `/api/university/courses/[id]` | `GET`, `PUT`, `DELETE` | `requireUniversity` / `Owner` | Read course detail; update metadata/scheduling; delete course |
| `/api/university/courses/[id]/publish` | `PATCH` | `requireUniversityOwner` | Publish/unpublish course |
| `/api/university/courses/[id]/thumbnail` | `POST` | `requireUniversityOwner` | Upload course thumbnail |
| `/api/university/courses/[id]/certificate` | `GET`, `PUT` | `requireUniversityCourseAccess` | Manage course `CertificateTemplate` |
| `/api/university/courses/[id]/topics` | `GET`, `POST` | `requireUniversityCourseAccess` | List/create topics |
| `/api/university/courses/[id]/topics/reorder` | `POST` | `requireAssignedInstructorCourseAccess` | Reorder topics |
| `/api/university/topics/[id]` | `PUT`, `DELETE` | `requireAssignedInstructorCourseAccess` | Update/delete topic |
| `/api/university/courses/[id]/videos` | `GET`, `POST` | `requireUniversityCourseAccess` | List/upload/link videos |
| `/api/university/videos/[id]` | `PUT`, `DELETE` | `requireAssignedInstructorCourseAccess` | Update/delete video |
| `/api/university/videos/[id]/publish` | `PATCH` | `requireAssignedInstructorCourseAccess` | Publish/unpublish video |
| `/api/university/videos/[id]/questions` | `GET`, `POST` | `requireUniversityCourseAccess` | List/create timed MCQ `VideoQuestion` items |
| `/api/university/questions/[id]` | `PUT`, `DELETE` | `requireAssignedInstructorCourseAccess` | Update/delete question |
| `/api/university/materials` | `GET` | `requireUniversity` | List scoped learning materials |
| `/api/university/courses/[id]/materials` | `GET`, `POST` | `requireUniversityCourseAccess` | List/upload materials for course |
| `/api/university/materials/[id]` | `PUT`, `DELETE` | `requireAssignedInstructorCourseAccess` | Update/delete material |
| `/api/university/assignments` | `GET` | `requireUniversity` | List scoped assignments |
| `/api/university/courses/[id]/assignments` | `GET`, `POST` | `requireUniversityCourseAccess` | List/create assignment |
| `/api/university/assignments/[id]` | `PUT`, `DELETE` | `requireAssignedInstructorCourseAccess` | Update/delete assignment |
| `/api/university/submissions` | `GET` | `requireUniversity` | List student submissions |
| `/api/university/submissions/[id]` | `GET` | `requireUniversity` | Submission detail |
| `/api/university/submissions/[id]/review` | `PATCH` | `requireUniversity` | Grade submission & auto-issue certificate |
| `/api/university/students` | `GET` | `requireUniversity` | Enrolled/active students within university courses |
| `/api/university/students/[id]` | `GET` | `requireUniversity` | Individual student course progress |
| `/api/university/certificates` | `GET` | `requireUniversity` | Issued certificates for university courses |
| `/api/university/discussions` | `GET` | `requireUniversity` | List course Q&A discussions |
| `/api/university/discussions/[id]` | `GET`, `PUT`, `DELETE` | `requireUniversity` | Pin/lock or delete discussion |
| `/api/university/discussions/[id]/replies` | `POST`, `DELETE` | `requireUniversity` | Post instructor reply or delete reply |

### 3.4 Student Routes (23 Endpoints — Guarded by `requireStudent`)
| Endpoint | Methods | Purpose |
| :--- | :--- | :--- |
| `/api/student/overview` | `GET` | 9-query parallel batch: subscription, stats, progress chart, continue learning, upcoming activities |
| `/api/student/courses` | `GET` | Accessible & catalog courses with progress stats |
| `/api/student/courses/[id]` | `GET` | Full curriculum tree, progress, materials, assignments, certificate status |
| `/api/student/progress` | `GET`, `POST` | Resume playback position; anti-seek 85% completion validation & auto-certificate check |
| `/api/student/recent-activity` | `GET` | Recent lesson/assessment history |
| `/api/student/videos/[id]/questions` | `GET` | Fetch timed quiz questions (strips `correctAnswer`) |
| `/api/student/videos/[id]/assessment` | `GET`, `POST` | Read attempt state; grade quiz (`>= 70%` pass) after video completion |
| `/api/student/assignments` | `GET` | List assignments & submission status across accessible courses |
| `/api/student/assignments/[id]/submit` | `POST` | Upload assignment deliverable (`FormData`) + notify course staff |
| `/api/student/certificates` | `GET` | List earned student certificates |
| `/api/student/certificates/[id]/preview` | `GET` | In-page certificate HTML preview |
| `/api/student/certificates/[id]/pdf` | `GET` | Printable self-contained certificate HTML (`forPrint: true`) |
| `/api/student/subscription` | `GET` | Active/expired subscription status & countdown |
| `/api/student/subscription/renew` | `POST` | Renew or switch subscription plan |
| `/api/student/notes` | `GET`, `POST` | List/create timestamped personal notes |
| `/api/student/notes/[id]` | `PUT`, `DELETE` | Edit/delete note |
| `/api/student/bookmarks` | `GET`, `POST` | List/create video timestamp bookmarks |
| `/api/student/bookmarks/[id]` | `DELETE` | Remove bookmark |
| `/api/student/discussions` | `GET`, `POST` | List/create course Q&A discussions + notify staff |
| `/api/student/discussions/[id]` | `PUT`, `DELETE` | Edit/delete authored discussion |
| `/api/student/discussions/[id]/replies` | `GET`, `POST` | List/post replies in discussion |
| `/api/student/announcements` | `GET` | Published institutional & course announcements |
| `/api/student/notifications` | `GET`, `PATCH` | Student notifications feed & read state |

*(Route Sum: `16` Public/Auth/Notifications + `34` Admin + `38` University + `23` Student = **`111` total `route.ts` files**.)*
