export type BenchmarkStatus = "Healthy" | "Watch" | "Red Flag" | null;

export type IpoLifecycleStatus = "Upcoming" | "Open" | "Listed";

export type IpoSegment = "mainboard" | "sme";

export type IpoLifecycleTab = "upcoming" | "live" | "allotted";

export type KpiCategory =
  | "Valuation"
  | "Profitability"
  | "Growth"
  | "Leverage & Solvency"
  | "Cash Flow & Efficiency";

export interface IpoSubscriptionMultiples {
  qib: number | null;
  nii: number | null;
  snii?: number | null;
  bnii?: number | null;
  retail: number | null;
  total: number | null;
}

export interface IpoListItem {
  slug: string;
  company_name: string;
  ticker?: string | null;
  sector: string;
  segment?: IpoSegment;
  filing_type: string;
  status: IpoLifecycleStatus;
  issue_price_label: string;
  issue_price: number | null;
  listing_price?: number | null;
  current_price?: number | null;
  price_source?: string | null;
  price_updated_at?: string | null;
  lot_size: number | null;
  issue_size_cr: number;
  fresh_issue_cr?: number | null;
  ofs_cr?: number | null;
  open_date: string | null;
  close_date: string | null;
  allotment_date?: string | null;
  listing_date: string | null;
  anchor_unlock_30d?: string | null;
  anchor_unlock_90d?: string | null;
  filing_url?: string | null;
  subscription: IpoSubscriptionMultiples;
  note: string;
}

export interface MarketNewsItem {
  id: string;
  ipo_slug?: string | null;
  headline?: string;
  title?: string;
  category?: string;
  company_tag?: string;
  summary?: string[];
  simplified_bullets?: string[];
  impacted_entities?: string[];
  impacted_stocks?: string[];
  source_name: string;
  source_url: string;
  published_at: string;
}

export interface PortfolioHolding {
  id: string;
  company_name: string;
  slug: string | null;
  allotment_date: string;
  issue_price: number;
  quantity: number;
  lots: number;
  listing_price: number;
  current_price: number;
}

export interface CitedDisclosure {
  title: string;
  detail: string;
  source_page: string;
  source_url?: string | null;
}

export interface PeerComparisonRow {
  company_name: string;
  ticker?: string | null;
  is_issuer?: boolean;
  pe_ratio: number | null;
  pb_ratio: number | null;
  roe_pct: number | null;
  ebitda_margin_pct: number | null;
  revenue_cr: number | null;
  source_page: string;
}

export interface RawFinancialYear {
  fiscal_year: string;
  revenue: number | null;
  ebitda: number | null;
  ebit: number | null;
  pat: number | null;
  total_debt: number | null;
  equity: number | null;
  tangible_net_worth: number | null;
  cash_and_equivalents: number | null;
  total_assets: number | null;
  current_liabilities: number | null;
  gross_interest_expense: number | null;
  ocf: number | null;
  capex: number | null;
  accounts_receivable: number | null;
  market_cap: number | null;
  share_price: number | null;
  diluted_eps: number | null;
  source_page: string;
}

export interface ComputedKPI {
  kpi_key: string;
  fiscal_year: string;
  value: number | null;
  benchmark_status: BenchmarkStatus;
  formula_with_values: string;
  sector_note: string | null;
  status_note: string | null;
  source_page: string | null;
}

export interface KpiLearningGuideEntry {
  kpi_key: string;
  category: KpiCategory;
  display_name: string;
  unit_suffix: string;
  formula: string;
  plain_english: string;
  good_range: string;
  watch_range: string;
  bad_range: string;
  common_traps: string;
  sector_caveats: string;
}

export interface CompanyScorecardPayload {
  company_name: string;
  ticker_or_status: string;
  sector: string;
  segment?: IpoSegment;
  filing_type: string;
  filing_url: string | null;
  executive_summary: string;
  issue_size_cr?: number | null;
  fresh_issue_cr?: number | null;
  ofs_cr?: number | null;
  price_band_label?: string | null;
  lot_size?: number | null;
  industry_pe?: number | null;
  promoter_holding_pre?: number | null;
  promoter_holding_post?: number | null;
  promoter_citation?: string | null;
  raw_financials: RawFinancialYear[];
  computed_kpis: ComputedKPI[];
  top_risk_factors: CitedDisclosure[];
  objects_of_the_issue: CitedDisclosure[];
  peers?: PeerComparisonRow[];
  compliance_verified: boolean;
  compliance_notes: string[];
  disclaimer: string;
}

export const MANDATORY_DISCLAIMER =
  "Disclaimer: Diversify is not a SEBI-registered investment advisor or research analyst. Information displayed on this platform is compiled from public filings and verified sources and does not constitute investment advice or a recommendation to buy, sell, or apply for any security. Please consult a qualified financial advisor before making investment decisions.";
