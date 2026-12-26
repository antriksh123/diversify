-- Diversify Website V1 — Supabase Schema & Row Level Security (RLS)
-- Migration: 20261226_v1_schema.sql
-- Scope: Shared published-data backend for Website (P0), Play Store App (P1),
--        WhatsApp Bot (Future), and Instagram AI Video Generator (Future).

CREATE EXTENSION IF NOT EXISTS vector;

-- =====================================================================
-- 0. Admin Allowlist & CIH Helper Function
-- =====================================================================
CREATE TABLE IF NOT EXISTS app_admins (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE app_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view own admin record" ON app_admins;
CREATE POLICY "Admins can view own admin record"
    ON app_admins FOR SELECT
    USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.is_cih_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.app_admins WHERE user_id = auth.uid()
    );
$$;

-- =====================================================================
-- 1. ipos (Core metadata, segment, lifecycle status & publish gate)
-- =====================================================================
CREATE TABLE IF NOT EXISTS ipos (
    slug TEXT PRIMARY KEY,
    company_name TEXT NOT NULL,
    ticker TEXT,
    sector TEXT NOT NULL,
    segment TEXT NOT NULL CHECK (segment IN ('mainboard', 'sme')),
    status TEXT NOT NULL CHECK (status IN ('drhp_filed', 'upcoming', 'open', 'listed')),
    publish_status TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft', 'published')),
    filing_type TEXT NOT NULL DEFAULT 'RHP',
    filing_url TEXT,
    summary TEXT,
    price_band_min NUMERIC,
    price_band_max NUMERIC,
    issue_price NUMERIC,
    lot_size INTEGER,
    issue_size_cr NUMERIC,
    fresh_issue_cr NUMERIC,
    ofs_cr NUMERIC,
    open_date DATE,
    close_date DATE,
    allotment_date DATE,
    listing_date DATE,
    listing_price NUMERIC,
    current_price NUMERIC,
    anchor_unlock_30d DATE,
    anchor_unlock_90d DATE,
    promoter_holding_pre NUMERIC,
    promoter_holding_post NUMERIC,
    subscription_rii NUMERIC,
    subscription_snii NUMERIC,
    subscription_bnii NUMERIC,
    subscription_qib NUMERIC,
    subscription_total NUMERIC,
    objects_json JSONB NOT NULL DEFAULT '[]'::JSONB,
    risks_json JSONB NOT NULL DEFAULT '[]'::JSONB,
    peers_json JSONB NOT NULL DEFAULT '[]'::JSONB,
    published_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ipos_segment_status ON ipos (segment, status);
CREATE INDEX IF NOT EXISTS idx_ipos_publish_status ON ipos (publish_status);
CREATE INDEX IF NOT EXISTS idx_ipos_close_date ON ipos (close_date DESC);

ALTER TABLE ipos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads published ipos" ON ipos;
CREATE POLICY "Public reads published ipos"
    ON ipos FOR SELECT
    USING (publish_status = 'published' OR public.is_cih_admin());

DROP POLICY IF EXISTS "Admin manages ipos" ON ipos;
CREATE POLICY "Admin manages ipos"
    ON ipos FOR ALL
    USING (public.is_cih_admin())
    WITH CHECK (public.is_cih_admin());

-- =====================================================================
-- 2. ipo_financials (3-year deterministic metrics & raw audited inputs)
-- =====================================================================
CREATE TABLE IF NOT EXISTS ipo_financials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ipo_slug TEXT NOT NULL REFERENCES ipos(slug) ON DELETE CASCADE,
    fiscal_year TEXT NOT NULL,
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
    ocf NUMERIC,
    capex NUMERIC,
    accounts_receivable NUMERIC,
    diluted_eps NUMERIC,
    metrics_json JSONB NOT NULL DEFAULT '{}'::JSONB, -- Deterministic ratios from backend/kpi_engine.py
    source_page TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_ipo_financials_slug_fy UNIQUE (ipo_slug, fiscal_year)
);

CREATE INDEX IF NOT EXISTS idx_ipo_financials_slug ON ipo_financials (ipo_slug);

ALTER TABLE ipo_financials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads financials for published ipos" ON ipo_financials;
CREATE POLICY "Public reads financials for published ipos"
    ON ipo_financials FOR SELECT
    USING (
        public.is_cih_admin()
        OR EXISTS (
            SELECT 1 FROM ipos
            WHERE ipos.slug = ipo_financials.ipo_slug
              AND ipos.publish_status = 'published'
        )
    );

DROP POLICY IF EXISTS "Admin manages ipo_financials" ON ipo_financials;
CREATE POLICY "Admin manages ipo_financials"
    ON ipo_financials FOR ALL
    USING (public.is_cih_admin())
    WITH CHECK (public.is_cih_admin());

-- =====================================================================
-- 3. ipo_sources (Mandatory attribution per KPI, risk, or scorecard item)
-- =====================================================================
CREATE TABLE IF NOT EXISTS ipo_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ipo_slug TEXT NOT NULL REFERENCES ipos(slug) ON DELETE CASCADE,
    target_type TEXT NOT NULL CHECK (target_type IN ('kpi', 'financial', 'risk', 'object', 'peer', 'scorecard')),
    target_key TEXT NOT NULL,
    citation_label TEXT NOT NULL,  -- e.g., 'RHP p. 204, Summary Financial Statements'
    source_page TEXT,
    source_url TEXT,
    verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_ipo_sources_target UNIQUE (ipo_slug, target_type, target_key)
);

CREATE INDEX IF NOT EXISTS idx_ipo_sources_slug ON ipo_sources (ipo_slug);

ALTER TABLE ipo_sources ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads sources for published ipos" ON ipo_sources;
CREATE POLICY "Public reads sources for published ipos"
    ON ipo_sources FOR SELECT
    USING (
        public.is_cih_admin()
        OR EXISTS (
            SELECT 1 FROM ipos
            WHERE ipos.slug = ipo_sources.ipo_slug
              AND ipos.publish_status = 'published'
        )
    );

DROP POLICY IF EXISTS "Admin manages ipo_sources" ON ipo_sources;
CREATE POLICY "Admin manages ipo_sources"
    ON ipo_sources FOR ALL
    USING (public.is_cih_admin())
    WITH CHECK (public.is_cih_admin());

-- =====================================================================
-- 4. ipo_news (Strictly IPO-bound company news + verified publisher link)
-- =====================================================================
CREATE TABLE IF NOT EXISTS ipo_news (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ipo_slug TEXT REFERENCES ipos(slug) ON DELETE SET NULL,
    company_tag TEXT NOT NULL,
    headline TEXT NOT NULL,
    impact_summary TEXT NOT NULL,  -- Neutral 1-line factual impact summary
    publisher_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    published_at TIMESTAMPTZ NOT NULL,
    publish_status TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft', 'published')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ipo_news_published ON ipo_news (publish_status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_ipo_news_slug ON ipo_news (ipo_slug);

ALTER TABLE ipo_news ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads published ipo_news" ON ipo_news;
CREATE POLICY "Public reads published ipo_news"
    ON ipo_news FOR SELECT
    USING (publish_status = 'published' OR public.is_cih_admin());

DROP POLICY IF EXISTS "Admin manages ipo_news" ON ipo_news;
CREATE POLICY "Admin manages ipo_news"
    ON ipo_news FOR ALL
    USING (public.is_cih_admin())
    WITH CHECK (public.is_cih_admin());

-- =====================================================================
-- 5. kpi_glossary (Plain-English definitions & formulas for tooltips)
-- =====================================================================
CREATE TABLE IF NOT EXISTS kpi_glossary (
    kpi_key TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    display_name TEXT NOT NULL,
    formula TEXT NOT NULL,
    plain_english TEXT NOT NULL,
    healthy_range TEXT NOT NULL,
    watch_range TEXT NOT NULL,
    red_flag_range TEXT NOT NULL,
    common_traps TEXT NOT NULL,
    sector_caveats TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE kpi_glossary ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads kpi_glossary" ON kpi_glossary;
CREATE POLICY "Public reads kpi_glossary"
    ON kpi_glossary FOR SELECT
    USING (TRUE);

DROP POLICY IF EXISTS "Admin manages kpi_glossary" ON kpi_glossary;
CREATE POLICY "Admin manages kpi_glossary"
    ON kpi_glossary FOR ALL
    USING (public.is_cih_admin())
    WITH CHECK (public.is_cih_admin());

-- =====================================================================
-- 6. portfolios (Strictly user-scoped; NO PAN / NO Demat stored)
-- =====================================================================
CREATE TABLE IF NOT EXISTS portfolios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    ipo_slug TEXT NOT NULL,
    company_name TEXT NOT NULL,
    lots_allotted INTEGER NOT NULL CHECK (lots_allotted > 0),
    shares_allotted INTEGER NOT NULL CHECK (shares_allotted > 0),
    issue_price NUMERIC NOT NULL CHECK (issue_price > 0),
    listing_price NUMERIC,
    current_price NUMERIC,
    allotment_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_portfolios_user_id ON portfolios (user_id);

ALTER TABLE portfolios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users select own portfolios" ON portfolios;
CREATE POLICY "Users select own portfolios"
    ON portfolios FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own portfolios" ON portfolios;
CREATE POLICY "Users insert own portfolios"
    ON portfolios FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own portfolios" ON portfolios;
CREATE POLICY "Users update own portfolios"
    ON portfolios FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own portfolios" ON portfolios;
CREATE POLICY "Users delete own portfolios"
    ON portfolios FOR DELETE
    USING (auth.uid() = user_id);

-- =====================================================================
-- 7. watchlists (Strictly user-scoped followed Upcoming/Live IPOs)
-- =====================================================================
CREATE TABLE IF NOT EXISTS watchlists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    ipo_slug TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_watchlists_user_slug UNIQUE (user_id, ipo_slug)
);

CREATE INDEX IF NOT EXISTS idx_watchlists_user_id ON watchlists (user_id);

ALTER TABLE watchlists ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users select own watchlists" ON watchlists;
CREATE POLICY "Users select own watchlists"
    ON watchlists FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own watchlists" ON watchlists;
CREATE POLICY "Users insert own watchlists"
    ON watchlists FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users delete own watchlists" ON watchlists;
CREATE POLICY "Users delete own watchlists"
    ON watchlists FOR DELETE
    USING (auth.uid() = user_id);
