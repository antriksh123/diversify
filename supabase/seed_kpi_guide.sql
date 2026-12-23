-- Seed Script: 14 Core KPIs for Embedded Learning Guide
-- Source of truth: rules/kpi-definations.md and docs/PRD.md
-- Status tags are strictly neutral: Healthy, Watch, Red Flag.
-- Idempotent: safe to re-run via ON CONFLICT (kpi_key) DO UPDATE.

INSERT INTO kpi_learning_guide (
    kpi_key,
    category,
    display_name,
    formula,
    plain_english,
    good_range,
    watch_range,
    bad_range,
    common_traps,
    sector_caveats
) VALUES
-- ==================== VALUATION ====================
(
    'pe_ratio',
    'Valuation',
    'Price-to-Earnings (P/E) Ratio',
    'Market Price per Share / Diluted EPS',
    'Shows how many rupees the market pays for each rupee of annual diluted profit after tax. Lower values generally indicate less profit-multiple expansion priced in, while higher values imply higher growth expectations or thinner current earnings.',
    '0 < value <= 25 (or in line with / below 3-year historical median and industry peer median)',
    '25 < value <= 60',
    'value > 60 (without matching PAT growth) or value <= 0 (loss-making)',
    'Cyclical earnings peaks often produce artificially low P/E ratios because trailing EPS is temporarily inflated right before margins normalize.',
    'SaaS / Asset-Light Tech: Early-stage P/E ratios may appear extreme or negative due to front-loaded R&D and customer acquisition expenses. BFSI: Compare alongside P/B and asset quality metrics rather than relying on P/E alone.'
),
(
    'pb_ratio',
    'Valuation',
    'Price-to-Book (P/B) Ratio',
    'Market Capitalization / Total Tangible Net Worth',
    'Compares a company''s market capitalization against the net tangible asset value remaining on its balance sheet after deducting liabilities and intangible assets.',
    '1.0 <= value <= 3.0 (typical for asset-heavy firms)',
    '3.0 < value <= 8.0 or 0.5 <= value < 1.0',
    'value > 8.0 (without high ROE) or value < 0.5 (market discounts balance sheet asset quality)',
    'Misleading for asset-light technology, software, or IP-driven businesses where core economic assets (brand, code, network effects) are expensed rather than capitalized on the balance sheet.',
    'BFSI: Primary valuation lens alongside ROE, NIM, and GNPA/NNPA because financial assets are carried close to realizable value. SaaS / Asset-Light Tech: May appear extremely high or negative; evaluate alongside unit economics and cash burn.'
),
(
    'ev_ebitda',
    'Valuation',
    'EV / EBITDA',
    '(Market Cap + Total Debt - Cash) / EBITDA',
    'Compares total enterprise value (equity plus net debt) to annual core operating profit before depreciation, amortization, interest, and taxes. Useful for comparing companies with different debt structures.',
    '0 < value <= 14 (under 10x-14x for industrial and consumer categories; lower relative to peers)',
    '14 < value <= 25',
    'value > 25 or value <= 0',
    '"Adjusted" EBITDA definitions in DRHPs may exclude recurring operating overheads, lease expenses, or employee stock option (ESOP) costs, making the multiple appear lower than on an unadjusted basis.',
    'BFSI (BFSI_OVERRIDE): Not applicable—debt functions as operating inventory for lenders, so this metric returns NULL. Use NIM, GNPA/NNPA, PCR, CRAR, CASA, and P/B instead.'
),

-- ==================== PROFITABILITY ====================
(
    'ebitda_margin',
    'Profitability',
    'EBITDA Margin',
    '(EBITDA / Total Revenue) * 100',
    'Measures how many rupees of core operating profit a company retains from every ₹100 of revenue before accounting for depreciation, financing costs, and taxes.',
    '>= 15% (stable or expanding across 3 fiscal years)',
    '8% <= value < 15%',
    '< 8% or compressing consecutively over 3 years',
    'One-off inventory revaluations, favorable raw material timing, or temporary concessions can flatter a single year''s operating margin without reflecting sustainable pricing power.',
    'Varies widely by business model: low-margin distribution or EPC businesses structurally operate at lower EBITDA margins than software, healthcare, or specialty chemical firms. Compare strictly within sector peers.'
),
(
    'pat_margin',
    'Profitability',
    'Net Profit Margin (PAT %)',
    '(PAT / Total Revenue) * 100',
    'Shows the percentage of total revenue converted into final bottom-line profit after all operating expenses, depreciation, interest payments, and taxes.',
    '>= 8% (continuous multi-year stability or expansion)',
    '3% <= value < 8%',
    '< 3%',
    'Bottom-line margins can be boosted temporarily by non-operating "other income," one-time asset sales, or deferred tax credits right before an IPO filing.',
    'Asset-heavy and high-debt firms see thinner PAT margins relative to EBITDA margins because depreciation and finance costs absorb a larger share of operating profit.'
),
(
    'roe',
    'Profitability',
    'Return on Equity (ROE)',
    '(PAT / Average Shareholders Equity) * 100',
    'Measures how efficiently a company generates net profit from the equity capital contributed and retained by its shareholders.',
    '>= 15% (consistently across trailing 3 financial years)',
    '10% <= value < 15%',
    '< 10%',
    'Excessive financial leverage shrinks the equity denominator and artificially inflates ROE. Always inspect Debt-to-Equity (DuPont breakdown) alongside ROE to separate operating strength from leverage.',
    'BFSI: Evaluated alongside CRAR and asset quality (GNPA/NNPA) because leverage is inherent to lending. SaaS / Asset-Light Tech: Early-stage losses or very low equity bases can distort ROE.'
),
(
    'roce',
    'Profitability',
    'Return on Capital Employed (ROCE)',
    '(EBIT / (Total Assets - Current Liabilities)) * 100',
    'Measures how effectively a company converts its total long-term capital base (equity plus long-term debt) into operating profit before interest and tax.',
    '>= 18% (comfortably exceeding estimated Weighted Average Cost of Capital)',
    '12% <= value < 18%',
    '< 12%',
    'Revaluation of fixed assets inflates the denominator (depressing ROCE), while large unallocated cash reserves held on the balance sheet also dilute capital efficiency.',
    'BFSI (BFSI_OVERRIDE): Not applicable—returns NULL. Use NIM, CRAR, and ROE instead. Infra / Power / Auto: Benchmark ROCE strictly against estimated WACC and inspect Capital Work-in-Progress (CWIP) aging.'
),

-- ==================== GROWTH ====================
(
    'rev_cagr_3y',
    'Growth',
    'Revenue CAGR (3-Year)',
    '((Rev_t / Rev_t_minus_3) ** (1/3) - 1) * 100',
    'Reports the annualized compounded growth rate of total revenue over a three-year window, smoothing out single-year spikes or slowdowns.',
    '>= 15% annualized organic expansion',
    '5% <= value < 15%',
    '< 5% (flat or decelerating during broader industry expansion)',
    'Inorganic acquisitions or an abnormally low base year (such as a plant shutdown or disruption) right before an IPO filing can make headline CAGR appear steeper than underlying organic demand.',
    'Requires positive revenue figures in both start and end years. For cyclical commodities, verify whether top-line growth reflects volume expansion or temporary realization spikes.'
),
(
    'pat_cagr_3y',
    'Growth',
    'PAT CAGR (3-Year)',
    '((PAT_t / PAT_t_minus_3) ** (1/3) - 1) * 100',
    'Reports the annualized compounded growth rate of Profit After Tax over three years. Comparing it against Revenue CAGR reveals whether operating leverage is expanding or compressing.',
    '>= rev_cagr_3y (operating leverage) and >= 12%',
    '0% <= value < 12%',
    '< 0% or sharply lagging Revenue CAGR',
    'Sharp PAT jumps can be engineered by temporarily cutting R&D, pausing marketing spend, or booking one-time deferred tax reversals rather than improving core unit economics.',
    'Requires positive PAT in both start and end years (returns NULL when base or terminal year is loss-making). Interpret alongside OCF-to-PAT to confirm profit growth is backed by cash.'
),

-- ==================== LEVERAGE & SOLVENCY ====================
(
    'debt_to_equity',
    'Leverage & Solvency',
    'Debt-to-Equity (D/E) Ratio',
    'Total Debt / Total Shareholders Equity',
    'Indicates how much borrowed capital a company carries for every rupee of shareholders'' equity. Lower ratios leave greater financial flexibility during revenue downturns.',
    '<= 0.5 (conservative balance sheet; ideally net cash positive)',
    '0.5 < value <= 1.5',
    '> 1.5 (for non-infrastructure, non-BFSI companies) or negative equity',
    'Off-balance sheet obligations, vendor/supplier credit disguised as short-term financing, or large Ind AS 116 operating lease liabilities can understate true effective debt.',
    'BFSI (BFSI_OVERRIDE): Not applicable—debt functions as raw inventory for banks and NBFCs, so this metric returns NULL. Use CRAR, CASA, GNPA/NNPA, and PCR instead. Infra / Power / Auto: Project-level debt is structurally higher; assess alongside cash-flow visibility.'
),
(
    'interest_coverage',
    'Leverage & Solvency',
    'Interest Coverage Ratio',
    'EBIT / Gross Interest Expense',
    'Measures how many times a company''s annual operating profit (EBIT) can cover its gross borrowing interest expense. Higher values indicate greater cushion against earnings dips or rate hikes.',
    '>= 4.0',
    '1.5 <= value < 4.0',
    '< 1.5',
    'Interest expense capitalized inside Capital Work-in-Progress (CWIP) is excluded from the income statement finance cost line, hiding a portion of total annual borrowing costs.',
    'BFSI (BFSI_OVERRIDE): Not applicable—interest expense is a core cost of goods for lenders, so this metric returns NULL. Track NIM and asset quality metrics instead.'
),

-- ==================== CASH FLOW & EFFICIENCY ====================
(
    'ocf_to_pat',
    'Cash Flow & Efficiency',
    'OCF to PAT Ratio',
    'Operating Cash Flow / PAT',
    'Checks how much reported accounting profit (PAT) actually converts into operating cash flow inside the bank account over the same fiscal period.',
    '>= 1.0 (consistently across consecutive fiscal cycles)',
    '0.6 <= value < 1.0',
    '< 0.6 or negative OCF while PAT is positive',
    'Aggressive accrual revenue recognition or rising unpaid receivables can inflate reported PAT while actual cash collection lags behind.',
    'High-growth businesses expanding working capital rapidly can temporarily dip below 1.0x; inspect multi-year cumulative OCF vs. cumulative PAT to distinguish growth investment from collection stress.'
),
(
    'fcf',
    'Cash Flow & Efficiency',
    'Free Cash Flow (FCF)',
    'Operating Cash Flow - Capital Expenditures',
    'Measures the surplus cash remaining after a company funds day-to-day operations and pays for property, plant, equipment, and other capital expenditures.',
    '> 0 consistently across years',
    'Near 0 due to identifiable growth CapEx',
    'Structurally negative across all 3 years',
    'Artificially pausing maintenance CapEx right before an IPO filing can make free cash flow appear temporarily positive at the expense of future operating capacity.',
    'Infra / Power / Auto: Multi-year capacity expansion cycles often produce negative FCF during build-out; verify CWIP schedules, Objects of the Issue, and asset commissioning timelines.'
),
(
    'dso',
    'Cash Flow & Efficiency',
    'Days Sales Outstanding (DSO)',
    '(Average Accounts Receivable / Total Revenue) * 365',
    'Estimates the average number of days a company takes to collect cash payments from customers after recognizing a sale.',
    '<= 60 days (stable or falling YoY)',
    '60 < value <= 90 days',
    '> 90 days or spiking sharply vs. prior year',
    'Channel stuffing—shipping excess inventory to distributors near fiscal year-end on extended credit terms—inflates revenue while pushing receivables and DSO sharply higher.',
    'BFSI (BFSI_OVERRIDE): Not applicable—receivables represent the core loan book rather than trade credit, so this metric returns NULL. Track GNPA/NNPA and collection efficiency instead. Government/EPC contractors often carry structurally longer billing cycles.'
)
ON CONFLICT (kpi_key) DO UPDATE SET
    category       = EXCLUDED.category,
    display_name   = EXCLUDED.display_name,
    formula        = EXCLUDED.formula,
    plain_english  = EXCLUDED.plain_english,
    good_range     = EXCLUDED.good_range,
    watch_range    = EXCLUDED.watch_range,
    bad_range      = EXCLUDED.bad_range,
    common_traps   = EXCLUDED.common_traps,
    sector_caveats = EXCLUDED.sector_caveats;
