-- Stock & IPO KPI Breakdown Pipeline
-- PostgreSQL + pgvector Schema for Supabase
-- Posture: Educational and informational only (compiled from public SEBI/DRHP/RHP/exchange filings).

-- Enable pgvector extension for semantic retrieval over filing excerpts
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Companies & IPO Filing Registry
CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    ticker_or_status TEXT NOT NULL,       -- e.g., 'NSE:EXAMPLE' or 'DRHP Draft' / 'RHP Filed'
    sector TEXT NOT NULL,                 -- e.g., 'Manufacturing', 'BFSI', 'SaaS / Asset-Light Tech', 'Infra / Power / Auto'
    filing_type TEXT NOT NULL,            -- e.g., 'DRHP', 'RHP', 'Annual Report'
    filing_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Reference KPI Learning Guide (Populated via seed_kpi_guide.sql)
CREATE TABLE IF NOT EXISTS kpi_learning_guide (
    kpi_key TEXT PRIMARY KEY,
    category TEXT NOT NULL,               -- 'Valuation' | 'Profitability' | 'Growth' | 'Leverage & Solvency' | 'Cash Flow & Efficiency'
    display_name TEXT NOT NULL,
    formula TEXT NOT NULL,
    plain_english TEXT NOT NULL,
    good_range TEXT NOT NULL,             -- Neutral 'Healthy' benchmark description
    watch_range TEXT NOT NULL,            -- Neutral 'Watch' benchmark description
    bad_range TEXT NOT NULL,              -- Neutral 'Red Flag' benchmark description
    common_traps TEXT NOT NULL,
    sector_caveats TEXT NOT NULL
);

-- 3. Extracted Audited Raw Financial Line Items
-- Normalize aggregate currency amounts to a consistent unit (e.g., INR Crores);
-- keep share_price and diluted_eps in INR per share.
CREATE TABLE IF NOT EXISTS raw_financials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    fiscal_year TEXT NOT NULL,            -- e.g., 'FY24', 'FY25', 'FY26'
    revenue NUMERIC,
    ebitda NUMERIC,
    ebit NUMERIC,
    pat NUMERIC,
    total_debt NUMERIC,
    equity NUMERIC,
    tangible_net_worth NUMERIC,
    cash_and_equivalents NUMERIC,
    total_assets NUMERIC,
    current_liabilities NUMERIC,
    gross_interest_expense NUMERIC,
    ocf NUMERIC,                          -- Cash Flow from Operations
    capex NUMERIC,                        -- Capital Expenditures
    accounts_receivable NUMERIC,
    market_cap NUMERIC,
    share_price NUMERIC,
    diluted_eps NUMERIC,
    source_page TEXT NOT NULL,            -- Citation reference, e.g., 'DRHP p. 214'
    CONSTRAINT uq_raw_financials_company_fy UNIQUE (company_id, fiscal_year)
);

-- 4. Deterministically Computed KPIs (Calculated exclusively in backend/kpi_engine.py)
CREATE TABLE IF NOT EXISTS computed_kpis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    kpi_key TEXT NOT NULL REFERENCES kpi_learning_guide(kpi_key) ON UPDATE CASCADE ON DELETE RESTRICT,
    fiscal_year TEXT NOT NULL,            -- e.g., 'FY26' or 'FY24-FY26' for 3Y CAGRs
    value NUMERIC,                        -- NULL when denominator is zero/missing or sector override applies
    benchmark_status TEXT NOT NULL CHECK (
        benchmark_status IN ('Healthy', 'Watch', 'Red Flag', 'N/A', 'BFSI_OVERRIDE')
    ),
    explanation_json JSONB NOT NULL DEFAULT '{}'::JSONB,  -- Formula inputs, source citations, status notes, sector caveats
    CONSTRAINT uq_computed_kpis_company_kpi_fy UNIQUE (company_id, kpi_key, fiscal_year)
);

-- 5. Chunked Filing Excerpts for Semantic Retrieval (pgvector, 768-dim embeddings)
CREATE TABLE IF NOT EXISTS filing_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    section_name TEXT NOT NULL,           -- e.g., 'Financial Statements', 'Basis for Issue Price', 'Risk Factors'
    source_page TEXT NOT NULL,            -- e.g., 'DRHP p. 188'
    content TEXT NOT NULL,
    embedding vector(768)
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_companies_sector ON companies (sector);
CREATE INDEX IF NOT EXISTS idx_companies_filing_type ON companies (filing_type);
CREATE INDEX IF NOT EXISTS idx_raw_financials_company_fy ON raw_financials (company_id, fiscal_year);
CREATE INDEX IF NOT EXISTS idx_computed_kpis_company_fy ON computed_kpis (company_id, fiscal_year);
CREATE INDEX IF NOT EXISTS idx_computed_kpis_kpi_key ON computed_kpis (kpi_key);
CREATE INDEX IF NOT EXISTS idx_filing_chunks_company ON filing_chunks (company_id);

-- HNSW index for cosine similarity search on 768-dim embeddings (works cleanly on empty/small tables)
CREATE INDEX IF NOT EXISTS idx_filing_chunks_embedding_hnsw
    ON filing_chunks USING hnsw (embedding vector_cosine_ops);
