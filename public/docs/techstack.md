# CourseLearn — Tech Stack & Infrastructure (`techstack.md`)

> **Application Package:** `nextjs_tailwind_shadcn_ts` v`0.2.1`  
> **Deployment Mode:** Next.js Standalone Server (`node .next/standalone/server.js`) on Port `3000`

---

## 1. Core Runtime & Framework Stack

| Layer | Technology | Exact Version (`package.json`) | Purpose |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js (App Router) | `^16.1.1` | Full-stack React framework, API routes (`src/app/api/**`), standalone production server |
| **UI Runtime** | React & React DOM | `^19.0.0` | Component rendering (`reactStrictMode: false` in `next.config.ts`) |
| **Language** | TypeScript | `^5` (`@types/node` `26.6.6`) | End-to-end static typing across schema, API routes, stores, and UI |
| **Styling Engine** | Tailwind CSS + PostCSS | `^4` (`@tailwindcss/postcss ^4`) | CSS-first styling (`@import "tailwindcss";` in `globals.css`) |
| **Animation CSS** | `tw-animate-css` & `tailwindcss-animate` | `^1.3.5` / `^1.0.7` | CSS keyframe utilities and Radix open/close animations |
| **Motion** | `framer-motion` | `^12.23.2` | Rich interactive transitions alongside CSS keyframes |
| **ORM & Database** | Prisma (`prisma` & `@prisma/client`) + PostgreSQL | `^6.11.1` | PostgreSQL schema & typed queries with in-memory `mock-prisma.ts` fallback |
| **Linting** | ESLint + `eslint-config-next` | `^9` / `^16.1.1` | Code quality and syntax/import verification (`npm run lint`) |

---

## 2. Complete Dependency Inventory (`package.json`)

### 2.1 UI Primitives & Icons
- **Radix UI Primitives (shadcn/ui `new-york`):**
  - `@radix-ui/react-accordion` (`^1.2.11`), `react-alert-dialog` (`^1.1.14`), `react-aspect-ratio` (`^1.1.7`), `react-avatar` (`^1.1.10`), `react-checkbox` (`^1.3.2`), `react-collapsible` (`^1.1.11`), `react-context-menu` (`^2.2.15`), `react-dialog` (`^1.1.14`), `react-dropdown-menu` (`^2.1.15`), `react-hover-card` (`^1.1.14`), `react-label` (`^2.1.7`), `react-menubar` (`^1.1.15`), `react-navigation-menu` (`^1.2.13`), `react-popover` (`^1.1.14`), `react-progress` (`^1.1.7`), `react-radio-group` (`^1.3.7`), `react-scroll-area` (`^1.2.9`), `react-select` (`^2.2.5`), `react-separator` (`^1.1.7`), `react-slider` (`^1.3.5`), `react-slot` (`^1.2.3`), `react-switch` (`^1.2.5`), `react-tabs` (`^1.1.12`), `react-toast` (`^1.2.14`), `react-toggle` (`^1.1.9`), `react-toggle-group` (`^1.1.10`), `react-tooltip` (`^1.2.7`)
- **Icons:** `lucide-react` (`^0.525.0`)
- **Notifications & Drawers:** `sonner` (`^2.0.6`), `vaul` (`^1.1.2`), `cmdk` (`^1.1.1`)
- **Utility Helpers:** `class-variance-authority` (`^0.7.1`), `clsx` (`^2.1.1`), `tailwind-merge` (`^3.3.1`), `next-themes` (`^0.4.6`), `input-otp` (`^1.4.2`), `embla-carousel-react` (`^8.6.0`), `react-resizable-panels` (`^3.0.3`), `react-day-picker` (`^9.8.0`), `date-fns` (`^4.1.0`), `uuid` (`^11.1.0`), `@reactuses/core` (`^6.0.5`)

### 2.2 State, Forms, Validation & Data Fetching
- **Global Client State:** `zustand` (`^5.0.6`) — powers `useAppStore` (`src/stores/app-store.ts`) for auth user, branding, and SPA hash route segments/query; and `useI18n` (`src/lib/i18n/store.ts`) for `en`/`ar` localization.
- **Custom Stale-While-Revalidate Fetch Layer:** `src/hooks/use-api.ts` (`useApiFetch`, `apiPost`, `apiUpload`, `apiUploadWithProgress`) — wraps `authFetch` with a `15,000ms` fresh window, in-flight request deduplication, `25,000ms` `AbortController` timeouts, automatic single retry on `5xx`/network errors, cache invalidation on mutations, and XHR byte-level upload progress callbacks.
- **Installed Query/Table/Form Libraries:** `@tanstack/react-query` (`^5.82.0`), `@tanstack/react-table` (`^8.21.3`), `react-hook-form` (`^7.60.0`), `@hookform/resolvers` (`^5.1.1`), `zod` (`^4.0.2`).

### 2.3 Charts, Rich Content & Media
- **Charts:** `recharts` (`^2.15.4`) — powers `DarkForestPerformanceChart` (`BarChart`, `AreaChart`) and `InteractiveDonutPanel` (`PieChart`) in `src/components/shared/interactive-charts.tsx`.
- **Drag & Drop:** `@dnd-kit/core` (`^6.3.1`), `@dnd-kit/sortable` (`^10.0.0`), `@dnd-kit/utilities` (`^3.2.2`) — topic ordering inside course editors.
- **Markdown & Rich Text:** `@mdxeditor/editor` (`^3.39.1`), `react-markdown` (`^10.1.0`), `react-syntax-highlighter` (`^15.6.1`).
- **Image Processing:** `sharp` (`^0.34.3`).

### 2.4 Additional Installed Packages (Available / Unused in Core Flow)
- `next-auth` (`^4.24.11`) and `next-intl` (`^4.3.4`) exist in `package.json`, while runtime authentication and bilingual localization are implemented via custom zero-dependency crypto (`src/lib/auth/server.ts`) and lightweight Zustand i18n (`src/lib/i18n/store.ts` + `translations.ts`).

---

## 3. Authentication & Security Architecture

| Mechanism | Implementation Details (`src/lib/auth/*`) |
| :--- | :--- |
| **Password Hashing** | Node `crypto.pbkdf2Sync` with `sha512`, `120,000` iterations, `64`-byte derived key, `16`-byte hex salt. Format: `pbkdf2$120000$sha512$<salt>$<hash>`. Verified via `crypto.timingSafeEqual`. |
| **Session Tokens** | Custom signed JWT-like token: `<base64url(JSON SessionPayload)>.<base64url(HMAC-SHA256)>` signed with `process.env.SESSION_SECRET` (dev fallback literal when unset). **TTL:** `7 days` (`604,800s`). |
| **Dual Session Transport** | 1. **`httpOnly` Cookie:** `lumina_session` configured with `httpOnly: true`, `sameSite: "none"`, `secure: true`, `path: "/"`, `maxAge: 7 days` for cross-origin iframe previews.<br>2. **Bearer Header Fallback:** Login & Register responses also return `{ token }`, stored in `window.sessionStorage` (`courselearn_session_token`) and attached as `Authorization: Bearer <token>` by `authFetch` and `apiUploadWithProgress`. |
| **Server Route Guards** | `getSession()`, `getCurrentUser()`, `requireAdmin()`, `requireStudent()`, `requireUniversity()` (`UNIVERSITY` or active `INSTRUCTOR`), `requireUniversityOwner()`, `requireInstructor()`, `requireUniversityCourseAccess(courseId)`, `requireAssignedInstructorCourseAccess(courseId)`, `requireAdminOrUniversity()`, `handleAuthError()`. |

---

## 4. Dual Database Architecture & Runtime Schema Bootstrap

### 4.1 Hybrid Database Layer (`src/lib/db.ts`)
- **Primary Mode (PostgreSQL):** When `process.env.DATABASE_URL` is set, initializes `PrismaClient` (singleton on `globalThis.prisma` in non-production).
- **Zero-Config Fallback (`src/lib/mock-prisma.ts`):** When `DATABASE_URL` is unset or `PrismaClient` initialization throws, logs a warning once and instantiates `createMockPrisma()` — an in-memory relational engine implementing Prisma-compatible delegates for all 26 models (`findMany`, `findFirst`, `findUnique`, `count`, `create`, `createMany`, `update`, `updateMany`, `upsert`, `delete`, `deleteMany`, `groupBy`, `$transaction`) with nested `include`/`select`, `where` operators (`in`, `gt`, `lt`, `gte`, `lte`, `contains`, `OR`, `AND`), `orderBy`, `distinct`, and cascade/restrict delete simulation, pre-seeded with demo sectors, categories, Tech University, courses, plans, and accounts.

### 4.2 Idempotent PostgreSQL Migration Guard (`src/lib/ensure-learning-resources.ts`)
`ensureLearningResourcesSchema(db)` runs on demand (memoized via `globalThis.__learningResourcesSchemaPromise`) in Learning Resources and University Admin endpoints:
1. Executes `CREATE TABLE IF NOT EXISTS` for `"ResourceLevel1"` and `"ResourceLevel2"` with cascade FK.
2. Adds `"level1Id"` and `"level2Id"` columns & indexes to `"University"`.
3. Seeds `"Private Sectors"` (`Universities`, `Education Institutes`) and `"Government Sectors"` (`Public Universities`) if empty.
4. Backfills any existing unassigned or mismatched `"University"` rows to a valid category.
5. Enforces `SET NOT NULL` and `ON DELETE RESTRICT` foreign keys (`University_level1Id_fkey`, `University_level2Id_fkey`).
6. Safely no-ops (`typeof $executeRawUnsafe !== "function"`) when running on `mock-prisma`.

---

## 5. File Storage, Branding & Certificate Rendering Pipeline

- **Local Disk Uploads (`src/lib/storage.ts`):**
  - Stores uploads under `public/uploads/<subDir>/<timestamp>-<6-byte-hex><ext>` and exposes `/uploads/...` URLs.
  - Extension whitelists:
    - **Videos:** `.mp4`, `.webm`, `.mov`, `.mkv`
    - **Documents:** `.pdf`, `.doc`, `.docx`, `.ppt`, `.pptx`, `.txt`
    - **Images:** `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.svg`
- **Path-Traversal Protection & Offline Asset Inlining (`src/lib/platform-settings.ts`):**
  - `getPlatformSettings()` and `resolvePublicUploadAsDataUri()` validate that `/uploads/...` paths resolve strictly inside `path.resolve(process.cwd(), "public", "uploads")`, verify existence, and convert local images to `data:<mime>;base64,...` URIs for standalone certificate HTML previews.
- **Certificate Delivery (`src/lib/certificate-html.ts`):**
  - Renders self-contained print-optimized HTML (`buildCertificateHtml`) replacing legacy headless Chromium/Puppeteer dependencies. Supports browser printing (`window.print()`) directly from `/api/student/certificates/[id]/pdf` and public verification from `/api/public/certificates/[id]`.

---

## 6. Build, Configuration & Environment

### 6.1 `next.config.ts`
- `output: "standalone"` — outputs self-contained `.next/standalone/server.js`.
- `serverExternalPackages: ["@prisma/client"]`
- `typescript: { ignoreBuildErrors: true }` and `reactStrictMode: false`
- `allowedDevOrigins`: allows `**.run.app`, `**.google.com`, `**.googleusercontent.com`, `**.usercontent.goog`, `127.0.0.1`, plus hostname extracted from `APP_URL`.

### 6.2 `package.json` Scripts
| Script | Command |
| :--- | :--- |
| `dev` | `next dev -p 3000 -H 0.0.0.0` |
| `build` | `npx prisma generate && next build && cp -r .next/static .next/standalone/.next/ && cp -r public .next/standalone/` |
| `start` | `NODE_ENV=production node .next/standalone/server.js` |
| `postinstall` | `prisma generate` |
| `lint` | `eslint .` |
| `db:push` | `prisma db push --accept-data-loss` |
| `db:generate` / `db:migrate` / `db:reset` | `prisma generate` / `prisma migrate dev` / `prisma migrate reset` |

### 6.3 Environment Variables (`.env.example`) & Metadata (`metadata.json`)
- `DATABASE_URL`: PostgreSQL connection string (optional; falls back to in-memory `mock-prisma` when unset).
- `SESSION_SECRET`: Secret key for HMAC-SHA256 session signatures.
- `APP_URL`: Deployed origin URL (also whitelisted in `allowedDevOrigins`).
- `GEMINI_API_KEY`: Reserved environment slot in `.env.example` / `metadata.json` (`MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`); current application endpoints do not invoke LLM generation.
- `NODE_ENV`: `development` or `production`.
