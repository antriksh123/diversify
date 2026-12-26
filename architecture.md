# Diversify — System Architecture (Website V1)

> **Scope:** Website V1 (`diversify.co.in` — Next.js App Router + Tailwind CSS + Supabase + Vercel).
> Android/Play Store app, WhatsApp bot/notifications, and Instagram AI video generator are **Future** consumers of the same published Supabase JSON schema and are intentionally out of scope for V1.

---

## 1. End-to-End Dataflow Diagram (CIH-Centered)

```text
+-----------------------------------------------------------------------+
|  Public Sources                                                       |
|  - SEBI DRHP / RHP PDFs & Stock Exchange Filings                      |
|  - Verified Financial News Publishers (Currents API / Official Feeds) |
|  - Market Data APIs (IndianAPI.in primary, Twelve Data fallback)      |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|  Central Intelligence Hub (CIH) — Internal Admin Only                 |
|  - Protected `/admin` route (Supabase Auth + Admin UID RLS)           |
|  - Batch Python Pipeline (`backend/pipeline.py` + `backend/data_sync`)|
|    1. Structured AI Extraction (Gemini API, batch only — NEVER live)  |
|    2. Deterministic Math (`backend/kpi_engine.py`, pure Python)       |
|    3. Mandatory Source Attribution (`source_page` / publisher URL)    |
|    4. Compliance Blocklist Gate (`rules/compliance.md`)               |
|    5. Human Review / Publish Gate (`draft` -> `published`)            |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|  Supabase (PostgreSQL + pgvector + Auth + Strict RLS)                 |
|  Published Cached JSON — public reads ONLY `publish_status='published'`|
|  Tables: ipos, ipo_financials, ipo_sources, ipo_news, kpi_glossary,   |
|          portfolios, watchlists, app_admins                           |
+----+-------------------+------------------------+---------------------+
     |                   |                        |                     |
     v                   v                        v                     v
+------------+   +---------------+   +---------------------+   +------------------+
| 1. Website |   | 2. Play Store |   | 3. WhatsApp Bot &   |   | 4. Instagram AI  |
| (P0 Active)|   | App (P1       |   | Channel             |   | Video Generator  |
| Next.js +  |   | Future)       |   | (Future)            |   | (Future)         |
| Vercel     |   |               |   |                     |   |                  |
+------------+   +---------------+   +---------------------+   +------------------+
```

---

## 2. Website V1 Route & Component Map

| Route | Auth Required | Purpose |
| :--- | :--- | :--- |
| `/` | No (Open) | **IPO Tab** — Master toggle (`All \| Mainboard \| SME`) + lifecycle sub-tabs (`Upcoming`, `Live`, `Allotted`). |
| `/ipo/[slug]` | No (Open) | **Single IPO X-Ray** — Preserved KPI Scorecard & KPI cards with 4 progressive-disclosure sub-tabs: `Snapshot`, `Financials`, `Objects & Risks`, `Peer Comparison`, plus Embedded KPI Learning Guide drawer & Watchlist toggle. |
| `/news` | No (Open) | **IPO News Tab** — Zero-noise feed restricted strictly to IPO-bound companies with neutral 1-line impact summary & mandatory verified source link. |
| `/portfolio` | Yes (Auth Prompt) | **IPO Portfolio Tab** — 2 sub-tabs: `My Portfolio` (smart lot/share dropdown, NO PAN/Demat) and `My Watchlist`. |
| `/admin` | Yes (Admin UID Only) | **CIH Internal Shell** — Guarded admin route displaying publish queue (`draft` vs `published`) and CIH batch pipeline controls. |

---

## 3. Updated Supabase Schema & RLS Strategy

Defined in `supabase/migrations/20261226_v1_schema.sql` (superseding the initial MVP draft in `supabase/schema.sql` while keeping backward compatibility):

| Table | Key Columns | RLS Policy Summary |
| :--- | :--- | :--- |
| `app_admins` | `user_id` (PK -> `auth.users`), `created_at` | Self-read only; checked by `is_cih_admin()` helper. |
| `ipos` | `slug` (PK), `company_name`, `ticker`, `segment` (`mainboard \| sme`), `status` (`drhp_filed \| upcoming \| open \| listed`), `publish_status` (`draft \| published`), price band, lot size, subscription (`rii`, `snii`, `bnii`, `qib`, `total`), `anchor_unlock_date`, `promoter_holding_pre/post`, `objects_json`, `risks_json`, `peers_json` | Public `SELECT` **only** where `publish_status = 'published'`. Full CRUD restricted to `is_cih_admin()`. |
| `ipo_financials` | `id`, `ipo_slug` (FK), `fiscal_year`, 3-year deterministic metrics (`revenue`, `ebitda`, `pat`, `ocf`, `capex`, `roe`, `roce`, `debt_to_equity`, `pe_ratio`, `pb_ratio`, etc.) | Public `SELECT` only when parent IPO is `published`. Write restricted to `is_cih_admin()`. |
| `ipo_sources` | `id`, `ipo_slug` (FK), `target_type` (`kpi \| risk \| object \| scorecard \| financial`), `target_key`, `citation_label`, `source_url`, `source_page` | Public `SELECT` only when parent IPO is `published`. Write restricted to `is_cih_admin()`. |
| `ipo_news` | `id`, `ipo_slug` (FK nullable), `company_tag`, `headline`, `impact_summary`, `publisher_name`, `source_url`, `published_at`, `publish_status` | Public `SELECT` only where `publish_status = 'published'`. Write restricted to `is_cih_admin()`. |
| `kpi_glossary` | `kpi_key` (PK), `display_name`, `category`, `formula`, `plain_english`, `healthy_range`, `watch_range`, `red_flag_range`, `common_traps`, `sector_caveats` | Public `SELECT` for all users. Write restricted to `is_cih_admin()`. |
| `portfolios` | `id`, `user_id` (FK -> `auth.users`), `ipo_slug`, `lots_allotted`, `shares_allotted`, `issue_price`, `listing_price`, `current_price`, `allotment_date`, timestamps | Strict user isolation: `auth.uid() = user_id` for `SELECT`, `INSERT`, `UPDATE`, `DELETE`. |
| `watchlists` | `id`, `user_id` (FK -> `auth.users`), `ipo_slug`, `created_at` | Strict user isolation: `auth.uid() = user_id` for `SELECT`, `INSERT`, `DELETE`. |

---

## 4. Authentication Strategy (Low-Cost Beta)

- **Open browsing first:** `IPO` (`/`, `/ipo/[slug]`) and `IPO News` (`/news`) require **zero login**.
- **Prompt login only when needed:** Accessing **My Portfolio** (`/portfolio`) or clicking **Save to Watchlist**.
- **Providers (Supabase Auth):**
  - **Phone OTP** (primary user flow — India `+91` format).
  - **Google Sign-In** & **Email Magic Link** (low-cost beta fallbacks so early testing avoids SMS/DLT credits).
- **Zero sensitive PII:** Diversify **never** collects PAN, Aadhaar, bank details, or Demat credentials.
- **Local fallback mode:** When `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` are not configured in `.env.local` or Vercel, the UI gracefully operates in local demo mode (clearly labeled) using `localStorage` for portfolio/watchlist testing.

---

## 5. Security & Cost Guardrails (Target < ₹400/month)

1. **Zero runtime LLM calls on public pages:** Gemini API is invoked **exclusively** inside offline/batch Python pipelines (`backend/pipeline.py`, `backend/data_sync/fetch_news.py`), never in React components or public API routes.
2. **Server-side secrets only:** `GEMINI_API_KEY`, `CURRENTS_API_KEY`, `INDIAN_API_KEY`, `TWELVE_DATA_API_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are never prefixed with `NEXT_PUBLIC_` and never bundled into client JavaScript.
3. **Static / ISR caching on Vercel:** Public IPO lists and scorecards use static pre-rendering (`generateStaticParams` capped) + on-demand `dynamicParams` / future ISR revalidation from Supabase.
4. **Admin isolation:** `/admin` route and all publish mutations require an authenticated session matching an `app_admins` UID enforced by PostgreSQL RLS.
5. **Single Footer Disclaimer & Compliance:** One clean non-advisory disclaimer renders exclusively in the global website footer (`web/src/components/DisclaimerBanner.tsx`), and prohibited advisory vocabulary is blocked in CIH scripts and absent from UI copy.
6. **Standardized UI System:** Design tokens live in `web/src/app/globals.css` and `web/tailwind.config.js` (`#F8FAFC` canvas, `#FFFFFF` surface, `#1E3A8A` accent, `#047857` / `#B91C1C` directional deltas), using `lucide-react` + `clsx` + `tailwind-merge` (see `codeguide.md` for full token table).
