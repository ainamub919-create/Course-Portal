# CourseLearn — UI/UX Architecture & Design System (`ui/ux.md`)

> **Aesthetic Direction:** **Deep Forest-Slate, Soft Sage-Mist & Warm Amber-Gold**  
> **Styling Engine:** Tailwind CSS v4 (`@tailwindcss/postcss`), `tw-animate-css`, CSS custom properties in `src/app/globals.css`, and shadcn/ui (`new-york` style).  
> **Icons:** `lucide-react` exclusively (no raw custom SVG UI icons).

---

## 1. Visual Identity & Color System

Every surface across the Public Site, Sliding Auth Screen, Admin Console, University/Instructor Portal, and Student Learning Hub shares a unified token palette defined in `src/app/globals.css` (`:root` and `.dark`).

### 1.1 Light Mode Tokens (`:root`)

| Token | Hex / Value | Role & Contrast Notes |
| :--- | :--- | :--- |
| `--background` / `--canvas` | `#EDF3F2` | Soft Sage-Mist page canvas |
| `--card` / `--warm-white` / `--popover` | `#FFFFFF` | Pure crisp card and modal surfaces |
| `--foreground` / `--card-foreground` | `#1E2B2A` | Deep Forest-Charcoal primary ink |
| `--muted` / `--muted-bg` | `#E6EFEE` | Muted sage well for table headers/inputs |
| `--secondary` / `--soft-sage` | `#E3ECEB` | Soft sage-mist chip & selection surface |
| `--secondary-foreground` | `#2B3B3A` | Deep forest slate text on sage |
| `--muted-foreground` | `#596B69` | High-contrast sage-slate secondary ink |
| `--primary` / `--deep-forest` | `#384C4B` | Primary structural surface, dark analytics panels & focus ring |
| `--primary-foreground` | `#FFFFFF` | Crisp white ink on deep forest |
| `--sidebar` | `#3D5250` | Deep Forest-Slate portal sidebar rail |
| `--sidebar-accent` | `#EDF3F2` | Flush curved active navigation pill matching `--background` |
| `--sidebar-accent-foreground` | `#2B3B3A` | Active navigation text inside pill |
| `--sidebar-border` | `rgba(255,255,255,0.10)` | Subtle internal sidebar divider |
| `--gold` / `--sidebar-primary` | `#D49C2F` | Bright Warm Amber-Gold for primary CTA buttons & dark-panel accents |
| `--gold-foreground` | `#1C2827` | Crisp forest-charcoal text on bright gold (`--gold`) |
| `--accent` | `#B37E18` | Deeper Warm Amber-Gold engineered specifically for WCAG AA contrast on white/light surfaces |
| `--success` / `--primary-sage` | `#2E7D5B` | Forest emerald (passed quizzes, active plans, completion) |
| `--warning` | `#B87D16` | Deep amber (pending reviews, expiring plans) |
| `--destructive` | `#C94A4A` | Crisp crimson-coral (failed submissions, destructive actions) |
| `--info` | `#4D7472` | Slate-teal informational accents |
| `--border` / `--input` | `#DCE5E4` | Hairline sage-slate border (`--radius: 0.875rem` / `14px`) |

### 1.2 Dark Mode Tokens (`.dark`)
- Canvas `--background`: `#1A2423`, Cards `--card`: `#243231`, Foreground `--foreground`: `#ECF2F1`
- Primary flips to Amber Gold (`#D49C2F`, foreground `#1C2827`), Secondary/Muted: `#2D3E3C`, Muted Ink: `#9EB0AE`
- Sidebar: `#1F2C2B`, Destructive: `#E06C6C`, Success: `#469B75`

### 1.3 Chart Series Palette

| Variable | Light Mode Hex | Dark Mode Hex | Usage |
| :--- | :--- | :--- | :--- |
| `--chart-1` | `#D49C2F` | `#E0AD42` | Primary Amber Gold series |
| `--chart-2` | `#384C4B` | `#5CC298` | Deep Forest Slate (Emerald on dark) |
| `--chart-3` | `#2E7D5B` | `#83A8A6` | Forest Emerald Sage |
| `--chart-4` | `#6B908E` | `#E8C56E` | Teal Mist |
| `--chart-5` | `#E6BC5C` | `#384C4B` | Light Gold |

> **Dark Forest Analytics Panel Surface (`.forest-analytics-panel`):**  
> Base `#384C4B` layered with a warm amber radial glow (`rgba(212, 156, 47, 0.14)` at `85% 15%`) and a `16px x 16px` dotted radial matrix (`rgba(255, 255, 255, 0.09)`). On dark panels, series bars/lines use `#E0AC40` (Amber Gold), `#5CC298` (Emerald Mint), and `#8DB5B3` (Light Teal Mist).

---

## 2. Typography & Multilingual Font Stack

Fonts are loaded in `src/app/layout.tsx` via `next/font/google`:

| Role | Font Family | CSS Variable | Weights | Activation |
| :--- | :--- | :--- | :--- | :--- |
| **Body / UI (`font-sans`)** | `Poppins` | `--font-inter` | `300, 400, 500, 600, 700` | Default across `<body>` |
| **Headings (`font-heading`)** | `Manrope` | `--font-manrope` | `500, 600, 700, 800` | All `h1`–`h6` (`letter-spacing: -0.02em`) |
| **Monospace (`font-mono`)** | `JetBrains_Mono` | `--font-geist-mono` | `400, 500, 600` | Certificate numbers, technical badges |
| **Arabic (`--font-arabic`)** | `Noto_Kufi_Arabic` | `--font-arabic` | `400, 500, 600, 700` | Activated globally via `.font-arabic-active` when `lang === "ar"` |

- Numeric metrics consistently apply `tabular-nums` (`font-variant-numeric: tabular-nums`) inside KPI cards, tooltips, legend counters, and tables.
- `.ltr-isolate` (`direction: ltr; unicode-bidi: isolate`) protects URLs, emails, and certificate numbers from RTL text scrambling.

---

## 3. Elevation, Surface & Motion Primitives (`globals.css`)

- **Hero Banner (`.hero-gradient`):** `linear-gradient(135deg, #3D5250 0%, #344746 55%, #2B3B3A 100%)` with subtle amber (`86% 18%`) and white (`12% 85%`) radial lighting.
- **Card Polish:**
  - `.card-elevated`: Soft slate shadow (`rgba(56, 76, 75, 0.05)`) lifting `-2px` on hover.
  - `.card-glow`: Hover border shifts to `rgba(212, 156, 47, 0.45)` with dual slate/gold drop shadow.
- **Animations:**
  - `.animate-page-in`, `.animate-entrance`, `.stagger-children` (staggered `0.03s`–`0.43s` reveal for grids), `.animate-scale-in` (dialogs), `.animate-slide-in-right` / `.animate-slide-in-left`, `.shimmer-skeleton` & `.shimmer` loading placeholders, `.glow-pulse` notification badge pulse, active button press `scale(0.97)`.
  - Global `@media (prefers-reduced-motion: reduce)` rule disables animations/transitions (`0.01ms`) for accessibility.

---

## 4. Layout Shells & Navigation Architecture

### 4.1 Authenticated Portal Shell (Admin, University, Student)
All three portals use a consistent structural layout:
- **Desktop Sidebar (`w-64` / `256px`, `fixed inset-y-0 left-0`, background `#3D5250`):**
  - Top: Brand mark + dynamic `appName` + role subtitle.
  - Centered Profile Block: Circular user/university avatar framed in a `#D49C2F/85` gold ring (`2px` border + soft shadow), display name, and email/role badge.
  - **Flush Curved Active Pill:** Active navigation items extend flush to the trailing edge using `rounded-s-full bg-background text-foreground` (`#EDF3F2`), visually carving out from the `#3D5250` sidebar into the page canvas, paired with an amber icon badge (`#D49C2F` / `#B37E18`).
  - Footer: Quick Back to Portal/Public Home (where applicable) and Sign Out button.
- **Mobile Drawer (`.portal-drawer`):** Slide-over drawer triggered by the sticky topbar hamburger (`lg:hidden`) with a `bg-black/40` backdrop overlay.
- **Sticky Topbar (`admin-topbar`, `university-topbar`, `student-topbar`):** Dynamic page title/breadcrumb, `LanguageSwitcher` (`EN` / `عربي`), Notification bell dropdown (with unread count badge & mark-read actions), and user avatar/menu.
- **Student Mobile Bottom Nav (`MobileBottomNav`, `lg:hidden`):** Fixed bottom tab bar giving single-thumb access to Overview, Courses, Assignments, Certificates, and Profile.

### 4.2 3-Rail Student Learning Workspace (`.learn-shell`)
When a student enters `/#/student/learn/:courseId` (`src/components/student/student-learning.tsx`), the standard dashboard sidebar collapses into an immersive 3-column classroom:
1. **Left Utility Icon Rail (`.learn-left-rail`, `56px` / `3.5rem` wide on desktop):** Vertical icon buttons switching between **Curriculum**, **Video Quizzes**, **Materials**, **Notes**, **Bookmarks**, **Discussions**, and **Assignments**, plus Back to Courses.
2. **Center Fluid Stage:**
   - Responsive 16:9 HTML5 `<video>` or YouTube IFrame player with resume banner, custom controls/progress sync, and inline timed **Video Assessment** prompt modal/panel.
   - Tabbed workspace below the video showing lesson details, timestamped notes editor, timestamp bookmark adder (click timestamp to seek), Q&A thread drawer, and assignment submission dropzone.
3. **Right Curriculum Rail (`.learn-right-rail`, `300px` wide on desktop):**
   - Course overall completion bar (`completedVideos / totalVideos %`).
   - Sequential accordion list of Topics and Video Lessons displaying lock icons (until prior topic & its required quizzes are completed or `releaseDate` arrives), active playing state, duration, and completion checkmarks.

### 4.3 Public Site Layout (`PublicSite`)
- **Public Navbar (`public-navbar.tsx`):** Dynamic `BrandLogo` (`appName` + `logoUrl`), links to Home, Courses, Plans, About, `LanguageSwitcher`, and context-aware Sign In / Get Started CTAs.
- **Public Footer (`public-footer.tsx`):** Dynamic branding, quick catalog/plan links, and copyright.

---

## 5. Signature Interactive Components

### 5.1 Sliding Dual-Panel Auth Switch (`src/components/ui/auth-switch.tsx` + `auth-switch.css`)
- **Geometry & Motion:** A `920px x 650px` white rounded container (`border-radius: 24px`) sits over a sage-mist canvas decorated with translucent amber and slate radial orbs. A `2000px x 2000px` deep Forest-Slate circular overlay (`.container:before`, `#2B3B3A -> #384C4B -> #445B59` with subtle gold glow) smoothly translates across the card (`transition: 1.8s ease-in-out`) when toggling `.sign-up-mode`.
- **Internal `dir="ltr"` Lock:** Explicitly locks `dir="ltr"` on `.auth-switch` so horizontal circular sliding coordinates remain pixel-accurate in Arabic mode while all labels, placeholders, and toasts translate via `useI18n()`.
- **Responsive Mobile Stack (`<= 870px`):** Circular overlay hides; container collapses into a clean vertical card with a Forest-Slate gradient header banner on top and active form below (`min-height: 44px` touch targets, `16px` input font size to prevent iOS auto-zoom).
- **Sign-In Ergonomics:**
  - Rounded pill inputs (`border-radius: 55px`, `#EFF4F3` fill, `#B37E18` icons).
  - *Remember Me* checkbox persisting up to 6 recent credentials in `localStorage` (`courselearn_saved_accounts`) + `navigator.credentials.store()`.
  - Removable saved account chips + 3 pre-filled **Demo Login Chips** (`Admin`, `University`, `Student`).
- **2-Step Sign-Up Funnel:**
  - Step 1 collects Full Name, Email, and Password (`minLength=6`).
  - Step 2 swaps in-place to an accessible radio group (`role="radiogroup"`) loading live active plans from `/api/public/plans` plus the **Free** plan card (`selected` state highlighted with `#384C4B` border and `#D49C2F` checkmark circle).

### 5.2 Interactive Analytics Charts (`src/components/shared/interactive-charts.tsx`)
1. **`DarkForestPerformanceChart`:**
   - Styled with `.forest-analytics-panel` (`#384C4B` + dotted grid + `#22302F/95` backdrop-blur `ForestTooltip` with `#E5B349` title).
   - **Mode Switcher:** Segmented pill toggling between **Bars** (`BarChart` with `radius={[6, 6, 0, 0]}`) and **Trend** (`AreaChart` with linear SVG `<linearGradient>` fill and interactive `activeDot`).
   - **Interactive Series Legend:** When `series.length > 1`, clicking legend pills toggles series visibility on/off while guarding against hiding the last active series.
   - **Zero-Data Handling:** Admin, University, and Student overviews inject structured baseline series (e.g., `"0"` baselines across course slots or empty state bins) so charts render cleanly before any enrollments/submissions occur.
2. **`InteractiveDonutPanel`:**
   - Crisp white card (`rounded-2xl`) wrapping a Recharts `PieChart` (`innerRadius={58}`, `outerRadius={88}`, `paddingAngle={3}`).
   - **Interactive Focus & Pinning:** Hovering *either* a donut `<Cell>` slice or a legend row highlights that slice (dims others to `opacity: 0.42`, adds `#1E2B2A` stroke) and updates the center KPI counter dynamically. Clicking a slice or legend row pins/unpins the selection.
   - **Empty Ring Fallback:** When `total === 0`, renders an un-animated neutral `#E3ECEB` ring displaying `0` and the `emptyLabel`.

### 5.3 Course Thumbnails & Printable Certificates
- **Auto-Fallback Course Thumbnails (`course-thumbnail.tsx`):** Resolves `course.thumbnail` -> first video thumbnail -> curated category gradient + `lucide-react` icon fallback so no broken image icons ever appear.
- **Self-Contained Certificate HTML (`src/lib/certificate-html.ts`):** Uses `Cormorant Garamond` serif display typography paired with `Inter`, ornamental border framing, inline base64 platform logo + instructor electronic signature (`resolvePublicUploadAsDataUri`), verification ID (`LL-...`), and a floating print toolbar (`window.print()`) hidden in `@media print`.

---

## 6. RTL (Arabic) Mirroring & Accessibility Rules

Implemented systematically in `src/app/globals.css` and `src/components/shared/direction-manager.tsx`:
- **Dynamic Document Attributes:** `DirectionManager` updates `document.documentElement.dir` (`"rtl"` | `"ltr"`), `document.documentElement.lang` (`"ar"` | `"en"`), and toggles `.font-arabic-active` on `<body>` immediately on language switch.
- **Logical Spacing & Borders:** Components prefer Tailwind logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `rounded-s-full`).
- **Automated RTL Overrides (`[dir="rtl"]`):**
  - `.portal-drawer` flips from `left: 0` to `right: 0`, and off-canvas slide transform reverses (`translateX(100%)`).
  - Desktop content offset `.lg:pl-64` switches to `padding-right: 16rem; padding-left: 0`.
  - `.learn-shell` swaps padding (`padding-left: 300px; padding-right: 3.5rem`) and mirrors `.learn-left-rail` (right) with `.learn-right-rail` (left).
  - Directional arrows/icons with `.rtl-mirror`, `.back-btn svg`, and `.breadcrumb-sep` apply `transform: scaleX(-1)`.
  - Dialog close buttons (`[data-radix-dialog-close]`) relocate from `right` to `left: 0.75rem`; progress indicators align to `margin-inline-start: auto`; Sonner toasts inherit `direction: rtl`.
