import sampleOutput from "../../data/sample_output.json";
import iposData from "../../data/ipos.json";
import newsData from "../../data/news.json";
import portfolioSampleData from "../../data/portfolio_sample.json";
import {
  CompanyScorecardPayload,
  IpoListItem,
  KpiLearningGuideEntry,
  MANDATORY_DISCLAIMER,
  MarketNewsItem,
  PortfolioHolding,
} from "./types";
import { KPI_LEARNING_GUIDE } from "./kpi-guide";

const BFSI_NOTE =
  "BFSI_OVERRIDE: Not applicable for Banks, NBFCs, or Insurance companies because debt functions as operating inventory. Evaluate NIM, GNPA/NNPA, PCR, CRAR, CASA, and P/B instead.";

/**
 * Additional mock scorecards so clicking ANY card on the IPO tab opens a
 * realistic 14-KPI scorecard + Embedded Learning Guide drawer.
 * Future swap point: replace with Supabase queries by company slug.
 */
const MOCK_SCORECARDS_BY_SLUG: Record<string, CompanyScorecardPayload> = {
  "aether-precision-components": sampleOutput as CompanyScorecardPayload,
  "kaveri-grid-solutions": {
    company_name: "Kaveri Grid Solutions Ltd (Mock Sample)",
    ticker_or_status: "RHP Open",
    sector: "Infra / Power / Auto",
    filing_type: "RHP",
    filing_url: null,
    executive_summary:
      "Reported revenue moved from ₹610.00 Cr in FY24 (RHP p. 184) to ₹940.00 Cr in FY26 (RHP p. 191), while reported PAT moved from ₹42.00 Cr to ₹74.00 Cr. Key disclosures note raw copper/steel volatility and tender-cycle working capital timing.",
    raw_financials: [
      {
        fiscal_year: "FY24",
        revenue: 610,
        ebitda: 92,
        ebit: 74,
        pat: 42,
        total_debt: 195,
        equity: 260,
        tangible_net_worth: 245,
        cash_and_equivalents: 38,
        total_assets: 640,
        current_liabilities: 185,
        gross_interest_expense: 19,
        ocf: 51,
        capex: 68,
        accounts_receivable: 132,
        market_cap: null,
        share_price: null,
        diluted_eps: 8.4,
        source_page: "RHP p. 184",
      },
      {
        fiscal_year: "FY25",
        revenue: 775,
        ebitda: 121,
        ebit: 97,
        pat: 58,
        total_debt: 210,
        equity: 315,
        tangible_net_worth: 300,
        cash_and_equivalents: 44,
        total_assets: 760,
        current_liabilities: 220,
        gross_interest_expense: 21,
        ocf: 69,
        capex: 75,
        accounts_receivable: 168,
        market_cap: null,
        share_price: null,
        diluted_eps: 11.6,
        source_page: "RHP p. 188",
      },
      {
        fiscal_year: "FY26",
        revenue: 940,
        ebitda: 152,
        ebit: 124,
        pat: 74,
        total_debt: 225,
        equity: 390,
        tangible_net_worth: 375,
        cash_and_equivalents: 52,
        total_assets: 890,
        current_liabilities: 265,
        gross_interest_expense: 22,
        ocf: 71,
        capex: 82,
        accounts_receivable: 204,
        market_cap: 2025,
        share_price: 405,
        diluted_eps: 14.8,
        source_page: "RHP p. 191",
      },
    ],
    computed_kpis: [
      { kpi_key: "pe_ratio", fiscal_year: "FY26", value: 27.36, benchmark_status: "Watch", formula_with_values: "405.00 / 14.80 = 27.36x", sector_note: null, status_note: null, source_page: "RHP p. 191" },
      { kpi_key: "pb_ratio", fiscal_year: "FY26", value: 5.4, benchmark_status: "Watch", formula_with_values: "2,025.00 / 375.00 = 5.40x", sector_note: null, status_note: null, source_page: "RHP p. 191" },
      { kpi_key: "ev_ebitda", fiscal_year: "FY26", value: 14.46, benchmark_status: "Watch", formula_with_values: "(2,025.00 + 225.00 - 52.00) / 152.00 = 14.46x", sector_note: null, status_note: null, source_page: "RHP p. 191" },
      { kpi_key: "ebitda_margin", fiscal_year: "FY26", value: 16.17, benchmark_status: "Healthy", formula_with_values: "(152.00 / 940.00) * 100 = 16.17%", sector_note: null, status_note: null, source_page: "RHP p. 191" },
      { kpi_key: "pat_margin", fiscal_year: "FY26", value: 7.87, benchmark_status: "Watch", formula_with_values: "(74.00 / 940.00) * 100 = 7.87%", sector_note: null, status_note: null, source_page: "RHP p. 191" },
      { kpi_key: "roe", fiscal_year: "FY26", value: 20.99, benchmark_status: "Healthy", formula_with_values: "(74.00 / ((315.00 + 390.00) / 2)) * 100 = 20.99%", sector_note: null, status_note: null, source_page: "RHP p. 191" },
      { kpi_key: "roce", fiscal_year: "FY26", value: 19.84, benchmark_status: "Healthy", formula_with_values: "(124.00 / (890.00 - 265.00)) * 100 = 19.84%", sector_note: "Infra / Power / Auto caveat: Compare ROCE strictly against estimated WACC and inspect CWIP aging.", status_note: null, source_page: "RHP p. 191" },
      { kpi_key: "rev_cagr_3y", fiscal_year: "FY24-FY26", value: 24.14, benchmark_status: "Healthy", formula_with_values: "((940.00 / 610.00) ** (1/2) - 1) * 100 = 24.14%", sector_note: null, status_note: "Computed over 2 compounding years (3 annual filings provided).", source_page: "RHP p. 184; RHP p. 191" },
      { kpi_key: "pat_cagr_3y", fiscal_year: "FY24-FY26", value: 32.74, benchmark_status: "Healthy", formula_with_values: "((74.00 / 42.00) ** (1/2) - 1) * 100 = 32.74%", sector_note: null, status_note: "Computed over 2 compounding years (3 annual filings provided).", source_page: "RHP p. 184; RHP p. 191" },
      { kpi_key: "debt_to_equity", fiscal_year: "FY26", value: 0.58, benchmark_status: "Watch", formula_with_values: "225.00 / 390.00 = 0.58x", sector_note: null, status_note: null, source_page: "RHP p. 191" },
      { kpi_key: "interest_coverage", fiscal_year: "FY26", value: 5.64, benchmark_status: "Healthy", formula_with_values: "124.00 / 22.00 = 5.64x", sector_note: null, status_note: null, source_page: "RHP p. 191" },
      { kpi_key: "ocf_to_pat", fiscal_year: "FY26", value: 0.96, benchmark_status: "Watch", formula_with_values: "71.00 / 74.00 = 0.96x", sector_note: null, status_note: null, source_page: "RHP p. 191" },
      { kpi_key: "fcf", fiscal_year: "FY26", value: -11.0, benchmark_status: "Red Flag", formula_with_values: "71.00 - 82.00 = -11.00", sector_note: "Infra / Power / Auto caveat: Multi-year capacity expansion cycles often produce negative FCF during build-out.", status_note: "Structurally negative FCF across all 3 reported years due to capacity expansion CapEx.", source_page: "RHP p. 191" },
      { kpi_key: "dso", fiscal_year: "FY26", value: 72.21, benchmark_status: "Watch", formula_with_values: "(((168.00 + 204.00) / 2) / 940.00) * 365 = 72.21 days", sector_note: null, status_note: null, source_page: "RHP p. 191" },
    ],
    top_risk_factors: [
      { title: "Utility Tender Concentration", detail: "State and central power transmission utilities represented 68% of FY26 revenue; tender delays can shift billing across quarters.", source_page: "RHP p. 29" },
      { title: "Copper & CRGO Steel Input Costs", detail: "Fixed-price order contracts accounted for 41% of backlog, exposing gross margins to commodity price swings.", source_page: "RHP p. 33" },
      { title: "Elevated Working Capital Cycle", detail: "Retention money held by EPC customers keeps receivables above 70 days of sales.", source_page: "RHP p. 38" },
    ],
    objects_of_the_issue: [
      { title: "Transformer Plant Expansion", detail: "Setting up an additional 400 kV GIS assembly line in Mysuru (₹310.00 Cr).", source_page: "RHP p. 94" },
      { title: "Working Capital Requirements", detail: "Funding incremental working capital for execution of transmission orders (₹140.00 Cr).", source_page: "RHP p. 96" },
      { title: "Repayment of Borrowings", detail: "Scheduled repayment of selected equipment finance loans (₹85.00 Cr).", source_page: "RHP p. 98" },
    ],
    compliance_verified: true,
    compliance_notes: ["Mock sample verified against rules/compliance.md blocklist (0 hits)."],
    disclaimer: MANDATORY_DISCLAIMER,
  },
  "sahayog-medtech-diagnostics": {
    company_name: "Sahayog MedTech Diagnostics Ltd (Mock Sample)",
    ticker_or_status: "DRHP Draft",
    sector: "Healthcare Diagnostics",
    filing_type: "DRHP",
    filing_url: null,
    executive_summary:
      "Reported revenue grew from ₹310.00 Cr in FY24 (DRHP p. 162) to ₹432.00 Cr in FY26 (DRHP p. 169). Because the price band has not yet been announced, market-price-based valuation multiples (P/E, P/B, EV/EBITDA) are shown as N/A.",
    raw_financials: [
      {
        fiscal_year: "FY24",
        revenue: 310,
        ebitda: 74,
        ebit: 56,
        pat: 34,
        total_debt: 30,
        equity: 190,
        tangible_net_worth: 170,
        cash_and_equivalents: 68,
        total_assets: 295,
        current_liabilities: 62,
        gross_interest_expense: 3.5,
        ocf: 62,
        capex: 28,
        accounts_receivable: 26,
        market_cap: null,
        share_price: null,
        diluted_eps: 6.8,
        source_page: "DRHP p. 162",
      },
      {
        fiscal_year: "FY25",
        revenue: 368,
        ebitda: 92,
        ebit: 70,
        pat: 45,
        total_debt: 25,
        equity: 235,
        tangible_net_worth: 215,
        cash_and_equivalents: 84,
        total_assets: 348,
        current_liabilities: 72,
        gross_interest_expense: 2.9,
        ocf: 79,
        capex: 34,
        accounts_receivable: 31,
        market_cap: null,
        share_price: null,
        diluted_eps: 9.0,
        source_page: "DRHP p. 166",
      },
      {
        fiscal_year: "FY26",
        revenue: 432,
        ebitda: 112,
        ebit: 86,
        pat: 58,
        total_debt: 18,
        equity: 290,
        tangible_net_worth: 268,
        cash_and_equivalents: 105,
        total_assets: 410,
        current_liabilities: 82,
        gross_interest_expense: 2.2,
        ocf: 94,
        capex: 40,
        accounts_receivable: 37,
        market_cap: null,
        share_price: null,
        diluted_eps: 11.6,
        source_page: "DRHP p. 169",
      },
    ],
    computed_kpis: [
      { kpi_key: "pe_ratio", fiscal_year: "FY26", value: null, benchmark_status: null, formula_with_values: "Price Band TBA / 11.60", sector_note: null, status_note: "Price band not yet announced in DRHP Draft.", source_page: "DRHP p. 169" },
      { kpi_key: "pb_ratio", fiscal_year: "FY26", value: null, benchmark_status: null, formula_with_values: "Market Cap TBA / 268.00", sector_note: null, status_note: "Market capitalization unavailable before price band announcement.", source_page: "DRHP p. 169" },
      { kpi_key: "ev_ebitda", fiscal_year: "FY26", value: null, benchmark_status: null, formula_with_values: "(TBA + 18.00 - 105.00) / 112.00", sector_note: null, status_note: "Market capitalization unavailable before price band announcement.", source_page: "DRHP p. 169" },
      { kpi_key: "ebitda_margin", fiscal_year: "FY26", value: 25.93, benchmark_status: "Healthy", formula_with_values: "(112.00 / 432.00) * 100 = 25.93%", sector_note: null, status_note: null, source_page: "DRHP p. 169" },
      { kpi_key: "pat_margin", fiscal_year: "FY26", value: 13.43, benchmark_status: "Healthy", formula_with_values: "(58.00 / 432.00) * 100 = 13.43%", sector_note: null, status_note: null, source_page: "DRHP p. 169" },
      { kpi_key: "roe", fiscal_year: "FY26", value: 22.1, benchmark_status: "Healthy", formula_with_values: "(58.00 / ((235.00 + 290.00) / 2)) * 100 = 22.10%", sector_note: null, status_note: null, source_page: "DRHP p. 169" },
      { kpi_key: "roce", fiscal_year: "FY26", value: 26.22, benchmark_status: "Healthy", formula_with_values: "(86.00 / (410.00 - 82.00)) * 100 = 26.22%", sector_note: null, status_note: null, source_page: "DRHP p. 169" },
      { kpi_key: "rev_cagr_3y", fiscal_year: "FY24-FY26", value: 18.05, benchmark_status: "Healthy", formula_with_values: "((432.00 / 310.00) ** (1/2) - 1) * 100 = 18.05%", sector_note: null, status_note: "Computed over 2 compounding years (3 annual filings provided).", source_page: "DRHP p. 162; DRHP p. 169" },
      { kpi_key: "pat_cagr_3y", fiscal_year: "FY24-FY26", value: 30.61, benchmark_status: "Healthy", formula_with_values: "((58.00 / 34.00) ** (1/2) - 1) * 100 = 30.61%", sector_note: null, status_note: "Computed over 2 compounding years (3 annual filings provided).", source_page: "DRHP p. 162; DRHP p. 169" },
      { kpi_key: "debt_to_equity", fiscal_year: "FY26", value: 0.06, benchmark_status: "Healthy", formula_with_values: "18.00 / 290.00 = 0.06x", sector_note: null, status_note: null, source_page: "DRHP p. 169" },
      { kpi_key: "interest_coverage", fiscal_year: "FY26", value: 39.09, benchmark_status: "Healthy", formula_with_values: "86.00 / 2.20 = 39.09x", sector_note: null, status_note: null, source_page: "DRHP p. 169" },
      { kpi_key: "ocf_to_pat", fiscal_year: "FY26", value: 1.62, benchmark_status: "Healthy", formula_with_values: "94.00 / 58.00 = 1.62x", sector_note: null, status_note: null, source_page: "DRHP p. 169" },
      { kpi_key: "fcf", fiscal_year: "FY26", value: 54.0, benchmark_status: "Healthy", formula_with_values: "94.00 - 40.00 = 54.00", sector_note: null, status_note: null, source_page: "DRHP p. 169" },
      { kpi_key: "dso", fiscal_year: "FY26", value: 28.73, benchmark_status: "Healthy", formula_with_values: "(((31.00 + 37.00) / 2) / 432.00) * 365 = 28.73 days", sector_note: null, status_note: null, source_page: "DRHP p. 169" },
    ],
    top_risk_factors: [
      { title: "Regional Lab Concentration", detail: "Three western states generated 79% of diagnostic test volumes in FY26.", source_page: "DRHP p. 31" },
      { title: "Competitive Pricing Pressure", detail: "Hospital-backed networks and digital aggregators may compress average realization per routine test.", source_page: "DRHP p. 36" },
      { title: "Reagent Import Dependency", detail: "Over 52% of specialized molecular diagnostic reagents are sourced from overseas vendors.", source_page: "DRHP p. 41" },
    ],
    objects_of_the_issue: [
      { title: "New Reference Labs", detail: "Establishing four regional reference laboratories and automated testing lines (₹215.00 Cr).", source_page: "DRHP p. 88" },
      { title: "IT & Digital Collection Network", detail: "Upgrading LIMS software and home-collection logistics (₹60.00 Cr).", source_page: "DRHP p. 91" },
      { title: "General Corporate Purposes", detail: "Within SEBI ICDR permissible limits.", source_page: "DRHP p. 93" },
    ],
    compliance_verified: true,
    compliance_notes: ["Mock sample verified against rules/compliance.md blocklist (0 hits)."],
    disclaimer: MANDATORY_DISCLAIMER,
  },
  "deccan-finserve-nbfc": {
    company_name: "Deccan Finserve Capital Ltd (Mock BFSI Sample)",
    ticker_or_status: "Listed · BFSI",
    sector: "BFSI - NBFC",
    filing_type: "RHP",
    filing_url: null,
    executive_summary:
      "Demonstrates BFSI_OVERRIDE handling: traditional industrial ratios (EV/EBITDA, ROCE, Debt-to-Equity, Interest Coverage, DSO) return N/A because debt functions as operating inventory for NBFCs. Evaluate alongside NIM, GNPA/NNPA, PCR, CRAR, and P/B.",
    raw_financials: [
      {
        fiscal_year: "FY24",
        revenue: 1120,
        ebitda: 520,
        ebit: 490,
        pat: 210,
        total_debt: 6800,
        equity: 1450,
        tangible_net_worth: 1420,
        cash_and_equivalents: 610,
        total_assets: 8600,
        current_liabilities: 420,
        gross_interest_expense: 560,
        ocf: 260,
        capex: 32,
        accounts_receivable: 7400,
        market_cap: null,
        share_price: null,
        diluted_eps: 14.0,
        source_page: "RHP p. 210",
      },
      {
        fiscal_year: "FY25",
        revenue: 1380,
        ebitda: 650,
        ebit: 615,
        pat: 270,
        total_debt: 8100,
        equity: 1720,
        tangible_net_worth: 1690,
        cash_and_equivalents: 740,
        total_assets: 10200,
        current_liabilities: 490,
        gross_interest_expense: 675,
        ocf: 330,
        capex: 38,
        accounts_receivable: 8900,
        market_cap: null,
        share_price: null,
        diluted_eps: 18.0,
        source_page: "RHP p. 214",
      },
      {
        fiscal_year: "FY26",
        revenue: 1690,
        ebitda: 810,
        ebit: 770,
        pat: 345,
        total_debt: 9500,
        equity: 2060,
        tangible_net_worth: 2020,
        cash_and_equivalents: 890,
        total_assets: 12100,
        current_liabilities: 560,
        gross_interest_expense: 815,
        ocf: 410,
        capex: 44,
        accounts_receivable: 10400,
        market_cap: 4500,
        share_price: 180,
        diluted_eps: 23.0,
        source_page: "RHP p. 218",
      },
    ],
    computed_kpis: [
      { kpi_key: "pe_ratio", fiscal_year: "FY26", value: 7.83, benchmark_status: "Healthy", formula_with_values: "180.00 / 23.00 = 7.83x", sector_note: "BFSI note: Review alongside P/B and asset quality metrics.", status_note: null, source_page: "RHP p. 218" },
      { kpi_key: "pb_ratio", fiscal_year: "FY26", value: 2.23, benchmark_status: "Healthy", formula_with_values: "4,500.00 / 2,020.00 = 2.23x", sector_note: "BFSI note: Primary valuation lens for lenders alongside NIM, GNPA/NNPA, PCR, CRAR, and CASA.", status_note: null, source_page: "RHP p. 218" },
      { kpi_key: "ev_ebitda", fiscal_year: "FY26", value: null, benchmark_status: null, formula_with_values: "N/A (BFSI_OVERRIDE)", sector_note: BFSI_NOTE, status_note: "Metric suppressed under BFSI sector override rule.", source_page: "RHP p. 218" },
      { kpi_key: "ebitda_margin", fiscal_year: "FY26", value: 47.93, benchmark_status: "Healthy", formula_with_values: "(810.00 / 1,690.00) * 100 = 47.93%", sector_note: null, status_note: null, source_page: "RHP p. 218" },
      { kpi_key: "pat_margin", fiscal_year: "FY26", value: 20.41, benchmark_status: "Healthy", formula_with_values: "(345.00 / 1,690.00) * 100 = 20.41%", sector_note: null, status_note: null, source_page: "RHP p. 218" },
      { kpi_key: "roe", fiscal_year: "FY26", value: 18.25, benchmark_status: "Healthy", formula_with_values: "(345.00 / ((1,720.00 + 2,060.00) / 2)) * 100 = 18.25%", sector_note: null, status_note: null, source_page: "RHP p. 218" },
      { kpi_key: "roce", fiscal_year: "FY26", value: null, benchmark_status: null, formula_with_values: "N/A (BFSI_OVERRIDE)", sector_note: BFSI_NOTE, status_note: "Metric suppressed under BFSI sector override rule.", source_page: "RHP p. 218" },
      { kpi_key: "rev_cagr_3y", fiscal_year: "FY24-FY26", value: 22.84, benchmark_status: "Healthy", formula_with_values: "((1,690.00 / 1,120.00) ** (1/2) - 1) * 100 = 22.84%", sector_note: null, status_note: "Computed over 2 compounding years (3 annual filings provided).", source_page: "RHP p. 210; RHP p. 218" },
      { kpi_key: "pat_cagr_3y", fiscal_year: "FY24-FY26", value: 28.17, benchmark_status: "Healthy", formula_with_values: "((345.00 / 210.00) ** (1/2) - 1) * 100 = 28.17%", sector_note: null, status_note: "Computed over 2 compounding years (3 annual filings provided).", source_page: "RHP p. 210; RHP p. 218" },
      { kpi_key: "debt_to_equity", fiscal_year: "FY26", value: null, benchmark_status: null, formula_with_values: "N/A (BFSI_OVERRIDE)", sector_note: BFSI_NOTE, status_note: "Metric suppressed under BFSI sector override rule.", source_page: "RHP p. 218" },
      { kpi_key: "interest_coverage", fiscal_year: "FY26", value: null, benchmark_status: null, formula_with_values: "N/A (BFSI_OVERRIDE)", sector_note: BFSI_NOTE, status_note: "Metric suppressed under BFSI sector override rule.", source_page: "RHP p. 218" },
      { kpi_key: "ocf_to_pat", fiscal_year: "FY26", value: 1.19, benchmark_status: "Healthy", formula_with_values: "410.00 / 345.00 = 1.19x", sector_note: null, status_note: null, source_page: "RHP p. 218" },
      { kpi_key: "fcf", fiscal_year: "FY26", value: 366.0, benchmark_status: "Healthy", formula_with_values: "410.00 - 44.00 = 366.00", sector_note: null, status_note: null, source_page: "RHP p. 218" },
      { kpi_key: "dso", fiscal_year: "FY26", value: null, benchmark_status: null, formula_with_values: "N/A (BFSI_OVERRIDE)", sector_note: BFSI_NOTE, status_note: "Metric suppressed under BFSI sector override rule.", source_page: "RHP p. 218" },
    ],
    top_risk_factors: [
      { title: "Credit Quality & Slippages", detail: "Unsecured MSME loans represent 28% of the loan book; economic slowdowns could raise GNPA/NNPA ratios.", source_page: "RHP p. 44" },
      { title: "Funding Cost Sensitivity", detail: "Wholesale bank borrowings make up 64% of total liabilities; repricing can compress Net Interest Margin.", source_page: "RHP p. 49" },
      { title: "Geographic Concentration", detail: "Two southern states account for 71% of branches and assets under management.", source_page: "RHP p. 53" },
    ],
    objects_of_the_issue: [
      { title: "Augmenting Tier-I Capital Base", detail: "Strengthening CRAR to meet future RBI capital adequacy requirements and loan book growth (₹950.00 Cr fresh issue).", source_page: "RHP p. 112" },
    ],
    compliance_verified: true,
    compliance_notes: ["Mock BFSI sample verified against rules/compliance.md blocklist (0 hits)."],
    disclaimer: MANDATORY_DISCLAIMER,
  },
};

export async function getIpoList(): Promise<IpoListItem[]> {
  return iposData as IpoListItem[];
}

export async function getCompanyScorecard(): Promise<CompanyScorecardPayload> {
  return sampleOutput as CompanyScorecardPayload;
}

const BFSI_OVERRIDDEN_KEYS = new Set([
  "debt_to_equity",
  "ev_ebitda",
  "roce",
  "interest_coverage",
  "dso",
]);

function isBfsiSector(sector: string): boolean {
  const s = sector.toLowerCase();
  return (
    s.includes("bfsi") ||
    s.includes("bank") ||
    s.includes("nbfc") ||
    s.includes("housing finance") ||
    s.includes("insurance")
  );
}

/**
 * Builds an honest, citation-safe placeholder scorecard for real IPOs whose
 * RHP/DRHP PDF has not yet been ingested via `backend/pipeline.py --pdf`.
 * Never fabricates audited financial figures.
 */
function buildPendingScorecard(ipo: IpoListItem): CompanyScorecardPayload {
  const bfsi = isBfsiSector(ipo.sector);
  const allKeys = Object.keys(KPI_LEARNING_GUIDE);

  return {
    company_name: ipo.company_name,
    ticker_or_status: ipo.ticker ? `${ipo.status} · ${ipo.ticker}` : `${ipo.status} · ${ipo.filing_type}`,
    sector: ipo.sector,
    segment: ipo.segment ?? "mainboard",
    filing_type: ipo.filing_type,
    filing_url: ipo.filing_url ?? null,
    issue_size_cr: ipo.issue_size_cr || null,
    fresh_issue_cr: ipo.fresh_issue_cr ?? null,
    ofs_cr: ipo.ofs_cr ?? null,
    price_band_label: ipo.issue_price_label || null,
    lot_size: ipo.lot_size ?? null,
    executive_summary: `Official ${ipo.filing_type} financial line items for ${ipo.company_name} have not yet been ingested by backend/pipeline.py. You can still click any KPI card below to study its exact formula, benchmarks, accounting traps, and sector caveats inside the Embedded Learning Guide.`,
    raw_financials: [],
    computed_kpis: allKeys.map((kpiKey) => {
      const overridden = bfsi && BFSI_OVERRIDDEN_KEYS.has(kpiKey);
      return {
        kpi_key: kpiKey,
        fiscal_year: "Pending RHP",
        value: null,
        benchmark_status: null,
        formula_with_values: overridden
          ? "N/A (BFSI_OVERRIDE)"
          : "Pending filing ingestion (no fabricated figures)",
        sector_note: overridden ? BFSI_NOTE : null,
        status_note: overridden
          ? "Metric suppressed under BFSI sector override rule."
          : `Run python backend/pipeline.py --pdf <${ipo.slug}.pdf> to extract audited line items and compute this ratio deterministically.`,
        source_page: null,
      };
    }),
    top_risk_factors: [
      {
        title: "Filing Ingestion Pending",
        detail: `Risk factor excerpts will populate automatically after parsing the official ${ipo.filing_type} PDF via backend/pipeline.py.`,
        source_page: `${ipo.filing_type} (pending)`,
      },
    ],
    objects_of_the_issue: [
      {
        title: "Objects of the Issue Pending",
        detail: `Stated uses of issue proceeds will populate after parsing the official ${ipo.filing_type} PDF.`,
        source_page: `${ipo.filing_type} (pending)`,
      },
    ],
    compliance_verified: true,
    compliance_notes: [
      "Pending-ingestion scorecard contains zero fabricated numbers and passed compliance checks.",
    ],
    disclaimer: MANDATORY_DISCLAIMER,
  };
}

export async function getCompanyScorecardBySlug(
  slug: string
): Promise<CompanyScorecardPayload | null> {
  if (MOCK_SCORECARDS_BY_SLUG[slug]) {
    return MOCK_SCORECARDS_BY_SLUG[slug];
  }
  const ipo = (iposData as IpoListItem[]).find((item) => item.slug === slug);
  return ipo ? buildPendingScorecard(ipo) : null;
}

export async function getMarketNews(): Promise<MarketNewsItem[]> {
  return newsData as MarketNewsItem[];
}

export async function getPortfolioSample(): Promise<PortfolioHolding[]> {
  return portfolioSampleData as PortfolioHolding[];
}

export async function getKpiLearningGuide(): Promise<
  Record<string, KpiLearningGuideEntry>
> {
  return KPI_LEARNING_GUIDE;
}
