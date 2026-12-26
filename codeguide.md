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

## 2. Non-Negotiable Preservation Rules

1. **Preserve the Existing KPI Scorecard & KPI Cards:**
   - The visual card anatomy in `ScorecardClient.tsx` (`rounded-xl border border-slate-200 bg-white p-5 shadow-sm`, display name, neutral `StatusBadge`, bold `tabular-nums` value, fiscal year, monospace plugged-in formula, footer citation badge + `"Learn more →"`) **must stay intact**.
   - Enhancements are strictly additive:
     - **Embedded KPI Learning Guide info icon (`Info` from `lucide-react`)** on every card opening `KpiLearningDrawer.tsx`.
     - **Mandatory source citation pill (`SourceCitation.tsx`)** on every KPI card, disclosure, financial table header, peer metric, and news card.
     - **Progressive disclosure** via 4 sub-tabs on `/ipo/[slug]` (`Snapshot`, `Financials`, `Objects & Risks`, `Peer Comparison`).
2. **Design System (Calm, High-Trust Fintech):**
   - Neutral surfaces: `#f8fafc` (`bg-slate-50`) page canvas, crisp white cards, `slate-200` borders, dark `slate-900` typography.
   - Directional color discipline: emerald/green and rose/red are reserved **only** for directional deltas (P&L, growth/decline) and neutral threshold pills (`Healthy`, `Watch`, `Red Flag`).
   - All financial figures use `tabular-nums` (tabular lining numerals).
   - Icons via `lucide-react` (`shadcn/ui`-compatible `cn()` utility in `src/lib/cn.ts`).
   - Zero F&O widgets, flashing tickers, auto-playing video, or ad pop-ups.
3. **Compliance & Attribution:**
   - Zero advisory/speculative words (`Buy`, `Sell`, `Apply`, `Avoid`, listing-gain predictions, `GMP`).
   - Every page renders `DisclaimerBanner` in the persistent footer (and below page headers).
   - Every KPI, financial row, risk bullet, object of the issue, and news card carries a `source_page` reference or verified external publisher link.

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
