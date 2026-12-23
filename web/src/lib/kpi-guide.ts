import { KpiCategory, KpiLearningGuideEntry } from "./types";

export const KPI_CATEGORIES: {
  key: KpiCategory;
  description: string;
  kpiKeys: string[];
}[] = [
  {
    key: "Valuation",
    description:
      "How the company's market value compares against earnings, tangible net worth, and operating profit.",
    kpiKeys: ["pe_ratio", "pb_ratio", "ev_ebitda"],
  },
  {
    key: "Profitability",
    description:
      "Margins and capital return efficiency generated from core operations and shareholders' capital.",
    kpiKeys: ["ebitda_margin", "pat_margin", "roe", "roce"],
  },
  {
    key: "Growth",
    description:
      "Multi-year compounded expansion in top-line revenue and bottom-line profit after tax.",
    kpiKeys: ["rev_cagr_3y", "pat_cagr_3y"],
  },
  {
    key: "Leverage & Solvency",
    description:
      "Balance sheet borrowing levels and operating cushion to service ongoing interest obligations.",
    kpiKeys: ["debt_to_equity", "interest_coverage"],
  },
  {
    key: "Cash Flow & Efficiency",
    description:
      "How reliably reported accounting profits convert into real cash and how fast receivables are collected.",
    kpiKeys: ["ocf_to_pat", "fcf", "dso"],
  },
];

export const KPI_LEARNING_GUIDE: Record<string, KpiLearningGuideEntry> = {
  pe_ratio: {
    kpi_key: "pe_ratio",
    category: "Valuation",
    display_name: "Price-to-Earnings (P/E) Ratio",
    unit_suffix: "x",
    formula: "Market Price per Share / Diluted EPS",
    plain_english:
      "Shows how many rupees the market pays for each rupee of annual diluted profit after tax. Lower values generally indicate less profit-multiple expansion priced in, while higher values imply higher growth expectations or thinner current earnings.",
    good_range:
      "0 < value <= 25 (or in line with / below 3-year historical median and industry peer median)",
    watch_range: "25 < value <= 60",
    bad_range: "value > 60 (without matching PAT growth) or value <= 0 (loss-making)",
    common_traps:
      "Cyclical earnings peaks often produce artificially low P/E ratios because trailing EPS is temporarily inflated right before margins normalize.",
    sector_caveats:
      "SaaS / Asset-Light Tech: Early-stage P/E ratios may appear extreme or negative due to front-loaded R&D and customer acquisition expenses. BFSI: Compare alongside P/B and asset quality metrics rather than relying on P/E alone.",
  },
  pb_ratio: {
    kpi_key: "pb_ratio",
    category: "Valuation",
    display_name: "Price-to-Book (P/B) Ratio",
    unit_suffix: "x",
    formula: "Market Capitalization / Total Tangible Net Worth",
    plain_english:
      "Compares a company's market capitalization against the net tangible asset value remaining on its balance sheet after deducting liabilities and intangible assets.",
    good_range: "1.0 <= value <= 3.0 (typical for asset-heavy firms)",
    watch_range: "3.0 < value <= 8.0 or 0.5 <= value < 1.0",
    bad_range:
      "value > 8.0 (without high ROE) or value < 0.5 (market discounts balance sheet asset quality)",
    common_traps:
      "Misleading for asset-light technology, software, or IP-driven businesses where core economic assets (brand, code, network effects) are expensed rather than capitalized on the balance sheet.",
    sector_caveats:
      "BFSI: Primary valuation lens alongside ROE, NIM, and GNPA/NNPA because financial assets are carried close to realizable value. SaaS / Asset-Light Tech: May appear extremely high or negative; evaluate alongside unit economics and cash burn.",
  },
  ev_ebitda: {
    kpi_key: "ev_ebitda",
    category: "Valuation",
    display_name: "EV / EBITDA",
    unit_suffix: "x",
    formula: "(Market Cap + Total Debt - Cash) / EBITDA",
    plain_english:
      "Compares total enterprise value (equity plus net debt) to annual core operating profit before depreciation, amortization, interest, and taxes. Useful for comparing companies with different debt structures.",
    good_range:
      "0 < value <= 14 (under 10x–14x for industrial and consumer categories; lower relative to peers)",
    watch_range: "14 < value <= 25",
    bad_range: "value > 25 or value <= 0",
    common_traps:
      "\"Adjusted\" EBITDA definitions in DRHPs may exclude recurring operating overheads, lease expenses, or employee stock option (ESOP) costs, making the multiple appear lower than on an unadjusted basis.",
    sector_caveats:
      "BFSI (BFSI_OVERRIDE): Not applicable—debt functions as operating inventory for lenders, so this metric returns N/A. Use NIM, GNPA/NNPA, PCR, CRAR, CASA, and P/B instead.",
  },
  ebitda_margin: {
    kpi_key: "ebitda_margin",
    category: "Profitability",
    display_name: "EBITDA Margin",
    unit_suffix: "%",
    formula: "(EBITDA / Total Revenue) × 100",
    plain_english:
      "Measures how many rupees of core operating profit a company retains from every ₹100 of revenue before accounting for depreciation, financing costs, and taxes.",
    good_range: ">= 15% (stable or expanding across 3 fiscal years)",
    watch_range: "8% <= value < 15%",
    bad_range: "< 8% or compressing consecutively over 3 years",
    common_traps:
      "One-off inventory revaluations, favorable raw material timing, or temporary concessions can flatter a single year's operating margin without reflecting sustainable pricing power.",
    sector_caveats:
      "Varies widely by business model: low-margin distribution or EPC businesses structurally operate at lower EBITDA margins than software, healthcare, or specialty chemical firms. Compare strictly within sector peers.",
  },
  pat_margin: {
    kpi_key: "pat_margin",
    category: "Profitability",
    display_name: "Net Profit Margin (PAT %)",
    unit_suffix: "%",
    formula: "(PAT / Total Revenue) × 100",
    plain_english:
      "Shows the percentage of total revenue converted into final bottom-line profit after all operating expenses, depreciation, interest payments, and taxes.",
    good_range: ">= 8% (continuous multi-year stability or expansion)",
    watch_range: "3% <= value < 8%",
    bad_range: "< 3%",
    common_traps:
      "Bottom-line margins can be boosted temporarily by non-operating \"other income,\" one-time asset sales, or deferred tax credits right before an IPO filing.",
    sector_caveats:
      "Asset-heavy and high-debt firms see thinner PAT margins relative to EBITDA margins because depreciation and finance costs absorb a larger share of operating profit.",
  },
  roe: {
    kpi_key: "roe",
    category: "Profitability",
    display_name: "Return on Equity (ROE)",
    unit_suffix: "%",
    formula: "(PAT / Average Shareholders' Equity) × 100",
    plain_english:
      "Measures how efficiently a company generates net profit from the equity capital contributed and retained by its shareholders.",
    good_range: ">= 15% (consistently across trailing 3 financial years)",
    watch_range: "10% <= value < 15%",
    bad_range: "< 10%",
    common_traps:
      "Excessive financial leverage shrinks the equity denominator and artificially inflates ROE. Always inspect Debt-to-Equity (DuPont breakdown) alongside ROE to separate operating strength from leverage.",
    sector_caveats:
      "BFSI: Evaluated alongside CRAR and asset quality (GNPA/NNPA) because leverage is inherent to lending. SaaS / Asset-Light Tech: Early-stage losses or very low equity bases can distort ROE.",
  },
  roce: {
    kpi_key: "roce",
    category: "Profitability",
    display_name: "Return on Capital Employed (ROCE)",
    unit_suffix: "%",
    formula: "(EBIT / (Total Assets - Current Liabilities)) × 100",
    plain_english:
      "Measures how effectively a company converts its total long-term capital base (equity plus long-term debt) into operating profit before interest and tax.",
    good_range:
      ">= 18% (comfortably exceeding estimated Weighted Average Cost of Capital)",
    watch_range: "12% <= value < 18%",
    bad_range: "< 12%",
    common_traps:
      "Revaluation of fixed assets inflates the denominator (depressing ROCE), while large unallocated cash reserves held on the balance sheet also dilute capital efficiency.",
    sector_caveats:
      "BFSI (BFSI_OVERRIDE): Not applicable—returns N/A. Use NIM, CRAR, and ROE instead. Infra / Power / Auto: Benchmark ROCE strictly against estimated WACC and inspect Capital Work-in-Progress (CWIP) aging.",
  },
  rev_cagr_3y: {
    kpi_key: "rev_cagr_3y",
    category: "Growth",
    display_name: "Revenue CAGR (3-Year)",
    unit_suffix: "%",
    formula: "((Rev_t / Rev_t-3)^(1/3) - 1) × 100",
    plain_english:
      "Reports the annualized compounded growth rate of total revenue over a three-year window, smoothing out single-year spikes or slowdowns.",
    good_range: ">= 15% annualized organic expansion",
    watch_range: "5% <= value < 15%",
    bad_range: "< 5% (flat or decelerating during broader industry expansion)",
    common_traps:
      "Inorganic acquisitions or an abnormally low base year (such as a plant shutdown or disruption) right before an IPO filing can make headline CAGR appear steeper than underlying organic demand.",
    sector_caveats:
      "Requires positive revenue figures in both start and end years. For cyclical commodities, verify whether top-line growth reflects volume expansion or temporary realization spikes.",
  },
  pat_cagr_3y: {
    kpi_key: "pat_cagr_3y",
    category: "Growth",
    display_name: "PAT CAGR (3-Year)",
    unit_suffix: "%",
    formula: "((PAT_t / PAT_t-3)^(1/3) - 1) × 100",
    plain_english:
      "Reports the annualized compounded growth rate of Profit After Tax over three years. Comparing it against Revenue CAGR reveals whether operating leverage is expanding or compressing.",
    good_range: ">= rev_cagr_3y (operating leverage) and >= 12%",
    watch_range: "0% <= value < 12%",
    bad_range: "< 0% or sharply lagging Revenue CAGR",
    common_traps:
      "Sharp PAT jumps can be engineered by temporarily cutting R&D, pausing marketing spend, or booking one-time deferred tax reversals rather than improving core unit economics.",
    sector_caveats:
      "Requires positive PAT in both start and end years (returns N/A when base or terminal year is loss-making). Interpret alongside OCF-to-PAT to confirm profit growth is backed by cash.",
  },
  debt_to_equity: {
    kpi_key: "debt_to_equity",
    category: "Leverage & Solvency",
    display_name: "Debt-to-Equity (D/E) Ratio",
    unit_suffix: "x",
    formula: "Total Debt / Total Shareholders' Equity",
    plain_english:
      "Indicates how much borrowed capital a company carries for every rupee of shareholders' equity. Lower ratios leave greater financial flexibility during revenue downturns.",
    good_range: "<= 0.5 (conservative balance sheet; ideally net cash positive)",
    watch_range: "0.5 < value <= 1.5",
    bad_range: "> 1.5 (for non-infrastructure, non-BFSI companies) or negative equity",
    common_traps:
      "Off-balance sheet obligations, vendor/supplier credit disguised as short-term financing, or large Ind AS 116 operating lease liabilities can understate true effective debt.",
    sector_caveats:
      "BFSI (BFSI_OVERRIDE): Not applicable—debt functions as raw inventory for banks and NBFCs, so this metric returns N/A. Use CRAR, CASA, GNPA/NNPA, and PCR instead. Infra / Power / Auto: Project-level debt is structurally higher; assess alongside cash-flow visibility.",
  },
  interest_coverage: {
    kpi_key: "interest_coverage",
    category: "Leverage & Solvency",
    display_name: "Interest Coverage Ratio",
    unit_suffix: "x",
    formula: "EBIT / Gross Interest Expense",
    plain_english:
      "Measures how many times a company's annual operating profit (EBIT) can cover its gross borrowing interest expense. Higher values indicate greater cushion against earnings dips or rate hikes.",
    good_range: ">= 4.0",
    watch_range: "1.5 <= value < 4.0",
    bad_range: "< 1.5",
    common_traps:
      "Interest expense capitalized inside Capital Work-in-Progress (CWIP) is excluded from the income statement finance cost line, hiding a portion of total annual borrowing costs.",
    sector_caveats:
      "BFSI (BFSI_OVERRIDE): Not applicable—interest expense is a core cost of goods for lenders, so this metric returns N/A. Track NIM and asset quality metrics instead.",
  },
  ocf_to_pat: {
    kpi_key: "ocf_to_pat",
    category: "Cash Flow & Efficiency",
    display_name: "OCF to PAT Ratio",
    unit_suffix: "x",
    formula: "Operating Cash Flow / PAT",
    plain_english:
      "Checks how much reported accounting profit (PAT) actually converts into operating cash flow inside the bank account over the same fiscal period.",
    good_range: ">= 1.0 (consistently across consecutive fiscal cycles)",
    watch_range: "0.6 <= value < 1.0",
    bad_range: "< 0.6 or negative OCF while PAT is positive",
    common_traps:
      "Aggressive accrual revenue recognition or rising unpaid receivables can inflate reported PAT while actual cash collection lags behind.",
    sector_caveats:
      "High-growth businesses expanding working capital rapidly can temporarily dip below 1.0x; inspect multi-year cumulative OCF vs. cumulative PAT to distinguish growth investment from collection stress.",
  },
  fcf: {
    kpi_key: "fcf",
    category: "Cash Flow & Efficiency",
    display_name: "Free Cash Flow (FCF)",
    unit_suffix: " Cr",
    formula: "Operating Cash Flow - Capital Expenditures",
    plain_english:
      "Measures the surplus cash remaining after a company funds day-to-day operations and pays for property, plant, equipment, and other capital expenditures.",
    good_range: "> 0 consistently across years",
    watch_range: "Near 0 due to identifiable growth CapEx",
    bad_range: "Structurally negative across all 3 years",
    common_traps:
      "Artificially pausing maintenance CapEx right before an IPO filing can make free cash flow appear temporarily positive at the expense of future operating capacity.",
    sector_caveats:
      "Infra / Power / Auto: Multi-year capacity expansion cycles often produce negative FCF during build-out; verify CWIP schedules, Objects of the Issue, and asset commissioning timelines.",
  },
  dso: {
    kpi_key: "dso",
    category: "Cash Flow & Efficiency",
    display_name: "Days Sales Outstanding (DSO)",
    unit_suffix: " days",
    formula: "(Average Accounts Receivable / Total Revenue) × 365",
    plain_english:
      "Estimates the average number of days a company takes to collect cash payments from customers after recognizing a sale.",
    good_range: "<= 60 days (stable or falling YoY)",
    watch_range: "60 < value <= 90 days",
    bad_range: "> 90 days or spiking sharply vs. prior year",
    common_traps:
      "Channel stuffing—shipping excess inventory to distributors near fiscal year-end on extended credit terms—inflates revenue while pushing receivables and DSO sharply higher.",
    sector_caveats:
      "BFSI (BFSI_OVERRIDE): Not applicable—receivables represent the core loan book rather than trade credit, so this metric returns N/A. Track GNPA/NNPA and collection efficiency instead. Government/EPC contractors often carry structurally longer billing cycles.",
  },
};

export function formatKpiValue(value: number | null, kpiKey: string): string {
  if (value === null || Number.isNaN(value)) {
    return "N/A";
  }
  const guide = KPI_LEARNING_GUIDE[kpiKey];
  const suffix = guide?.unit_suffix ?? "";
  if (kpiKey === "fcf") {
    const formatted = value.toLocaleString("en-IN", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    });
    return `₹${formatted}${suffix}`;
  }
  return `${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}${suffix}`;
}
