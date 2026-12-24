# Codebase Guide — Stock & IPO KPI Breakdown Pipeline

A complete, plain-English map of every file in this repository and how data flows from raw SEBI/DRHP/RHP/Annual Report PDFs to the Next.js scorecard UI and Supabase database.

> **Regulatory Note:** This project is strictly educational and informational (non-SEBI-registered). Every narrative output and UI view must preserve the mandatory disclaimer in `rules/compliance.md` and avoid advisory or promotional vocabulary.

---

## 1. High-Level Project Map

```text
project-stock-analyser/
├── .env.example                    # Template for Supabase, Gemini/Groq, LlamaParse & app env vars
├── .gitignore                      # Root Git exclusions (secrets, Python caches, build outputs, raw PDFs)
├── AGENTS.md                       # Engineering & regulatory rules for AI coding assistants
├── backend/                        # Python PDF parsing, CrewAI agents & deterministic KPI math
│   ├── __init__.py                 # Marks backend/ as an importable Python package
│   ├── kpi_engine.py               # Pure Python formulas for all 14 KPIs + BFSI_OVERRIDE & guards
│   ├── pipeline.py                 # PDF parser (pdfplumber), CrewAI agents, compliance gate & CLI
│   ├── requirements.txt            # Python package dependencies
│   └── tests/
│       └── test_kpi_engine.py      # pytest unit tests (manufacturing, BFSI, edge cases)
├── data/
│   └── sample_output.json          # Verified JSON payload produced by pipeline.py (--mock or --pdf)
├── docs/
│   ├── CODEBASE_GUIDE.md           # This file — end-to-end architecture & file reference
│   └── PRD.md                      # Product Requirements Document (goals, KPI matrix, roadmap)
├── rules/
│   ├── compliance.md               # Verbatim SEBI non-advisory disclaimer & prohibited blocklist
│   └── kpi-definations.md          # Canonical KPI formulas, thresholds & sector caveats (note spelling)
├── supabase/
│   ├── schema.sql                  # PostgreSQL + pgvector table definitions & indexes
│   └── seed_kpi_guide.sql          # Idempotent SQL seed populating all 14 KPIs into kpi_learning_guide
└── web/                            # Next.js 13.5 (App Router) + Tailwind CSS scorecard app
    ├── .gitignore                  # Web-specific Git exclusions (node_modules, .next, .vercel, .env*)
    ├── .vercel/                    # Local Vercel CLI link files (auto-generated, gitignored)
    │   ├── README.txt              # Vercel CLI explanation notice
    │   └── project.json            # Local Vercel project/org link metadata
    ├── data/
    │   └── sample_output.json      # Bundled copy of data/sample_output.json for Vercel builds
    ├── next.config.js              # Next.js configuration
    ├── next-env.d.ts               # Auto-generated Next.js TypeScript ambient types (gitignored)
    ├── package.json                # Node dependencies and npm scripts (dev, build, start, lint)
    ├── package-lock.json           # Locked npm dependency tree
    ├── postcss.config.js           # PostCSS plugins (Tailwind + Autoprefixer)
    ├── tailwind.config.js          # Tailwind content globs & theme configuration
    ├── tsconfig.json               # TypeScript compiler options and @/* path alias
    ├── tsconfig.tsbuildinfo        # Incremental TypeScript build cache (gitignored)
    └── src/
        ├── app/
        │   ├── globals.css         # Tailwind directives & base page background/text colors
        │   ├── layout.tsx          # Root HTML layout & SEO metadata
        │   └── page.tsx            # Server Component loading scorecard data & learning guide
        ├── components/
        │   ├── DisclaimerBanner.tsx    # Verbatim mandatory non-advisory notice (header & footer)
        │   ├── KpiLearningDrawer.tsx   # Slide-over Embedded Learning Guide drawer
        │   ├── ScorecardClient.tsx     # Interactive 5-section scorecard, disclosures & raw table
        │   └── StatusBadge.tsx         # Neutral Healthy / Watch / Red Flag / N/A badge
        └── lib/
            ├── data.ts             # Data access layer (bundled JSON now; Supabase swap point later)
            ├── kpi-guide.ts        # Static 14-KPI guide, 5 category groupings & value formatter
            └── types.ts            # TypeScript interfaces & verbatim MANDATORY_DISCLAIMER
```

*(Excluded from this map: generated/cached directories `node_modules/`, `.next/`, `.git/`, `__pycache__/`, `.pytest_cache/`, and `.venv/`.)*

---

## 2. End-to-End Data Flow

```text
[Raw DRHP / RHP / Annual Report PDF]
              │
              ▼
    backend/pipeline.py
      1. extract_pdf_pages() + chunk_tagged_pages()   (pdfplumber, preserves [PAGE N] tags)
      2. Filing Extractor Agent (CrewAI + Gemini)     (extracts raw financials, risks, objects + source_page)
      3. backend/kpi_engine.py → compute_all_kpis()   (deterministic Python math ONLY — 14 KPIs + BFSI_OVERRIDE)
      4. Compliance Gatekeeper Agent + blocklist scan (enforces rules/compliance.md, attaches disclaimer)
              │
              ▼
    data/sample_output.json  (copied to web/data/sample_output.json for standalone Vercel builds)
              │
              ├──────────────────────────────┐
              ▼                              ▼
    [Current MVP: Static Bundle]     [Next Stage: Supabase]
    web/src/lib/data.ts              supabase/schema.sql + seed_kpi_guide.sql
      imports sample_output.json       companies, raw_financials, computed_kpis,
      + web/src/lib/kpi-guide.ts       kpi_learning_guide, filing_chunks (vector 768)
              │                              │
              └──────────────┬───────────────┘
                             ▼
              web/src/app/page.tsx (Server Component)
                             │
                             ▼
              web/src/components/ScorecardClient.tsx
                ├── DisclaimerBanner (header & footer)
                ├── 5 KPI sections with StatusBadge cards
                ├── Top Disclosed Risk Factors & Objects of the Issue
                ├── Raw Audited Financial Inputs table
                └── KpiLearningDrawer (opens on KPI card click)
```

### Step-by-Step Summary
1. **Parse:** `backend/pipeline.py` extracts text and markdown tables per page with `[PAGE N]` tags using `pdfplumber` (or skips PDF/LLM altogether when `--mock` is passed).
2. **Extract:** The CrewAI **Filing Extractor Agent** extracts strictly raw financial line items, the top 3 risk factors, and Objects of the Issue into Pydantic schemas — every item requires a `source_page` citation.
3. **Calculate:** Extracted `RawFinancialYear` objects pass into `backend/kpi_engine.py`, which computes all 14 KPIs deterministically in pure Python with zero-division, negative-base CAGR, missing-value, and `BFSI_OVERRIDE` guards.
4. **Verify Compliance:** The CrewAI **Compliance Gatekeeper Agent** rewrites any subjective wording into neutral prose, then `validate_payload_compliance()` runs a hard regex check against `PROHIBITED_TERMS` from `rules/compliance.md` and attaches the verbatim disclaimer.
5. **Persist / Bundle:** Output JSON is written to `data/sample_output.json` (and copied to `web/data/sample_output.json` so Vercel can build cleanly with Root Directory set to `web`). Once Supabase is connected, the same structured data populates `companies`, `raw_financials`, `computed_kpis`, and `filing_chunks`, while `kpi_learning_guide` is seeded by `supabase/seed_kpi_guide.sql`.
6. **Render:** `web/src/app/page.tsx` fetches the scorecard and learning guide through `web/src/lib/data.ts` and passes them to `ScorecardClient.tsx`, which renders the 5 KPI categories, neutral status badges, disclosures, raw inputs table, mandatory disclaimer banners, and interactive `KpiLearningDrawer`.

---

## 3. File-by-File Breakdown

### Root & Config (3 files)

#### `.env.example`
- **Purpose:** Template documenting every environment variable needed for Supabase, the Next.js frontend, and free-tier LLM/parsing APIs.
- **Key Contents:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `LLAMA_CLOUD_API_KEY`, `PIPELINE_ENV`.
- **Inputs & Outputs / Connections:** Copy to `.env` (gitignored) for `backend/pipeline.py` (reads `GEMINI_API_KEY` via `python-dotenv`) and future Supabase wiring in `web/`.
- **Safe to Edit?** Yes — add new variable names here whenever you integrate a new service, but never commit real keys.

#### `.gitignore`
- **Purpose:** Prevents secrets, Python caches, Node build artifacts, and raw filing PDFs from being committed to Git.
- **Key Contents:** Ignores `.env*`, `__pycache__/`, `*.py[cod]`, `.pytest_cache/`, `.venv/`, `node_modules/`, `.next/`, `out/`, `.vercel/`, `*.tsbuildinfo`, `next-env.d.ts`, `data/*.pdf`, and OS junk files.
- **Inputs & Outputs / Connections:** Used automatically by Git across the whole monorepo. Note that `data/sample_output.json` is intentionally kept tracked for the initial Vercel draft.
- **Safe to Edit?** Edit carefully — never remove `.env` or `node_modules/` exclusions.

#### `AGENTS.md`
- **Purpose:** Standing engineering and compliance instructions read by AI coding agents working in this repo.
- **Key Contents:** Core rules (deterministic math only, strict `source_page` citations, zero-division/missing-data guards, stack overview, pytest requirement) and regulatory posture (non-SEBI-registered, educational only).
- **Inputs & Outputs / Connections:** References `docs/PRD.md`, `rules/kpi-definitions.md` (actual file on disk is `rules/kpi-definations.md`), and `rules/compliance.md`.
- **Safe to Edit?** Edit only when changing project-wide engineering conventions or stack choices.

---

### `docs/` (1 existing file + this guide)

#### `docs/PRD.md`
- **Purpose:** Master Product Requirements Document defining project goals, non-goals, the 14-KPI matrix, sector adjustments, near-zero-cost architecture, compliance guardrails, and MVP roadmap.
- **Key Contents:** Sections 1–10 covering context, problem statement, FR1–FR6, SEBI non-advisory notice, rollout phases (Phase 1 Web, Phase 2 Remotion video, Phase 3 WhatsApp RAG), and success metrics.
- **Inputs & Outputs / Connections:** Source reference for `supabase/schema.sql`, `supabase/seed_kpi_guide.sql`, `backend/kpi_engine.py`, and `web/`.
- **Safe to Edit?** Yes — update when product scope, roadmap milestones, or MVP requirements evolve.

#### `docs/CODEBASE_GUIDE.md`
- **Purpose:** This reference document mapping every file and data flow in the repository.
- **Key Contents:** ASCII repo tree, end-to-end data flow diagram, file-by-file breakdown, and quick-edit cheat sheet.
- **Inputs & Outputs / Connections:** Documentation only; not imported by any code.
- **Safe to Edit?** Yes — update whenever you add, rename, or remove major modules.

---

### `rules/` (2 files)

#### `rules/compliance.md`
- **Purpose:** Defines the mandatory verbatim SEBI non-advisory disclaimer, the prohibited terms blocklist, and neutral tone guidelines.
- **Key Contents:** Exact mandatory disclaimer string, 20 prohibited phrases (case-insensitive), and factual phrasing standard.
- **Inputs & Outputs / Connections:** Mirrored in `backend/pipeline.py` (`MANDATORY_DISCLAIMER`, `PROHIBITED_TERMS`) and `web/src/lib/types.ts` (`MANDATORY_DISCLAIMER`), rendered by `web/src/components/DisclaimerBanner.tsx`.
- **Safe to Edit?** Keep synced — any change here must also be mirrored in `backend/pipeline.py` and `web/src/lib/types.ts`.

#### `rules/kpi-definations.md`
- **Purpose:** Canonical specification for all 14 core KPI formulas, `Healthy` / `Watch` / `Red Flag` thresholds, accounting traps, and sector overrides (note: filename is spelled `definations`).
- **Key Contents:** Formulas and thresholds for Valuation (3), Profitability (4), Growth (2), Leverage & Solvency (2), Cash Flow & Efficiency (3), plus overrides for BFSI, SaaS/Asset-Light Tech, and Infra/Power/Auto.
- **Inputs & Outputs / Connections:** Source of truth mirrored in `supabase/seed_kpi_guide.sql`, `backend/kpi_engine.py`, and `web/src/lib/kpi-guide.ts`.
- **Safe to Edit?** Keep synced — whenever changing a formula or threshold, update `kpi_engine.py`, `seed_kpi_guide.sql`, `kpi-guide.ts`, and `test_kpi_engine.py` together.

---

### `supabase/` (2 files)

#### `supabase/schema.sql`
- **Purpose:** Defines the PostgreSQL + `pgvector` schema for storing companies, raw financials, computed KPIs, the learning guide, and embedded filing excerpts.
- **Key Contents:** `CREATE EXTENSION IF NOT EXISTS vector`; 5 tables: `companies`, `kpi_learning_guide`, `raw_financials`, `computed_kpis` (with `CHECK` constraint for `'Healthy'`, `'Watch'`, `'Red Flag'`, `'N/A'`, `'BFSI_OVERRIDE'`), and `filing_chunks` (`vector(768)` + HNSW cosine index); uniqueness constraints and lookup indexes.
- **Inputs & Outputs / Connections:** Run once in Supabase SQL Editor. Field names mirror `backend/kpi_engine.py` (`RawFinancialYear`, `ComputedKPI`) and `web/src/lib/types.ts`.
- **Safe to Edit?** Edit carefully — use SQL migrations after production data exists so existing rows aren't disrupted.

#### `supabase/seed_kpi_guide.sql`
- **Purpose:** Idempotently populates all 14 KPI educational records into `kpi_learning_guide`.
- **Key Contents:** `INSERT INTO kpi_learning_guide ... ON CONFLICT (kpi_key) DO UPDATE` for all 14 KPI keys (`pe_ratio`, `pb_ratio`, `ev_ebitda`, `ebitda_margin`, `pat_margin`, `roe`, `roce`, `rev_cagr_3y`, `pat_cagr_3y`, `debt_to_equity`, `interest_coverage`, `ocf_to_pat`, `fcf`, `dso`).
- **Inputs & Outputs / Connections:** Run after `supabase/schema.sql`. Mirrors `rules/kpi-definations.md` and `web/src/lib/kpi-guide.ts`.
- **Safe to Edit?** Yes — safe to re-run whenever updating plain-English text, ranges, traps, or sector caveats.

---

### `backend/` (5 files)

#### `backend/__init__.py`
- **Purpose:** Marks `backend/` as a Python package so imports like `from backend.kpi_engine import ...` work cleanly in tests and scripts.
- **Key Contents:** Module docstring only.
- **Inputs & Outputs / Connections:** Enables `backend/tests/test_kpi_engine.py` and `backend/pipeline.py` to import `backend.kpi_engine`.
- **Safe to Edit?** Leave untouched.

#### `backend/kpi_engine.py`
- **Purpose:** Pure-Python deterministic calculation engine computing all 14 KPIs with zero-division, negative-equity, negative-base CAGR, missing-value, and `BFSI_OVERRIDE` guards.
- **Key Contents:**
  - Pydantic models: `RawFinancialYear`, `ComputedKPI` (`BenchmarkStatus = Literal["Healthy", "Watch", "Red Flag"]` via `typing_extensions`).
  - Constants: `BFSI_OVERRIDE_TAG`, `BFSI_OVERRIDDEN_KPIS`, `BFSI_OVERRIDE_NOTE`, `SAAS_TECH_NOTE`, `INFRA_POWER_AUTO_NOTE`.
  - Sector helper: `is_bfsi_sector()`.
  - 14 KPI functions: `compute_pe_ratio`, `compute_pb_ratio`, `compute_ev_ebitda`, `compute_ebitda_margin`, `compute_pat_margin`, `compute_roe`, `compute_roce`, `compute_rev_cagr_3y`, `compute_pat_cagr_3y`, `compute_debt_to_equity`, `compute_interest_coverage`, `compute_ocf_to_pat`, `compute_fcf`, `compute_dso`.
  - Orchestrators: `compute_all_kpis()`, `kpis_to_dict()`.
- **Inputs & Outputs / Connections:** Consumes `RawFinancialYear[]` from `backend/pipeline.py` (or tests) and outputs `ComputedKPI[]`. Verified by `backend/tests/test_kpi_engine.py`.
- **Safe to Edit?** Yes, when updating math/thresholds/sector rules — always run `pytest` afterward and keep `rules/kpi-definations.md`, `seed_kpi_guide.sql`, and `web/src/lib/kpi-guide.ts` in sync.

#### `backend/pipeline.py`
- **Purpose:** Orchestrates PDF parsing, two-agent CrewAI extraction and compliance review via Gemini Flash, deterministic KPI calculation, and JSON export via CLI.
- **Key Contents:**
  - Constants: `MANDATORY_DISCLAIMER`, `PROHIBITED_TERMS`.
  - Pydantic schemas: `CitedDisclosure`, `ExtractedFilingData`, `ComplianceReviewOutput`, `PipelineOutputPayload`.
  - PDF helpers: `extract_pdf_pages()`, `chunk_tagged_pages()`, `_format_table_as_markdown()`.
  - Compliance guards: `find_prohibited_terms()`, `validate_payload_compliance()`.
  - CrewAI runner: `_build_gemini_llm()`, `run_crewai_pipeline()` (Filing Extractor Agent + Compliance Gatekeeper Agent).
  - Dry-run / CLI: `build_mock_payload()`, `write_payload()`, `main()` (`--pdf`, `--out`, `--filing-type`, `--max-pages`, `--model`, `--mock`).
- **Inputs & Outputs / Connections:** Reads a PDF (or mock fixture), calls `compute_all_kpis()` from `backend/kpi_engine.py`, checks against `rules/compliance.md`, and writes `data/sample_output.json`.
- **Safe to Edit?** Yes — tweak prompt templates, Gemini model name, chunk size, or mock sample data here. Never let the LLM calculate ratios.

#### `backend/requirements.txt`
- **Purpose:** Lists all Python dependencies required to run the deterministic engine, live PDF/CrewAI pipeline, future Supabase client, and tests.
- **Key Contents:** `pydantic`, `typing-extensions`, `pdfplumber`, `pypdf`, `crewai`, `litellm`, `python-dotenv`, `supabase`, `pytest`.
- **Inputs & Outputs / Connections:** Used with `pip install -r backend/requirements.txt`. Note that `--mock` mode only requires `pydantic` and `typing-extensions`.
- **Safe to Edit?** Yes — add new backend packages here as you build ingestion or Supabase upload scripts.

#### `backend/tests/test_kpi_engine.py`
- **Purpose:** Automated `pytest` suite verifying mathematical accuracy, `BFSI_OVERRIDE`, and edge-case guards in `backend/kpi_engine.py`.
- **Key Contents:** `EXPECTED_KPI_KEYS`, `_manufacturing_3y()`, `test_manufacturing_company_all_14_kpis()`, `test_bfsi_override_for_bank_nbfc()`, `test_edge_cases_zero_revenue_negative_pat_missing_receivables()`, `test_negative_equity_roe_guard()`.
- **Inputs & Outputs / Connections:** Imports and tests `backend/kpi_engine.py`. Run via `python -m pytest -v backend/tests/test_kpi_engine.py`.
- **Safe to Edit?** Yes — add new test cases for every new sector override, formula tweak, or edge case.

---

### `data/` (1 file)

#### `data/sample_output.json`
- **Purpose:** Canonical output JSON produced by `backend/pipeline.py --mock --out data/sample_output.json` representing a 4-year mock manufacturing DRHP (`Aether Precision Components Ltd`).
- **Key Contents:** `company_name`, `ticker_or_status`, `sector`, `filing_type`, `executive_summary`, `raw_financials` (`FY23`–`FY26`), `computed_kpis` (all 14 KPIs), `top_risk_factors` (3 cited items), `objects_of_the_issue` (3 cited items), `compliance_verified`, `compliance_notes`, `disclaimer`.
- **Inputs & Outputs / Connections:** Written by `backend/pipeline.py`; manually copied to `web/data/sample_output.json` so Vercel can bundle it cleanly.
- **Safe to Edit?** Better to regenerate via `python backend/pipeline.py --mock` (or `--pdf`) rather than hand-editing calculated values.

---

### `web/` (22 files)

#### `web/.gitignore`
- **Purpose:** Web-app-specific Git ignore rules keeping dependencies, build output, local Vercel state, and `.env*` secrets out of Git.
- **Key Contents:** `node_modules/`, `.next/`, `out/`, `.vercel/`, `.env`, `.env.local`, `.env*.local`, `.DS_Store`, `*.tsbuildinfo`, `next-env.d.ts`.
- **Inputs & Outputs / Connections:** Read by Git inside `web/`.
- **Safe to Edit?** Edit carefully — keep secrets and build folders excluded.

#### `web/.vercel/project.json` *(local, gitignored)*
- **Purpose:** Stores the local link between `web/` and your Vercel project created by the Vercel CLI.
- **Key Contents:** Local Vercel project/org identifiers (not committed to Git).
- **Inputs & Outputs / Connections:** Auto-created and read by `npx vercel` commands.
- **Safe to Edit?** Leave untouched — managed by Vercel CLI.

#### `web/.vercel/README.txt` *(local, gitignored)*
- **Purpose:** Auto-generated note explaining why the `.vercel/` folder exists and advising not to share or commit it.
- **Key Contents:** Informational text from Vercel CLI.
- **Inputs & Outputs / Connections:** Informational only.
- **Safe to Edit?** Leave untouched.

#### `web/data/sample_output.json`
- **Purpose:** Copy of `data/sample_output.json` placed inside `web/` so Vercel builds with Root Directory set to `web` can bundle it directly with zero external filesystem calls.
- **Key Contents:** Identical schema and payload as `data/sample_output.json`.
- **Inputs & Outputs / Connections:** Statically imported by `web/src/lib/data.ts`.
- **Safe to Edit?** Re-copy from root `data/sample_output.json` whenever regenerating pipeline output (until Supabase replaces it).

#### `web/next.config.js`
- **Purpose:** Next.js configuration file for build and runtime behavior.
- **Key Contents:** `nextConfig` with `reactStrictMode: true`.
- **Inputs & Outputs / Connections:** Read by `next dev`, `next build`, and Vercel builds.
- **Safe to Edit?** Yes — add image domains, redirects, headers, or experimental flags here when needed.

#### `web/next-env.d.ts` *(auto-generated, gitignored)*
- **Purpose:** TypeScript declaration references for Next.js types and image imports.
- **Key Contents:** Triple-slash references to `next` and `next/image-types/global`.
- **Inputs & Outputs / Connections:** Automatically generated/updated by Next.js during `dev`/`build`.
- **Safe to Edit?** Do not edit manually (changes are overwritten by Next.js).

#### `web/package.json`
- **Purpose:** Defines the frontend package metadata, npm scripts, and dependencies.
- **Key Contents:** Scripts (`dev`, `build`, `start`, `lint`); dependencies (`next@13.5.6`, `react@18.2.0`, `react-dom@18.2.0`); devDependencies (`typescript`, `tailwindcss`, `postcss`, `autoprefixer`, `@types/*`).
- **Inputs & Outputs / Connections:** Read by `npm` and Vercel during build/install.
- **Safe to Edit?** Yes — add packages like `@supabase/supabase-js` or icon/chart libraries here via `npm install`.

#### `web/package-lock.json`
- **Purpose:** Locks exact resolved npm dependency versions for reproducible local and Vercel installs.
- **Key Contents:** Full dependency graph and integrity hashes.
- **Inputs & Outputs / Connections:** Managed automatically by `npm install`.
- **Safe to Edit?** Do not edit manually — let `npm` update it.

#### `web/postcss.config.js`
- **Purpose:** Registers Tailwind CSS and Autoprefixer with Next.js's CSS pipeline.
- **Key Contents:** `plugins: { tailwindcss: {}, autoprefixer: {} }`.
- **Inputs & Outputs / Connections:** Used automatically during `next dev` / `next build` to process `src/app/globals.css`.
- **Safe to Edit?** Rarely needed — leave as-is unless adding PostCSS plugins.

#### `web/tailwind.config.js`
- **Purpose:** Configures Tailwind CSS template scanning paths and theme extensions.
- **Key Contents:** `content` globs pointing to `./src/app/**`, `./src/components/**`, and `./src/lib/**`.
- **Inputs & Outputs / Connections:** Read by Tailwind CSS during CSS generation.
- **Safe to Edit?** Yes — customize fonts, brand colors, spacing, or Tailwind plugins under `theme.extend`.

#### `web/tsconfig.json`
- **Purpose:** TypeScript compiler configuration for strict type-checking and path aliases.
- **Key Contents:** `strict: true`, `resolveJsonModule: true` (enables importing `sample_output.json`), `moduleResolution: "bundler"`, and path alias `@/* -> ./src/*`.
- **Inputs & Outputs / Connections:** Used by `tsc`, Next.js builds, and your IDE.
- **Safe to Edit?** Edit carefully — removing `resolveJsonModule` breaks `web/src/lib/data.ts`.

#### `web/tsconfig.tsbuildinfo` *(auto-generated, gitignored)*
- **Purpose:** Stores incremental TypeScript compilation metadata to speed up repeat type-checks.
- **Key Contents:** Binary/JSON cache produced by `tsc`.
- **Inputs & Outputs / Connections:** Read/written automatically by TypeScript.
- **Safe to Edit?** Do not edit manually (safe to delete anytime; it regenerates).

#### `web/src/app/globals.css`
- **Purpose:** Entry stylesheet injecting Tailwind base, component, and utility layers plus default light background and dark slate text.
- **Key Contents:** `@tailwind base`, `@tailwind components`, `@tailwind utilities`, `html, body` defaults (`#f8fafc` / `#0f172a`).
- **Inputs & Outputs / Connections:** Imported once by `web/src/app/layout.tsx`.
- **Safe to Edit?** Yes — add global font variables, scrollbar styling, or custom utility classes here.

#### `web/src/app/layout.tsx`
- **Purpose:** Root App Router layout wrapping every route with HTML metadata and base styling.
- **Key Contents:** Exported `metadata` (`title`, `description`) and `RootLayout` component.
- **Inputs & Outputs / Connections:** Imports `globals.css`; wraps `web/src/app/page.tsx` and any future routes (e.g., `/company/[id]`).
- **Safe to Edit?** Yes — add global fonts (`next/font`), navigation bars, or providers here.

#### `web/src/app/page.tsx`
- **Purpose:** Home Server Component that loads the company scorecard and KPI learning guide and passes them to the interactive client view.
- **Key Contents:** Async `HomePage()` calling `getCompanyScorecard()` and `getKpiLearningGuide()`.
- **Inputs & Outputs / Connections:** Reads from `web/src/lib/data.ts`; renders `web/src/components/ScorecardClient.tsx`.
- **Safe to Edit?** Yes — update when adding multi-company routing, search params, or server-side filtering.

#### `web/src/components/DisclaimerBanner.tsx`
- **Purpose:** Renders the exact mandatory non-advisory disclaimer from `rules/compliance.md` in both header and footer styles.
- **Key Contents:** Default export `DisclaimerBanner({ variant?: "header" | "footer" })`.
- **Inputs & Outputs / Connections:** Imports `MANDATORY_DISCLAIMER` from `web/src/lib/types.ts`; used twice by `ScorecardClient.tsx`.
- **Safe to Edit?** Styling is safe to edit; never weaken, hide, or shorten the legal disclaimer text itself.

#### `web/src/components/KpiLearningDrawer.tsx`
- **Purpose:** Accessible slide-over panel opened when a user clicks any KPI card, displaying full educational context alongside the company's real numbers.
- **Key Contents:** Default export `KpiLearningDrawer({ kpi, guide, companyName, onClose })` with backdrop click and Escape-key close, plain-English explanation, formula + plugged-in computation, Healthy/Watch/Red Flag rubric, "When This Metric Lies" traps, sector caveats/overrides, and filing `source_page` badge.
- **Inputs & Outputs / Connections:** Uses `formatKpiValue()` from `web/src/lib/kpi-guide.ts`, `StatusBadge`, and types from `web/src/lib/types.ts`; rendered by `ScorecardClient.tsx`.
- **Safe to Edit?** Yes — tweak layout, animations, typography, or add interactive tooltips/charts here.

#### `web/src/components/ScorecardClient.tsx`
- **Purpose:** Main interactive client view displaying the company header, status summary counters, 5-section KPI scorecard grid, Risk Factors, Objects of the Issue, raw audited financial table, disclaimers, and slide-over drawer state.
- **Key Contents:** Default export `ScorecardClient({ data, guideMap })`, `useState` for `selectedKey`, `useMemo` indexes (`kpiByKey`, `counts`).
- **Inputs & Outputs / Connections:** Receives props from `page.tsx`; imports `KPI_CATEGORIES`, `formatKpiValue`, `DisclaimerBanner`, `StatusBadge`, and `KpiLearningDrawer`.
- **Safe to Edit?** Yes — primary file for UI refinements, filtering, search, peer comparison tabs, or charts.

#### `web/src/components/StatusBadge.tsx`
- **Purpose:** Displays a neutral color-coded pill badge for each KPI status (`Healthy`, `Watch`, `Red Flag`, or `N/A`).
- **Key Contents:** Default export `StatusBadge({ status })`, `STYLE_MAP`, `DOT_MAP`.
- **Inputs & Outputs / Connections:** Consumes `BenchmarkStatus` from `web/src/lib/types.ts`; used by `ScorecardClient.tsx` and `KpiLearningDrawer.tsx`.
- **Safe to Edit?** Styling is safe to tweak; keep labels strictly neutral (never Buy/Sell/Bullish/Bearish).

#### `web/src/lib/data.ts`
- **Purpose:** Isolated data-access layer designed so swapping from the local JSON bundle to Supabase PostgreSQL only requires changing this one file.
- **Key Contents:** Exported async functions `getCompanyScorecard()` (imports `../../data/sample_output.json`) and `getKpiLearningGuide()` (returns `KPI_LEARNING_GUIDE`).
- **Inputs & Outputs / Connections:** Called by `web/src/app/page.tsx`. Reads `web/data/sample_output.json` and `web/src/lib/kpi-guide.ts`.
- **Safe to Edit?** Yes — this is the exact swap point when connecting `@supabase/supabase-js`.

#### `web/src/lib/kpi-guide.ts`
- **Purpose:** Stores the 5 scorecard category definitions, all 14 KPI learning guide entries (formula, plain-English, ranges, traps, sector caveats), and the value formatter.
- **Key Contents:** Exported `KPI_CATEGORIES`, `KPI_LEARNING_GUIDE`, and `formatKpiValue(value, kpiKey)`.
- **Inputs & Outputs / Connections:** Mirrors `rules/kpi-definations.md` and `supabase/seed_kpi_guide.sql`; used by `data.ts`, `ScorecardClient.tsx`, and `KpiLearningDrawer.tsx`.
- **Safe to Edit?** Yes — edit wording/units/descriptions here (keep formulas and ranges synced with `rules/kpi-definations.md` and `supabase/seed_kpi_guide.sql`).

#### `web/src/lib/types.ts`
- **Purpose:** Central TypeScript type definitions mirroring Python Pydantic schemas and holding the shared mandatory disclaimer constant.
- **Key Contents:** Types/interfaces `BenchmarkStatus`, `KpiCategory`, `CitedDisclosure`, `RawFinancialYear`, `ComputedKPI`, `KpiLearningGuideEntry`, `CompanyScorecardPayload`, and constant `MANDATORY_DISCLAIMER`.
- **Inputs & Outputs / Connections:** Imported across `web/src/lib/*` and `web/src/components/*`.
- **Safe to Edit?** Keep synced with `backend/kpi_engine.py`, `backend/pipeline.py`, and `supabase/schema.sql`.

---

## 4. Quick Reference Cheat Sheet

| If I want to... | Edit this file (and keep synced with) |
| :--- | :--- |
| Change a KPI formula or Healthy / Watch / Red Flag threshold | `backend/kpi_engine.py` (then run `pytest`) + `rules/kpi-definations.md` + `supabase/seed_kpi_guide.sql` + `web/src/lib/kpi-guide.ts` |
| Add a new sector override or caveat | `backend/kpi_engine.py` + `rules/kpi-definations.md` + `supabase/seed_kpi_guide.sql` + `web/src/lib/kpi-guide.ts` |
| Update the mandatory SEBI disclaimer or prohibited terms | `rules/compliance.md` + `backend/pipeline.py` + `web/src/lib/types.ts` |
| Parse a real DRHP/RHP/Annual Report PDF or swap Gemini model | Run `python backend/pipeline.py --pdf ... --model ...` (prompts live in `backend/pipeline.py`) |
| Add a new mock company or regenerate sample KPI data | Edit `build_mock_payload()` in `backend/pipeline.py`, run `--mock`, then copy `data/sample_output.json` → `web/data/sample_output.json` |
| Tweak the KPI scorecard cards, colors, or page layout | `web/src/components/ScorecardClient.tsx` and `web/src/components/StatusBadge.tsx` |
| Tweak the slide-over Embedded Learning Guide drawer UI | `web/src/components/KpiLearningDrawer.tsx` |
| Edit plain-English KPI explanations or "When This Metric Lies" traps | `web/src/lib/kpi-guide.ts` + `supabase/seed_kpi_guide.sql` |
| Switch the frontend from static JSON to live Supabase | `web/src/lib/data.ts` (and install `@supabase/supabase-js` in `web/package.json`) |
| Add database tables, columns, or vector search indexes | `supabase/schema.sql` (+ update `backend/kpi_engine.py` / `web/src/lib/types.ts` if shapes change) |
| Add Python packages for parsing/agents | `backend/requirements.txt` |
| Change Next.js, Tailwind, or Vercel build settings | `web/next.config.js`, `web/tailwind.config.js`, `web/package.json` (and Vercel project **Root Directory** = `web`) |
