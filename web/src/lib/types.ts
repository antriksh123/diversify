export type BenchmarkStatus = "Healthy" | "Watch" | "Red Flag" | null;

export type IpoLifecycleStatus = "Upcoming" | "Open" | "Listed";

export type KpiCategory =
  | "Valuation"
  | "Profitability"
  | "Growth"
  | "Leverage & Solvency"
  | "Cash Flow & Efficiency";

export interface IpoSubscriptionMultiples {
  qib: number | null;
  nii: number | null;
  retail: number | null;
  total: number | null;
}

export interface IpoListItem {
  slug: string;
  company_name: string;
  ticker?: string | null;
  sector: string;
  filing_type: string;
  status: IpoLifecycleStatus;
  issue_price_label: string;
  issue_price: number | null;
  current_price?: number | null;
  price_source?: string | null;
  price_updated_at?: string | null;
  lot_size: number | null;
  issue_size_cr: number;
  open_date: string | null;
  close_date: string | null;
  listing_date: string | null;
  filing_url?: string | null;
  subscription: IpoSubscriptionMultiples;
  note: string;
}

export interface MarketNewsItem {
  id: string;
  headline?: string;
  title?: string;
  category?: string;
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
  filing_type: string;
  filing_url: string | null;
  executive_summary: string;
  raw_financials: RawFinancialYear[];
  computed_kpis: ComputedKPI[];
  top_risk_factors: CitedDisclosure[];
  objects_of_the_issue: CitedDisclosure[];
  compliance_verified: boolean;
  compliance_notes: string[];
  disclaimer: string;
}

export const MANDATORY_DISCLAIMER =
  "For educational and informational purposes only. Compiled strictly from publicly accessible SEBI, DRHP, RHP, and stock exchange filings. This platform does not offer investment advice, research reports, or securities recommendations. The creator is not a SEBI-registered Research Analyst (RA) or Investment Adviser (IA).";
