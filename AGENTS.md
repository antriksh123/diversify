# AGENTS.md — Stock & IPO KPI Breakdown Pipeline

## Project Context
- Read `docs/PRD.md` before proposing architecture, schema, or UI changes.
- Reference `rules/kpi-definitions.md` for all formulas, thresholds, and sector swaps.
- Reference `rules/compliance.md` for all legal disclaimers and prohibited vocabulary.
- Goal: Build an automated, near-zero-cost (< ₹400/month) pipeline that parses Indian equity/IPO filings (DRHP/RHP/Annual Reports) into structured KPIs with an embedded educational learning guide.

## Core Engineering Rules
1. **Deterministic Math Only:** LLMs may extract raw financial line items (`revenue`, `ebitda`, `pat`, `total_debt`, `equity`, `ocf`, `capex`, `receivables`, etc.) from filings, but ALL derived ratios and CAGRs MUST be computed in pure Python (`backend/kpi_engine.py`). Never ask an LLM to calculate financial ratios.
2. **Strict Source Citations:** Every extracted raw financial figure and summary claim MUST carry a `source_page` number and filing reference (e.g., `"DRHP p. 214"`).
3. **Zero-Division & Missing Data Guards:** Handle missing values, zero denominators, negative equity, and bank/NBFC sector exceptions cleanly by returning `None` with an explanatory status note rather than crashing or inventing numbers.
4. **Data Flow & Stack:**
   - Ingestion & Parsing: Python (`pdfplumber` / `pypdf`), scheduled via GitHub Actions.
   - Multi-Agent Pipeline: CrewAI + Gemini Flash API (with Pydantic strict output schemas).
   - Database: Supabase (PostgreSQL + `pgvector` free tier).
   - Frontend: Next.js (App Router) + Tailwind CSS, deployed on Vercel (free tier).
5. **Working Mode:**
   - Always present a brief plan before generating or modifying multiple files.
   - Write unit tests (`pytest`) for all Python math functions.
   - Never hardcode API keys; use `.env` and maintain `.env.example`.

## Regulatory Posture
- This is strictly an **educational and informational** tool. The creator is **not** a SEBI-registered Research Analyst (RA) or Investment Adviser (IA).
- Never generate Buy/Sell/Hold/Apply/Avoid advice, price targets, listing-gain estimates, or GMP figures.