# System Architecture — Diversify (Stock & IPO KPI Breakdown Pipeline)

Visual architecture reference reflecting the **current live state** of the repository. Live MVP components use **solid borders/arrows**; planned Phase 2/3 components (such as live Supabase persistence, Remotion video, and WhatsApp RAG) are clearly labeled **Planned** with **dashed borders/arrows**.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph EXT["External Data Sources"]
        PDF["SEBI / DRHP / RHP / Annual Report PDFs"]
        CSV["NSE Past Issues CSV Export"]
        IAPI["IndianAPI.in (IPO Feed + NSE/BSE Prices)"]
        TDATA["Twelve Data API (Price Fallback)"]
        CURR["Currents API (Indian Business News)"]
        GEM["Gemini Flash API (Extraction & Summaries)"]
    end

    subgraph AUTO["Automation & Scheduling"]
        GHA["GitHub Actions (.github/workflows/sync_data.yml)"]
        WIN["Windows Task Scheduler (run_sync.ps1, Mon-Fri 09:30 & 16:30)"]
    end

    subgraph BE["Python Backend (backend/)"]
        PIPE["backend/pipeline.py (pdfplumber + CrewAI)"]
        ENG["backend/kpi_engine.py (Pure Python 14 KPIs)"]
        SYNC_IPO["backend/data_sync/fetch_ipos.py"]
        SYNC_MKT["backend/data_sync/fetch_market_data.py"]
        SYNC_NEWS["backend/data_sync/fetch_news.py"]
        RULES["rules/compliance.md & rules/kpi-definations.md"]
    end

    subgraph STORE["Data Storage"]
        JSON_OUT["data/sample_output.json"]
        WEB_JSON["web/data/*.json (ipos, news, sample_output, portfolio_sample)"]
        SUPA["Planned: Supabase (PostgreSQL + pgvector 768-dim)"]
    end

    subgraph FE["Frontend — Next.js App Router on Vercel (web/)"]
        HOME["/ (IPO List & Subscription Multiples)"]
        DETAIL["/ipo/[slug] (14-KPI Scorecard + Learning Drawer)"]
        NEWS["/news (Simplified Market Briefs)"]
        PORT["/portfolio (Allotment Tracker + CSV Export)"]
        MATH["web/lib/portfolioMath.ts (Listing Gain & XIRR)"]
        LS["Browser localStorage (User Holdings)"]
    end

    subgraph FUT["Planned Phase 2 / 3 Channels"]
        VID["Planned: Remotion + Edge TTS Video"]
        WA["Planned: FastAPI + WhatsApp RAG Bot"]
    end

    PDF --> PIPE
    CSV --> SYNC_IPO
    GEM --> PIPE
    PIPE --> ENG
    RULES --> PIPE
    RULES --> ENG
    RULES --> SYNC_IPO
    RULES --> SYNC_NEWS
    ENG --> JSON_OUT
    JSON_OUT --> WEB_JSON

    GHA --> SYNC_IPO
    GHA --> SYNC_MKT
    GHA --> SYNC_NEWS
    WIN --> SYNC_IPO
    WIN --> SYNC_MKT
    WIN --> SYNC_NEWS

    IAPI --> SYNC_IPO
    IAPI --> SYNC_MKT
    TDATA --> SYNC_MKT
    CURR --> SYNC_NEWS
    GEM --> SYNC_NEWS

    SYNC_IPO --> WEB_JSON
    SYNC_MKT --> WEB_JSON
    SYNC_NEWS --> WEB_JSON

    WEB_JSON --> HOME
    WEB_JSON --> DETAIL
    WEB_JSON --> NEWS
    WEB_JSON --> PORT
    LS <--> PORT
    MATH --> PORT

    PIPE -.->|"Planned"| SUPA
    SUPA -.->|"Planned"| DETAIL
    SUPA -.->|"Planned"| NEWS
    SUPA -.->|"Planned"| PORT
    WEB_JSON -.->|"Planned"| VID
    SUPA -.->|"Planned"| WA

    classDef planned fill:#f8fafc,stroke:#64748b,stroke-width:2px,stroke-dasharray: 5 5,color:#334155
    class SUPA,VID,WA planned
```

- **Live MVP layer:** Static JSON snapshots in `web/data/` (`ipos.json`, `news.json`, `sample_output.json`, `portfolio_sample.json`) power the Vercel-hosted Next.js App Router frontend at zero recurring cost.
- **Automation & backend:** `backend/pipeline.py` and `backend/kpi_engine.py` handle filing extraction and deterministic Python ratios, while `backend/data_sync/` is triggered twice daily on weekdays via `.github/workflows/sync_data.yml` and local Windows Task Scheduler (`backend/data_sync/run_sync.ps1`).
- **Planned extensions (dashed):** `supabase/schema.sql` and `supabase/seed_kpi_guide.sql` are ready in the repo but not yet connected to the live app; Phase 2 (Remotion video) and Phase 3 (WhatsApp RAG bot) are roadmap items from `docs/PRD.md`.

---

## 2. End-to-End Data Flow Diagram

```mermaid
flowchart LR
    subgraph PATH_A["Path A: Filing PDF to KPI Scorecard"]
        A1["DRHP / RHP PDF"] --> A2["pdfplumber (PAGE N tags)"]
        A2 --> A3["CrewAI Filing Extractor & Compliance Gatekeeper"]
        A3 --> A4["Deterministic kpi_engine.py (14 KPIs)"]
        A4 --> A5["data/sample_output.json & web/data/sample_output.json"]
        A5 --> A6["/ipo/[slug] & KpiLearningDrawer"]
    end

    subgraph PATH_B["Path B: Scheduled Market Data & News Sync"]
        B1["GitHub Actions / run_sync.ps1 (Weekdays 09:30 & 16:30)"] --> B2["fetch_ipos.py & fetch_market_data.py"]
        B1 --> B3["fetch_news.py (Currents + Gemini Flash)"]
        B2 --> B4["web/data/ipos.json (306 IPOs)"]
        B3 --> B5["web/data/news.json (8 briefs)"]
        B4 --> B6["Git Push -> Vercel Auto-Rebuild"]
        B5 --> B6
        B6 --> B7["/, /news, /portfolio"]
    end

    subgraph PATH_C["Path C: Client-Side Portfolio Tracker"]
        C1["User browser localStorage"] --> C2["portfolioMath.ts (Listing Gain, Total Gain, XIRR)"]
        C2 --> C3["/portfolio (Summary Cards, Modals & CSV Export)"]
        C3 --> C1
    end

    B4 -.->|"Future Supabase Sync"| S1["Planned: Supabase DB"]
    A5 -.->|"Future Supabase Sync"| S1

    classDef planned fill:#f8fafc,stroke:#64748b,stroke-width:2px,stroke-dasharray: 5 5,color:#334155
    class S1 planned
```

- **Path A (Filing → Scorecard):** `backend/pipeline.py` extracts page-tagged text/tables with `pdfplumber`, runs CrewAI extraction + compliance review, delegates **all** arithmetic to `backend/kpi_engine.py` (tested by `backend/tests/test_kpi_engine.py`), and feeds `web/src/app/ipo/[slug]/page.tsx` via `web/src/lib/data.ts`.
- **Path B (Scheduled Sync → Live Site):** `.github/workflows/sync_data.yml` and `backend/data_sync/run_sync.ps1` invoke `fetch_ipos.py`, `fetch_market_data.py`, and `fetch_news.py`, committing updates to `web/data/ipos.json` and `web/data/news.json` only when changed so Vercel rebuilds automatically.
- **Path C (User Portfolio):** `web/src/components/PortfolioClient.tsx` persists user-entered allotments in browser `localStorage` and runs deterministic calculations from `web/lib/portfolioMath.ts` (re-exported via `web/src/lib/portfolio-math.ts`) on `/portfolio`.

---

## 3. Compliance & Guardrail Sequence

```mermaid
sequenceDiagram
    participant Filing as "DRHP / RHP PDF or Live Feed"
    participant Extract as "Extractor (pipeline.py / fetch_*.py)"
    participant Engine as "kpi_engine.py (Pure Python)"
    participant Gate as "Compliance Gatekeeper (rules/compliance.md)"
    participant Store as "web/data/*.json"
    participant UI as "Next.js UI (DisclaimerBanner & Drawer)"

    Filing->>Extract: "Raw text [PAGE N], tables, or API records"
    Extract->>Extract: "Attach mandatory source_page citation to every item"
    Extract->>Engine: "RawFinancialYear[] (no derived ratios from LLM)"
    Engine->>Engine: "Compute 14 KPIs + zero-div / neg-equity / BFSI_OVERRIDE guards"
    Engine-->>Gate: "ComputedKPI[] with source_page & neutral status tags"
    Extract->>Gate: "Draft narrative (summary, risks, objects, news bullets)"
    Gate->>Gate: "Check prohibited blocklist (find_prohibited_terms)"
    alt "Prohibited term detected (e.g., buy now, target price, GMP)"
        Gate--xStore: "Halt write / drop violating record and strip forbidden keys"
    else "0 blocklist hits (neutral & factual)"
        Gate->>Store: "Attach verbatim SEBI non-advisory disclaimer & save JSON"
        Store->>UI: "Render StatusBadge, source_page badge & DisclaimerBanner"
    end
```

- **Strict citations & deterministic math:** `backend/pipeline.py` enforces Pydantic schemas (`RawFinancialYear`, `CitedDisclosure`) requiring `source_page` on every extracted figure and disclosure, while `backend/kpi_engine.py` exclusively calculates ratios and assigns neutral tags (`Healthy`, `Watch`, `Red Flag`, or `None` under `BFSI_OVERRIDE`).
- **Dual-layer compliance enforcement:** `rules/compliance.md` is enforced deterministically via `find_prohibited_terms()` in `backend/pipeline.py`, `backend/data_sync/fetch_ipos.py`, and `backend/data_sync/fetch_news.py` before any file write occurs.
- **Persistent UI disclosures:** `web/src/components/DisclaimerBanner.tsx` (using `MANDATORY_DISCLAIMER` from `web/src/lib/types.ts`) renders verbatim in the global footer (`web/src/app/layout.tsx`) and below page headers, alongside `StatusBadge.tsx` and citation pills in `KpiLearningDrawer.tsx`.
