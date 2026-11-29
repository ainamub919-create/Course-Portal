# CourseLearn — Database Schema Reference (`schema.md`)

> **Database Provider:** PostgreSQL (`prisma/schema.prisma`) with pre-seeded in-memory parity engine (`src/lib/mock-prisma.ts`)  
> **Total Models:** **26 Prisma Models**  
> **ID Strategy:** CUID strings (`@id @default(cuid())`), except singleton `PlatformSettings` (`@id @default("default")`).

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    User ||--o| University : "owns (role=UNIVERSITY)"
    User ||--o| Instructor : "linked profile (role=INSTRUCTOR)"
    User ||--o{ Subscription : "enrolls"
    User ||--o{ VideoProgress : "tracks"
    User ||--o{ VideoAssessment : "takes"
    User ||--o{ AssignmentSubmission : "submits"
    User ||--o{ Certificate : "earns"
    User ||--o{ Note : "writes"
    User ||--o{ Bookmark : "saves"
    User ||--o{ Discussion : "starts"
    User ||--o{ Reply : "posts"
    User ||--o{ Notification : "receives"

    ResourceLevel1 ||--o{ ResourceLevel2 : "contains (Cascade)"
    ResourceLevel1 ||--o{ University : "classifies (Restrict)"
    ResourceLevel2 ||--o{ University : "categorizes (Restrict)"

    University ||--o{ Course : "offers (Cascade)"
    University ||--o{ Instructor : "employs (Cascade)"
    University ||--o{ Announcement : "publishes (Cascade)"

    SubscriptionPlan ||--o{ Subscription : "billed via"
    SubscriptionPlan ||--o{ CoursePlanAccess : "unlocks"
    Course ||--o{ CoursePlanAccess : "restricted to"

    Course ||--o{ Topic : "organizes"
    Course ||--o{ VideoLesson : "contains"
    Course ||--o{ LearningMaterial : "attaches"
    Course ||--o{ Assignment : "evaluates"
    Course ||--o| CertificateTemplate : "configures"
    Course ||--o{ Certificate : "awards"
    Course ||--o{ Discussion : "hosts"
    Course ||--o{ Announcement : "scoped notices"

    Topic ||--o{ VideoLesson : "groups (Cascade)"
    Topic ||--o{ LearningMaterial : "groups (SetNull)"

    VideoLesson ||--o{ VideoProgress : "measured by"
    VideoLesson ||--o{ VideoQuestion : "quizzes"
    VideoLesson ||--o{ VideoAssessment : "graded in"

    Assignment ||--o{ AssignmentSubmission : "collects"
    Discussion ||--o{ Reply : "threads"
```

---

## 2. Core Identity & Institutional Hierarchy (Models 1–4)

### 2.1 `User`
Central authentication & profile record for all four roles.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | Primary key |
| `email` | `String` | `@unique` | Normalized lowercase on login/register |
| `passwordHash` | `String` | Required | `pbkdf2$120000$sha512$<salt>$<hash>` |
| `name` | `String` | Required | Display name |
| `role` | `String` | `@default("STUDENT")` | `"STUDENT" \| "ADMIN" \| "UNIVERSITY" \| "INSTRUCTOR"` |
| `phone` | `String?` | Optional | Contact phone |
| `bio` | `String?` | Optional | Profile biography |
| `profilePhoto` | `String?` | Optional | `/uploads/...` or URL |
| `createdAt` | `DateTime` | `@default(now())` | |
| `updatedAt` | `DateTime` | `@updatedAt` | |

- **Relations:** `university?`, `instructor?`, `subscriptions[]`, `videoProgress[]`, `submissions[]`, `certificates[]`, `videoAssessments[]`, `notes[]`, `bookmarks[]`, `discussions[]`, `replies[]`, `notifications[]`.

### 2.2 `ResourceLevel1` (Learning Resources — Tier 1 Sector)
Top-level institutional classification (e.g., *Private Sectors*, *Government Sectors*).

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `name` | `String` | Required | Sector title |
| `description` | `String?` | Optional | Sector description |
| `displayOrder` | `Int` | `@default(0)` | Sort order |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Relations:** `level2Items: ResourceLevel2[]` (`Cascade`), `universities: University[]` (`Restrict`).

### 2.3 `ResourceLevel2` (Learning Resources — Tier 2 Category)
Sub-category strictly parented under a `ResourceLevel1` sector (e.g., *Universities*, *Education Institutes*).

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `level1Id` | `String` | FK -> `ResourceLevel1(id)` (`onDelete: Cascade`) | Parent sector |
| `name` | `String` | Required | Category name |
| `description` | `String?` | Optional | |
| `displayOrder` | `Int` | `@default(0)` | Sort order |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Index:** `@@index([level1Id])`

### 2.4 `University` (Learning Resources — Tier 3 Institute)
Institutional tenant owning courses, instructors, and announcements. **Must** belong to a matching `(level1Id, level2Id)` pair.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `name` | `String` | Required | University / institute name |
| `logo` | `String?` | Optional | Brand logo path/URL |
| `coverImage` | `String?` | Optional | Public profile banner |
| `description` | `String?` | Optional | Overview bio |
| `website` / `contactEmail` / `contactPhone` / `location` | `String?` | Optional | Public & contact metadata |
| `socialLinks` | `String?` | Optional JSON | `{ twitter, facebook, linkedin, instagram }` |
| `userId` | `String` | `@unique`, FK -> `User(id)` (`onDelete: Cascade`) | Owner account |
| `level1Id` | `String` | FK -> `ResourceLevel1(id)` (`onDelete: Restrict`) | Required Sector |
| `level2Id` | `String` | FK -> `ResourceLevel2(id)` (`onDelete: Restrict`) | Required Category |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Indexes:** `@@index([userId])`, `@@index([level1Id])`, `@@index([level2Id])`
- **Relations:** `user`, `level1`, `level2`, `courses[]`, `instructors[]`, `announcements[]`.

### 2.5 `Instructor`
Course-scoped faculty profile linked to a `User` (`role: "INSTRUCTOR"`) and parent `University`.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `universityId` | `String` | FK -> `University(id)` (`onDelete: Cascade`) | Parent institute |
| `userId` | `String` | `@unique`, FK -> `User(id)` (`onDelete: Cascade`) | Login user account |
| `isActive` | `Boolean` | `@default(true)` | Inactive instructors blocked at login & session checks |
| `assignedCourseIds` | `String` | `@default("[]")` | JSON array of `Course.id` strings |
| `signatureUrl` | `String?` | Optional | Electronic signature rendered on earned certificates |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Index:** `@@index([universityId])`

---

## 3. Subscriptions & Monetization (Models 6–8)

### 3.1 `SubscriptionPlan`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `name` | `String` | Required | Plan display title |
| `description` | `String?` | Optional | Short plan summary |
| `price` | `Float` | Required | Plan price |
| `currency` | `String` | `@default("OMR")` | Currency code |
| `duration` | `Int` | `@default(1)` | Duration count |
| `durationUnit` | `String` | `@default("MONTHS")` | `"DAYS" \| "WEEKS" \| "MONTHS" \| "YEARS"` |
| `features` | `String` | `@default("[]")` | JSON string array |
| `benefits` | `String` | `@default("[]")` | JSON string array |
| `isActive` | `Boolean` | `@default(true)` | Visible in registration & renewal |
| `isPopular` | `Boolean` | `@default(false)` | Highlights plan badge |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

### 3.2 `Subscription`
Snapshots plan attributes at enrollment time so historical records remain immutable when plans change.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `studentId` | `String` | FK -> `User(id)` (`onDelete: Cascade`) | Enrolled student |
| `planId` | `String` | FK -> `SubscriptionPlan(id)` | Reference plan |
| `planName` | `String` | Required | Snapshot name |
| `planPrice` | `Float` | Required | Snapshot price |
| `planCurrency` | `String` | Required | Snapshot currency |
| `planDuration` | `Int` | Required | Snapshot duration |
| `planDurationUnit` | `String` | Required | Snapshot unit |
| `startDate` | `DateTime` | `@default(now())` | Activation date |
| `expiryDate` | `DateTime` | Required | Calculated via `addDurationToDate()` |
| `status` | `String` | `@default("ACTIVE")` | `"ACTIVE" \| "EXPIRED"` (lazily synced vs `now`) |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Indexes:** `@@index([studentId])`, `@@index([status])`

### 3.3 `CoursePlanAccess`
Join table mapping `PAID` courses to eligible subscription plans.

| Field | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` |
| `courseId` | `String` | FK -> `Course(id)` (`onDelete: Cascade`) |
| `planId` | `String` | FK -> `SubscriptionPlan(id)` (`onDelete: Cascade`) |

- **Compound Unique:** `@@unique([courseId, planId])`

---

## 4. Courses, Curriculum & Content Delivery (Models 9–12)

### 4.1 `Course`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `title` | `String` | Required | Course title |
| `description` | `String?` | Optional | |
| `thumbnail` | `String?` | Optional | Image path or URL |
| `category` | `String?` | Optional | Subject category |
| `level` | `String` | `@default("BEGINNER")` | `"BEGINNER" \| "INTERMEDIATE" \| "ADVANCED"` |
| `accessType` | `String` | `@default("FREE")` | `"FREE" \| "PAID"` |
| `isPublished` | `Boolean` | `@default(false)` | Public/student visibility flag |
| `universityId` | `String?` | FK -> `University(id)` (`onDelete: Cascade`) | Owning institution |
| `startDate` / `endDate` | `DateTime?` | Optional | Course availability schedule window |
| `availabilityMode` | `String` | `@default("ALWAYS")` | `"ALWAYS" \| "SCHEDULED" \| "LIMITED"` |
| `enrollmentOpen` | `Boolean` | `@default(true)` | Toggle enrollment availability |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Index:** `@@index([universityId])`

### 4.2 `Topic`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `courseId` | `String` | FK -> `Course(id)` (`onDelete: Cascade`) | |
| `title` | `String` | Required | Topic/module heading |
| `description` | `String?` | Optional | |
| `displayOrder` | `Int` | `@default(0)` | Reorderable via `@dnd-kit` |
| `releaseDate` | `DateTime?` | Optional | Drip-release unlock date |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Index:** `@@index([courseId])`

### 4.3 `VideoLesson`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `courseId` | `String` | FK -> `Course(id)` (`onDelete: Cascade`) | |
| `topicId` | `String` | FK -> `Topic(id)` (`onDelete: Cascade`) | |
| `title` | `String` | Required | |
| `description` | `String?` | Optional | |
| `source` | `String` | `@default("UPLOAD")` | `"UPLOAD" \| "YOUTUBE" \| "URL"` |
| `videoUrl` | `String` | Required | Local `/uploads/videos/...`, YouTube link/ID, or MP4 URL |
| `thumbnail` | `String?` | Optional | |
| `displayOrder` | `Int` | `@default(0)` | |
| `isPublished` | `Boolean` | `@default(true)` | |
| `duration` | `Int` | `@default(0)` | Seconds |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Indexes:** `@@index([courseId])`, `@@index([topicId])`

### 4.4 `LearningMaterial`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `courseId` | `String` | FK -> `Course(id)` (`onDelete: Cascade`) | |
| `topicId` | `String?` | FK -> `Topic(id)` (`onDelete: SetNull`) | Optional topic scoping |
| `title` / `description` | `String` / `String?` | | |
| `type` | `String` | `@default("PDF")` | `"PDF" \| "DOC" \| "PRESENTATION" \| "LINK"` |
| `fileUrl` | `String` | Required | Uploaded document path or URL |
| `isPublished` | `Boolean` | `@default(true)` | |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Index:** `@@index([courseId])`

---

## 5. Progress Tracking, Assessments & Assignments (Models 13–17)

### 5.1 `VideoProgress`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `studentId` | `String` | FK -> `User(id)` (`onDelete: Cascade`) | |
| `videoId` | `String` | FK -> `VideoLesson(id)` (`onDelete: Cascade`) | |
| `lastPosition` | `Float` | `@default(0)` | Resume second marker |
| `watchTimeSeconds` | `Float` | `@default(0)` | Max accumulated watch duration across sessions |
| `duration` | `Float` | `@default(0)` | Known media duration |
| `isCompleted` | `Boolean` | `@default(false)` | Server-validated (`lastPosition >= duration - 2 && watchTimeSeconds >= duration * 0.85`) |
| `completedAt` | `DateTime?` | Optional | Timestamp of completion transition |
| `updatedAt` | `DateTime` | `@updatedAt` | Drives "Continue Learning" recency |

- **Constraints:** `@@unique([studentId, videoId])`, `@@index([studentId])`

### 5.2 `VideoQuestion`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `videoId` | `String` | FK -> `VideoLesson(id)` (`onDelete: Cascade`) | |
| `question` | `String` | Required | Prompt text |
| `options` | `String` | `@default("[]")` | JSON array of option strings |
| `correctAnswer` | `Int` | `@default(0)` | Zero-based option index (stripped on student `GET`) |
| `timestamp` | `Float` | `@default(0)` | Trigger second in video |
| `displayOrder` | `Int` | `@default(0)` | |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Index:** `@@index([videoId])`

### 5.3 `VideoAssessment`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `studentId` | `String` | FK -> `User(id)` (`onDelete: Cascade`) | |
| `videoId` | `String` | FK -> `VideoLesson(id)` (`onDelete: Cascade`) | |
| `score` | `Int` | `@default(0)` | Percentage `0–100` |
| `passed` | `Boolean` | `@default(false)` | `true` when `score >= 70` (retakes preserve prior pass) |
| `answers` | `String` | `@default("[]")` | JSON: `[{ questionId, selectedAnswer, correct }]` |
| `attempts` | `Int` | `@default(1)` | Incremented on retake |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Constraints:** `@@unique([studentId, videoId])`, `@@index([studentId])`

### 5.4 `Assignment`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `courseId` | `String` | FK -> `Course(id)` (`onDelete: Cascade`) | |
| `title` | `String` | Required | |
| `description` / `instructions` / `fileUrl` | `String?` | Optional | |
| `dueDate` | `DateTime?` | Optional | |
| `isPublished` | `Boolean` | `@default(true)` | |
| `allowResubmission` | `Boolean` | `@default(false)` | Controls student re-upload capability |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Index:** `@@index([courseId])`

### 5.5 `AssignmentSubmission`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `assignmentId` | `String` | FK -> `Assignment(id)` (`onDelete: Cascade`) | |
| `studentId` | `String` | FK -> `User(id)` (`onDelete: Cascade`) | |
| `fileUrl` | `String` | Required | Uploaded submission file |
| `submittedAt` | `DateTime` | `@default(now())` | |
| `status` | `String` | `@default("SUBMITTED")` | Runtime values: `"SUBMITTED" \| "PASSED" \| "FAILED"` (legacy `"REVIEWED"` normalizes to `"PASSED"`) |
| `reviewNotes` | `String?` | Optional | Grader feedback |
| `reviewedAt` | `DateTime?` | Optional | |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

- **Constraints:** `@@unique([assignmentId, studentId])`, `@@index([studentId])`, `@@index([assignmentId])`

---

## 6. Certification & Platform Branding (Models 18–20)

### 6.1 `CertificateTemplate`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `courseId` | `String` | `@unique`, FK -> `Course(id)` (`onDelete: Cascade`) | 1:1 with Course |
| `isEnabled` | `Boolean` | `@default(true)` | `false` disables auto-issuance |
| `title` | `String` | `@default("Certificate of Completion")` | |
| `bodyText` | `String` | Supports `{{studentName}}`, `{{courseName}}`, `{{issueDate}}`, `{{certificateNumber}}`, `{{organizationName}}`, `{{universityName}}`, `{{instructorName}}` | |
| `organizationName` | `String` | `@default("CourseLearn")` | |
| `layout` | `String` | `@default("CLASSIC")` | |
| `templateRef` | `String?` | Optional | |
| `createdAt` / `updatedAt` | `DateTime` | Auto | |

### 6.2 `Certificate`
Immutable snapshot issued once per `(studentId, courseId)` pair upon passing all completion rules.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default(cuid())` | |
| `studentId` | `String` | FK -> `User(id)` (`onDelete: Cascade`) | |
| `courseId` | `String` | FK -> `Course(id)` (`onDelete: Cascade`) | |
| `templateTitle` / `templateText` | `String` | Required | Rendered template text |
| `organizationName` | `String` | Required | Captured `PlatformSettings.appName` |
| `universityName` | `String?` | Optional | Captured partner institute name |
| `instructorName` | `String?` | Optional | Primary assigned active instructor |
| `instructorSignatureUrl` | `String?` | Optional | Captured instructor signature |
| `certificateNumber` | `String` | `@unique` | Format: `LL-<base36-timestamp>-<8hex>` |
| `issuedAt` / `createdAt` | `DateTime` | `@default(now())` | |

- **Constraints:** `@@unique([studentId, courseId])`, `@@index([studentId])`

### 6.3 `PlatformSettings`
| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `String` | `@id @default("default")` | Singleton row |
| `appName` | `String` | `@default("CourseLearn")` | White-label platform name |
| `logoUrl` | `String?` | Optional | Uploaded brand logo |
| `updatedAt` | `DateTime` | `@updatedAt` | |

---

## 7. Student Study Tools, Community & Notifications (Models 21–26)

### 7.1 `Note`
- Fields: `id`, `studentId` (FK `User` Cascade), `courseId`, `topicId?`, `videoId?`, `videoTimestamp? (Float)`, `content`, `createdAt`, `updatedAt`.
- Indexes: `@@index([studentId])`, `@@index([courseId])`.

### 7.2 `Bookmark`
- Fields: `id`, `studentId` (FK `User` Cascade), `courseId`, `topicId?`, `videoId?`, `videoTimestamp? (Float)`, `label?`, `createdAt`.
- Indexes: `@@index([studentId])`, `@@index([courseId])`.

### 7.3 `Discussion`
- Fields: `id`, `courseId` (FK `Course` Cascade), `authorId` (FK `User` Cascade), `title`, `content`, `isPinned (false)`, `isLocked (false)`, `createdAt`, `updatedAt`.
- Index: `@@index([courseId])`.

### 7.4 `Reply`
- Fields: `id`, `discussionId` (FK `Discussion` Cascade), `authorId` (FK `User` Cascade), `content`, `isInstructor (false)`, `createdAt`, `updatedAt`.
- Index: `@@index([discussionId])`.

### 7.5 `Announcement`
- Fields: `id`, `universityId` (FK `University` Cascade), `courseId?` (FK `Course` Cascade), `title`, `content`, `attachmentUrl?`, `isPublished (false)`, `publishedAt?`, `createdAt`, `updatedAt`.
- Indexes: `@@index([universityId])`, `@@index([courseId])`.

### 7.6 `Notification`
- Fields: `id`, `studentId` (FK `User` Cascade — reused across students, university owners, and instructors), `type`, `title`, `content`, `relatedId?`, `isRead (false)`, `createdAt`.
- Indexes: `@@index([studentId])`, `@@index([isRead])`.

---

## 8. `mock-prisma.ts` In-Memory Parity Notes

When `DATABASE_URL` is unset, `src/lib/mock-prisma.ts` replicates all 26 models in memory on `globalThis.__mockPrismaStore` so hot-reloads preserve state during dev sessions:
- Enforces `@unique` and compound keys (`@@unique([studentId, videoId])`, `@@unique([assignmentId, studentId])`, `@@unique([studentId, courseId])`, `@@unique([courseId, planId])`).
- Simulates `ON DELETE RESTRICT` when deleting a `ResourceLevel1` or `ResourceLevel2` that still has referenced `University` rows, and cascades deletes across `Course`, `Topic`, `VideoLesson`, `Assignment`, `Discussion`, and `Instructor` (`Instructor` deletion also removes its backing `User` record in `mock-prisma` and API delete handlers).
