# **PRD: Stock & IPO KPI Breakdown Pipeline & Embedded Learning Guide**

Product Requirements Document for an automated, zero-cost pipeline extracting audited Indian equity filings into structured metrics with an interactive learning layer.

# **1\. Document Control**

| Attribute | Specification Details |
| :---- | :---- |
| Author | Antriksh Gupta |
| Status | Draft / MVP Specification |
| Date | December 23, 2026 |
| Target Scope | Indian Equities & Initial Public Offerings (SEBI DRHP/RHP & Listed Filings) |
| Budget Constraint | Near-zero cost MVP (under ₹400/month runtime spend) |
| Regulatory Posture | Educational & informational only (Non-SEBI Registered Research Analyst/Advisor) |

# **2\. Context & Background**

* Regulatory Shift: Following SEBI's late-2026 circulars and advisories restricting regulated market participants and intermediaries from amplifying unaudited Grey Market Premium (GMP) figures, individual retail investors face an acute informational void. Speculative metrics are no longer a viable proxy for market interest.  
* Dense Primary Data: Draft Red Herring Prospectuses (DRHP), Red Herring Prospectuses (RHP), and Annual Reports remain the ultimate sources of ground-truth corporate data. However, these documents routinely span 300 to 600+ pages of dense legal disclosures, corporate histories, and complex financial annexures that overwhelm retail participants.  
* Personal Mastery & Embedded Learning: Rather than offering opaque financial outputs, the platform embeds a contextual financial learning engine directly alongside live company figures. Learners examine real company ratios with interactive breakdowns covering exact definitions, formulas, healthy boundaries, accounting traps, and sector caveats.

# **3\. Problem Statement ("Why")**

* Retail Information Asymmetry: Unvetted financial influencers and hype-driven channels distribute selective data. Retail participants require direct access to audited primary filings via automated extraction from SEBI, NSE, and BSE filings.  
* Financial Literacy Friction: Exposing learners to bare ratios (such as EV/EBITDA of 28x or ROE of 9%) without context hinders analytical development. Every metric demands plain-English interpretations, cross-metric integrity checks, and sector-adjusted benchmarks.  
* Solo Builder Constraints: Building, operating, and updating institutional-grade financial analysis pipelines typically demands expensive vendor APIs (e.g., Bloomberg, Refinitiv) and high-cost cloud compute. The system must operate reliably on free-tier, developer-friendly orchestration tools without monthly infrastructure debt.

# **4\. Goals & Non-Goals ("What")**

## **In-Scope Goals (MVP)**

* End-to-End Extraction: Ingest DRHP/RHP and listed annual report PDFs into structured, schema-compliant JSON documents with page-level citations.  
* Multi-Agent Verification Architecture: Deploy an automated pipeline (Filing Extractor, Deterministic KPI Calculator, Compliance Gatekeeper) to parse, calculate, and verify corporate disclosures.  
* Responsive Web Interface:  
  * Company & IPO KPI Scorecard across five pillars: Valuation, Profitability, Growth, Leverage & Solvency, and Cash Flow & Efficiency.  
  * Contextual Learning Panel: Slide-over drawers that show formulas populated with the company's real underlying values, interpretation bounds, and accounting manipulation traps.  
  * Static Legal Disclaimers: Persistent non-advisory disclosures across every card, page, and payload.  
* Downstream Multi-Channel Reusability: Clean JSON payloads ready for automated Remotion social video rendering and WhatsApp conversational search agents.

## **Non-Goals (Out of Scope for MVP)**

* No Buy, Sell, Hold, Apply, or Avoid advice, price targets, or expected listing-day gains.  
* No scraping or publishing of unofficial Grey Market Premium (GMP) data or unverified social media chatter.  
* No monetization, user paywalls, or gated subscriber tiers during the MVP phase.

# **5\. Core KPI Taxonomy & Embedded Learning Guide Matrix**

| Category | KPI Name | Formula | What Is Good (General Benchmark) | What Is Bad / Red Flag | Common Trap / Caveat |
| :---- | :---- | :---- | :---- | :---- | :---- |
| Valuation | Price-to-Earnings (P/E) Ratio | Market Price per Share / Diluted EPS | In line with or lower than 3-year historical median and industry peer average (e.g., 15x–25x for mature manufacturing). | Excessively elevated relative to earnings growth (\>60x without matching PAT growth) or negative (loss-making). | Cyclical peaks often produce artificially low P/E ratios because trailing earnings are at cyclical highs. |
| Valuation | Price-to-Book (P/B) Ratio | Market Capitalization / Total Tangible Net Worth | 1.0x–3.0x for asset-heavy firms; reflects reasonable pricing relative to balance sheet equity. | Significantly below 1.0x (market discounts asset quality) or \>8x without high ROE. | Misleading for asset-light technology or IP-driven firms where key value generators are not capitalized on the balance sheet. |
| Valuation | EV / EBITDA | (Market Cap \+ Total Debt \- Cash) / EBITDA | Under 10x–14x for industrial and consumer categories; lower relative to peer group. | \>25x without hyper-growth characteristics; indicates high enterprise valuation relative to core operating cash generation. | "Adjusted" EBITDA definitions in DRHPs frequently strip out recurring operating overheads, lease costs, or stock compensation. |
| Profitability | Gross / EBITDA Margin | (Gross Profit or EBITDA) / Total Revenue × 100 | Stable or expanding margins over 3 years; \>15%–20% EBITDA margin depending on sector. | Compressing margins over consecutive years; indicates lack of pricing power against input inflation. | Raw material concessions or one-off inventory revaluations can temporarily flatter a single year's operating margins. |
| Profitability | Net Profit Margin (PAT %) | Profit After Tax / Total Revenue × 100 | \>8%–12% for non-commodity businesses; continuous multi-year expansion. | Thin margins (\<3%) easily wiped out by minor operational cost increases or interest shocks. | Boosted by other non-operating income, tax credits, or exceptional asset sales prior to an IPO. |
| Profitability | Return on Equity (ROE) | PAT / Average Shareholders' Equity × 100 | Consistently \>15% across trailing 3 financial years. | \<10% (underperforming the risk-free rate plus equity risk premium). | High financial leverage (excess debt) inflates ROE by reducing the equity denominator (DuPont breakdown required). |
| Profitability | Return on Capital Employed (ROCE) | EBIT / (Total Assets \- Current Liabilities) × 100 | \>18%–20%; comfortably exceeding the company's Weighted Average Cost of Capital (WACC). | Below cost of capital (\<10%–12%); indicates enterprise is actively destroying economic capital. | Revaluation of fixed assets or high unallocated cash reserves can distort capital employed calculations. |
| Growth | Revenue CAGR (3-Year) | (Rev\_t / Rev\_{t-3})^(1/3) \- 1 | \>15% annualized organic expansion outperforming broader sector growth. | Flat (\<5%) or decelerating growth during industry expansion cycles. | Acquisitive top-line additions or low base effects right before an IPO filing. |
| Growth | PAT CAGR (3-Year) | (PAT\_t / PAT\_{t-3})^(1/3) \- 1 | Matching or exceeding top-line revenue CAGR (operating leverage). | Drastic divergence where profit growth lags top-line increases substantially. | Drastic post-tax profit surges engineered by slashed R\&D, paused marketing, or one-time deferred tax reversals. |
| Leverage & Solvency | Debt-to-Equity (D/E) Ratio | Total Debt / Total Shareholders' Equity | \<0.5x for robust balance sheets; ideally zero or net cash positive. | \>1.5x for non-infrastructure manufacturing entities. | Off-balance sheet obligations, trade payables disguised as financing, or massive operating leases (Ind AS 116). |
| Leverage & Solvency | Interest Coverage Ratio | EBIT / Gross Interest Expense | \>4.0x; signals ample operating buffer to service ongoing debt commitments. | \<1.5x; high vulnerability to revenue dips or rising benchmark interest rates. | Capitalized interest buried inside capital work-in-progress (CWIP) understates reported finance costs. |
| Cash Flow & Efficiency | OCF to PAT Ratio | Cash Flow from Operations / PAT | Consistently ≥ 1.0x across consecutive fiscal cycles. | Significantly \< 1.0x or persistently negative while PAT remains positive. | Aggressive revenue recognition; earnings recognized on accrual without real cash collection. |
| Cash Flow & Efficiency | Free Cash Flow (FCF) | OCF \- Capital Expenditures (CapEx) | Consistently positive cash generation after maintaining and expanding productive assets. | Structural negative FCF over long horizons requiring periodic dilution or debt raises. | Artificially curtailed CapEx in pre-IPO periods designed to cosmetically conserve cash. |
| Cash Flow & Efficiency | Days Sales Outstanding (DSO) | (Average Accounts Receivable / Total Revenue) × 365 | Stable or decreasing trend in line with standard credit terms (e.g., 30–60 days). | Spiking receivable days relative to history and immediate industry peers. | Channel stuffing; shipping excess goods to distributors at fiscal year-end on extended credit terms. |

## **Sector-Specific Accounting Adjustments**

* Banking, Financial Services & Insurance (BFSI): Traditional leverage metrics (Debt-to-Equity, EV/EBITDA) are invalid because debt functions as raw inventory. The pipeline replaces these with Net Interest Margin (NIM), Gross/Net Non-Performing Assets (GNPA/NNPA), Provision Coverage Ratio (PCR), Capital Adequacy Ratio (CRAR), CASA Ratio, and Price-to-Book (P/B).  
* SaaS & Asset-Light Tech: Asset-based valuation models fail due to negative net worth or low tangible assets. Analysis prioritizes Annual Recurring Revenue (ARR), Net Retention Rate (NRR), Customer Acquisition Cost (CAC) payback, and Cash Burn rates over traditional P/E or P/B.  
* Capital-Intensive Sectors (Infra, Power, Auto): Evaluation requires benchmarking ROCE strictly against estimated WACC, monitoring Capital Work-in-Progress (CWIP) age, and checking for asset impairments.

# **6\. System Architecture & Tech Stack (Near-Zero Cost)**

* Development & Agent Orchestration: Google Antigravity 2.0 (Desktop environment & agy CLI). Structured prompts and execution policies managed via AGENTS.md and modular rules/\*.md workflows to enforce deterministic runs.  
* Filing Ingestion & Document Processing: Python engine running pdfplumber, pypdf, and the LlamaParse free tier. Automated pipelines trigger via GitHub Actions cron workflows (free public/low-private compute tiers) when new DRHPs or annual filings are posted on SEBI/exchanges.  
* Multi-Agent Core Engine: Lightweight Python agents using CrewAI / LangGraph running on free-tier LLM endpoints (Gemini 1.5 Flash via Google AI Studio / Groq Cloud):  
  * Agent 1 (Filing Extractor): Scans document sections ("Financial Statements", "Basis for Issue Price", "Objects of the Issue", "Risk Factors") to extract raw financial figures and citations.  
  * Agent 2 (KPI & Benchmark Calculator): Executes pure deterministic arithmetic in Python (preventing LLM calculation errors) and assigns neutral tags (Healthy, Caution, Risk) based on the KPI matrix.  
  * Agent 3 (Compliance Gatekeeper): Runs rule-based and semantic evaluations to eliminate subjective or promotional terms ("multibagger", "guaranteed listing gains", "must buy", "high upside").  
* Storage & Persistence: Supabase Free Tier providing managed PostgreSQL (structured KPI JSON, filing metadata, company indices) and pgvector for semantic retrieval of contextual filing excerpts.  
* Frontend Web Application: Next.js (App Router) styled with Tailwind CSS, deployed on Vercel's hobby tier for sub-second edge delivery.  
* Future Distribution Integrations:  
  * Automated Social Video: Headless Remotion scripts coupled with Edge TTS to programmatically turn verified JSON summaries into 45-second educational Reels.  
  * Conversational RAG Query: FastAPI service hosted on Render/Fly.io free tiers interacting with the Meta WhatsApp Cloud API for on-demand filing queries.

# **7\. Functional Requirements & User Flows**

* FR1: Ingestion & Deterministic Math Pipeline  
  * The extraction model extracts raw audited line items: Revenue, Raw Materials, Operating Expenses, Operating Profit, Depreciation, Interest, PAT, Tangible Net Worth, Total Debt, Cash & Equivalents, CapEx, and Operating Cash Flow.  
  * Arithmetic computations are run exclusively through Python functions. LLMs never compute derived ratios.  
* FR2: Company & IPO KPI Scorecard  
  * Single-company summary views showing all 14 core metrics grouped by category.  
  * Neutral health tags applied across every metric: Healthy (meets general safe benchmark), Caution (underperforms peers or sits in marginal zone), and Risk (meets identified red flag criteria). No directional buy/sell badges.  
* FR3: Contextual KPI Learning Panel  
  * Clicking or hovering on any KPI opens a responsive drawer containing:  
    * Standard mathematical formula alongside the company's real underlying values plugged in.  
    * Plain-English conceptual summary.  
    * Quantitative evaluation rubric (Healthy vs. Caution vs. Risk).  
    * "When the Metric Lies": Common accounting workarounds and manipulation methods.  
    * Sector-specific evaluation caveats.  
* FR4: Side-by-Side Peer Benchmarking  
  * Dynamic comparative tables pulling peer competitor disclosures directly from the "Basis for Issue Price" section of the DRHP/RHP.  
* FR5: Global Search & Taxonomy Filters  
  * Real-time search by company name, NSE/BSE ticker, sector, issue size, and filing state (DRHP Draft, RHP Filed, Listed).  
* FR6: Source Verification & Citation Drawer  
  * Every extracted metric links to its source document, table name, and PDF page number.

# **8\. Legal & Compliance Guardrails (India / SEBI)**

* Statutory Non-Advisory Notice: A non-dismissible, persistent notice must appear across the platform footer, every metrics scorecard, generated video frame, and WhatsApp query response:  
  "For educational and informational purposes only. Compiled strictly from publicly accessible SEBI, DRHP, RHP, and stock exchange filings. This application does not offer investment advice, research reports, or securities recommendations. The creator is not a SEBI-registered Research Analyst (RA) or Investment Adviser (IA)."  
* Algorithmic Redaction Guardrail: The Compliance Gatekeeper Agent validates all content against a strict blocklist before write-commit:  
  * Prohibited phrases: "Buy now", "Strong Buy", "Multi-bagger", "Listing gain guaranteed", "Target price ₹X", "Accumulate", "Avoid this IPO", "Sure-shot return", "Explosive growth stock".  
  * Any output containing these tokens triggers an immediate pipeline halt and agent regeneration.

# **9\. Rollout Roadmap & Milestones**

* Phase 1 (Weeks 1–2): Core Ingestion & Interactive Web Experience  
  * Establish Google Antigravity 2.0 workspace and automated parsing scripts.  
  * Build deterministic KPI calculation modules and initialize Supabase schema.  
  * Launch Next.js web application with the 14-KPI scorecard and interactive learning drawers.  
* Phase 2 (Week 3): Programmatic Social Video Pipeline  
  * Configure Remotion composition engine styled to mirror the KPI scorecard design.  
  * Connect Edge TTS for voiceover synthesis.  
  * Build automated pipeline converting new JSON scorecard outputs into 45-second vertical video assets.  
* Phase 3 (Week 4): Conversational Query Assistant  
  * Deploy FastAPI instance integrating pgvector filing retrieval.  
  * Connect Meta WhatsApp Cloud API endpoint.  
  * Implement strict non-advisory prompt filters and page-citation returns for conversational requests.

# **10\. Success Metrics (MVP)**

| Metric Area | Target Objective | Verification Method |
| :---- | :---- | :---- |
| Extraction Integrity | ≥ 99.0% accuracy across audited financial tables | Manual validation of 10 pilot DRHPs comparing pipeline output against source filing numbers. |
| Learning Depth | 100% coverage across all 14 core KPI learning drawers | Manual review ensuring all definitions, calculated examples, traps, and sector caveats are present. |
| Operational Spend | Total runtime costs \< ₹400 / month | Monthly billing audit of Vercel, Supabase, GitHub Actions, and LLM API service limits. |

