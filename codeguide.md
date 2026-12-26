# Diversify — Developer Code Guide (Website V1)

Concise engineering reference covering repository structure, UI design system, **KPI Scorecard preservation rules**, source-citation rendering, Supabase RLS/auth patterns, and a changelog of V1 updates.

---

## 1. Repository & Route Structure

```text
project-stock-analyser/
├── architecture.md                     # Finalized V1 CIH + Supabase + multi-channel architecture
├── codeguide.md                        # This file — conventions, preservation rules & changelog
├── AGENTS.md                           # AI agent engineering & regulatory guardrails
├── rules/
│   ├── compliance.md                   # Verbatim SEBI disclaimer & prohibited terms blocklist
│   └── kpi-definations.md              # Canonical 14 KPI formulas, thresholds & sector caveats
├── supabase/
│   ├── migrations/
│   │   └── 20261226_v1_schema.sql      # Finalized V1 schema (7 core tables + app_admins + RLS)
│   ├── schema.sql                      # Original MVP schema (kept for history)
│   └── seed_kpi_guide.sql              # Idempotent 14-KPI glossary seed
├── backend/                            # Internal CIH batch Python pipeline (zero runtime UI cost)
│   ├── kpi_engine.py                   # Pure Python deterministic KPI math (no LLM math)
│   ├── pipeline.py                     # pdfplumber + CrewAI extractor + compliance gatekeeper
│   ├── tests/test_kpi_engine.py        # pytest suite for KPI math & BFSI overrides
│   └── data_sync/                      # fetch_ipos.py, fetch_market_data.py, fetch_news.py, run_sync.ps1
├── web/                                # Website V1 (Next.js 13.5 App Router + Tailwind CSS)
│   ├── lib/portfolioMath.ts            # Pure TS helpers: listing gain, total gain, XIRR
│   ├── data/                           # Bundled published JSON snapshots (Supabase swap point)
│   │   ├── ipos.json                   # 306 Indian IPOs (Mainboard/SME, segments & statuses)
│   │   ├── news.json                   # Curated IPO-bound company news briefs
│   │   ├── portfolio_sample.json       # Sample allotted IPO holdings
│   │   └── sample_output.json          # Full 14-KPI deterministic scorecard payload
│   └── src/
│       ├── app/
│       │   ├── layout.tsx              # Root shell: TopNav + main + pinned DisclaimerBanner footer
│       │   ├── page.tsx                # Tab 1: IPO (All | Mainboard | SME + Upcoming | Live | Allotted)
│       │   ├── ipo/[slug]/page.tsx     # Single IPO X-Ray (4 progressive-disclosure sub-tabs)
│       │   ├── news/page.tsx           # Tab 2: IPO News (strictly IPO-bound companies)
│       │   ├── portfolio/page.tsx      # Tab 3: IPO Portfolio (Auth-gated My Portfolio | My Watchlist)
│       │   └── admin/page.tsx          # Internal CIH admin shell (admin-UID gated)
│       ├── components/
│       │   ├── TopNav.tsx              # 3-tab mobile-first navigation (IPO, IPO News, IPO Portfolio)
│       │   ├── IpoListClient.tsx       # Segmented segment toggle + lifecycle sub-tabs + countdown
│       │   ├── ScorecardClient.tsx     # PRESERVED KPI Scorecard & cards + 4 X-Ray sub-tabs
│       │   ├── KpiLearningDrawer.tsx   # Embedded KPI Learning Guide slide-over drawer
│       │   ├── StatusBadge.tsx         # Neutral Healthy / Watch / Red Flag / N/A badges
│       │   ├── DisclaimerBanner.tsx    # Verbatim non-advisory SEBI disclaimer
│       │   ├── NewsClient.tsx          # IPO-specific news cards with mandatory source links
│       │   ├── PortfolioClient.tsx     # Auth-gated My Portfolio (smart lot dropdown) & My Watchlist
│       │   ├── AuthModal.tsx           # Supabase Phone OTP + Google / Email Magic Link login
│       │   ├── WatchlistButton.tsx     # Reusable Save/Saved toggle triggering auth only on save
│       │   ├── AdminDashboardClient.tsx# Guarded CIH admin review/publish shell
│       │   └── SourceCitation.tsx      # Reusable DRHP/RHP page/section or URL citation pill
│       └── lib/
│           ├── cn.ts                   # clsx + tailwind-merge helper (`shadcn/ui` convention)
│           ├── data.ts                 # Data access layer (bundled JSON now; Supabase swap point)
│           ├── kpi-guide.ts            # 14-KPI categories, definitions, formulas & formatter
│           ├── portfolio-math.ts       # Re-export of web/lib/portfolioMath.ts + summary helper
│           ├── supabase.ts             # Browser-safe Supabase client (returns null if env unset)
│           └── types.ts                # Shared TS types & MANDATORY_DISCLAIMER constant
└── docs/                               # Historical PRD, CODEBASE_GUIDE, ARCHITECTURE
```

---

## 2. Non-Negotiable Preservation Rules & Progressive Color Theme

### Preservation Rules
1. **Preserve the Existing KPI Scorecard & KPI Cards:**
   - The visual card anatomy in `ScorecardClient.tsx` (`rounded-xl border border-slate-200 bg-white p-5`, display name, neutral `StatusBadge`, bold `tabular-nums` value, fiscal year, monospace plugged-in formula, footer citation badge + `"Learn more →"`) **must stay intact**.
   - Enhancements are strictly additive: `Info` learning-guide icon, `SourceCitation` badge, and 4 progressive-disclosure sub-tabs on `/ipo/[slug]` (`Snapshot`, `Financials`, `Objects & Risks`, `Peer Comparison`).

### Progressive Standardized Color Tokens (`web/src/app/globals.css` & `web/tailwind.config.js`)

| Token / Role | CSS Var / Tailwind | Hex Value | Usage |
| :--- | :--- | :--- | :--- |
| **Background Canvas** | `--color-canvas` / `bg-canvas` | `#F8FAFC` | Primary page background |
| **Surface / Card** | `--color-surface` / `bg-surface` | `#FFFFFF` | Cards, KPI Scorecard, tables, drawers |
| **Subtle Border / Divider** | `--color-border` / `border-hairline` | `#E2E8F0` | Hairline borders instead of heavy shadows |
| **Primary Text** | `--color-text-primary` / `text-ink` | `#0F172A` | Headings, company names, primary numbers |
| **Secondary / Muted Text** | `--color-text-muted` / `text-muted` | `#475569` | Labels, captions, dates, source pills |
| **Primary Brand Accent** | `--color-accent` / `bg-brand`, `text-brand` | `#1E3A8A` | Active tabs, primary buttons, focus states |
| **Soft Accent Tint** | `--color-accent-soft` / `bg-brand-soft` | `#EFF6FF` | Active filter pills, highlight tints |
| **Positive Delta** | `--color-positive` / `text-positive` on `bg-positive-bg` | `#047857` on `#ECFDF5` | Growth, profit, positive delta (sparingly) |
| **Negative / Risk Delta** | `--color-negative` / `text-negative` on `bg-negative-bg` | `#B91C1C` on `#FEF2F2` | Decline, loss, high-risk flags (sparingly) |
| **Neutral / Info Badge** | `--color-neutral` / `text-neutral-badge` on `bg-neutral-badge-bg` | `#334155` on `#F1F5F9` | Segment tags, lifecycle badges, source pills |

### UX & UI Component Patterns
- **UI Utilities:** `lucide-react` icons + `clsx` & `tailwind-merge` via `src/lib/cn.ts` (`shadcn/ui` convention).
- **Tabular Numerals:** All prices, percentages, multiples, dates, and financial ratios use `tabular-nums`.
- **Mobile-First Touch Zones:** Minimum `44×44 px` touch targets on tabs, inputs, pagination, and action buttons; sticky first column on horizontally scrollable tables.
- **Searchable Filters & Comboboxes:**
  - Reusable `src/components/SearchInput.tsx` (type-to-filter with clear `×` button) powers both **IPO** (company, sector, symbol) and **IPO News** (company, keyword, headline).
  - Reusable `src/components/IpoCombobox.tsx` (manual typing + filtered dropdown) powers **My Portfolio → Add Allotted IPO**.
- **Single Footer Disclaimer Rule:**
  - Zero inline/top/card/drawer disclaimers across the site, and zero `"for educational purposes only"` copy.
  - Render **one** clean, understated disclaimer exclusively in the global footer (`src/components/DisclaimerBanner.tsx` mounted once in `src/app/layout.tsx`).
- **Source Attribution:** Every KPI, financial row, risk bullet, object of the issue, peer row, and news card carries a `SourceCitation` badge or verified external link.

---

## 3. Auth, RLS & Zero-Runtime-Token-Burn Patterns

- **Public pages (`/` , `/ipo/[slug]`, `/news`)** never call Gemini/LLM APIs and never require login.
- **Supabase Auth (`src/lib/supabase.ts`):**
  - Client-only anon key (`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
  - `AuthModal.tsx` offers **Phone OTP** (primary) plus **Google Sign-In** and **Email Magic Link** (beta fallback to avoid SMS/DLT burn during testing).
  - Server-side secrets (`GEMINI_API_KEY`, `CURRENTS_API_KEY`, `INDIAN_API_KEY`, `TWELVE_DATA_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) remain strictly outside `NEXT_PUBLIC_*`.
- **RLS Isolation:**
  - `portfolios` and `watchlists` are scoped strictly to `auth.uid() = user_id`.
  - Public queries read only `publish_status = 'published'` rows.
  - `/admin` checks `app_admins` UID membership via RLS before allowing draft/publish mutations.
- **Graceful Local Fallback:** When Supabase env vars are not set locally, auth-gated views (`My Portfolio`, `My Watchlist`) show the login prompt with a clearly labeled **Continue in Local Preview** mode backed by `localStorage` so reviewers can test all V1 flows without SMS/OAuth keys.

---

## 4. Naming Conventions

- React components: `PascalCase.tsx` (`ScorecardClient.tsx`, `AuthModal.tsx`).
- Utility modules: `kebab-case.ts` under `src/lib/` (existing `web/lib/portfolioMath.ts` kept untouched for compatibility).
- Supabase SQL tables/columns: `snake_case` plural table names (`ipos`, `ipo_financials`, `ipo_sources`, `ipo_news`, `kpi_glossary`, `portfolios`, `watchlists`).
- IPO URL slugs: lowercase hyphenated (`bajaj-housing-finance`, `hyundai-motor-india`).

---

## 5. V1 Sprint Changelog (2026-12-26)

- Added finalized root `architecture.md` and `codeguide.md`.
- Added `supabase/migrations/20261226_v1_schema.sql` with all 7 V1 tables + `app_admins` + strict RLS (`publish_status = 'published'`, user-scoped `portfolios`/`watchlists`, admin-only CIH writes).
- Installed `lucide-react`, `@supabase/supabase-js`, `clsx`, and `tailwind-merge` in `web/package.json`.
- Added `src/lib/cn.ts`, `src/lib/supabase.ts`, `src/components/SourceCitation.tsx`, `src/components/AuthModal.tsx`, and `src/components/WatchlistButton.tsx`.
- Upgraded **Tab 1: IPO (`IpoListClient.tsx`)** with `All | Mainboard | SME` master segmented toggle, `Upcoming | Live | Allotted` lifecycle sub-tabs, live closing countdown display, RII / sNII / bNII / QIB subscription breakdown, listing price/gain & anchor unlock dates, and inline Watchlist toggle.
- Upgraded **Single IPO X-Ray (`ScorecardClient.tsx`)** — **preserving the existing KPI Scorecard & KPI cards verbatim** — with 4 progressive-disclosure sub-tabs (`Snapshot`, `Financials` with 3-year table & clean trend bars, `Objects & Risks` with Fresh vs OFS split & promoter pre/post holding & cited Top 5 risks, and `Peer Comparison` sortable table), `Info` icon opening the Embedded KPI Learning Guide drawer, and `SourceCitation` badges on every metric.
- Refined **Tab 2: IPO News (`NewsClient.tsx`)** to restrict items strictly to IPO-bound companies with neutral 1-line impact summaries, company tags, dates, and mandatory verified publisher links.
- Upgraded **Tab 3: IPO Portfolio (`PortfolioClient.tsx`)** with auth-gated entry (`Phone OTP`, `Google Sign-In`, `Email Magic Link`, plus labeled local preview fallback), 2 sub-tabs (`My Portfolio` with smart lot/share dropdown derived from the IPO's actual lot size — NO PAN/Demat — and `My Watchlist`).
- Added guarded internal CIH route **`/admin`** (`src/app/admin/page.tsx` + `src/components/AdminDashboardClient.tsx`).
