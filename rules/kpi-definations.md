# KPI Definitions, Benchmarks & Sector Rules

Use these exact formulas, classification thresholds, and caveats across both `backend/kpi_engine.py` and the frontend Embedded Learning Guide.

Status tags MUST be neutral: `"Healthy"`, `"Watch"`, or `"Red Flag"` (never "Buy", "Sell", "Bullish", or "Bearish").

## 1. Core 14 KPIs (Non-BFSI Standard Companies)

### Valuation
1. **P/E Ratio (`pe_ratio`)**
   - Formula: `Market Price per Share / Diluted EPS`
   - Healthy: `0 < value <= 25` (or in line with / below peer median)
   - Watch: `25 < value <= 60`
   - Red Flag: `value > 60` (without matching PAT growth) or `value <= 0` (loss-making)
   - Trap: Cyclical peaks produce artificially low P/E ratios because trailing earnings are temporarily inflated.

2. **P/B Ratio (`pb_ratio`)**
   - Formula: `Market Capitalization / Total Tangible Net Worth`
   - Healthy: `1.0 <= value <= 3.0` (asset-heavy firms)
   - Watch: `3.0 < value <= 8.0` or `0.5 <= value < 1.0`
   - Red Flag: `value > 8.0` (without high ROE) or `value < 0.5` (market discounts asset quality)
   - Trap: Misleading for asset-light tech/IP businesses where core value isn't on the balance sheet.

3. **EV / EBITDA (`ev_ebitda`)**
   - Formula: `(Market Cap + Total Debt - Cash) / EBITDA`
   - Healthy: `0 < value <= 14`
   - Watch: `14 < value <= 25`
   - Red Flag: `value > 25` or `value <= 0`
   - Trap: "Adjusted" EBITDA in DRHPs may exclude recurring operating overheads, leases, or ESOP costs.

### Profitability
4. **EBITDA Margin (`ebitda_margin`)**
   - Formula: `(EBITDA / Total Revenue) * 100`
   - Healthy: `>= 15%` (stable or expanding over 3 years)
   - Watch: `8% <= value < 15%`
   - Red Flag: `< 8%` or compressing consecutively over 3 years
   - Trap: One-off inventory revaluations or raw material concessions can temporarily flatter a single year.

5. **Net Profit Margin (`pat_margin`)**
   - Formula: `(PAT / Total Revenue) * 100`
   - Healthy: `>= 8%`
   - Watch: `3% <= value < 8%`
   - Red Flag: `< 3%`
   - Trap: Boosted by non-operating "other income," tax credits, or one-time asset sales pre-IPO.

6. **Return on Equity (`roe`)**
   - Formula: `(PAT / Average Shareholders Equity) * 100`
   - Healthy: `>= 15%`
   - Watch: `10% <= value < 15%`
   - Red Flag: `< 10%`
   - Trap: Excessive debt shrinks the equity denominator and artificially inflates ROE (check D/E alongside ROE).

7. **Return on Capital Employed (`roce`)**
   - Formula: `(EBIT / (Total Assets - Current Liabilities)) * 100`
   - Healthy: `>= 18%`
   - Watch: `12% <= value < 18%`
   - Red Flag: `< 12%`
   - Trap: Revalued fixed assets or large unallocated cash reserves can distort Capital Employed.

### Growth
8. **Revenue CAGR — 3 Year (`rev_cagr_3y`)**
   - Formula: `((Rev_t / Rev_t_minus_3) ** (1/3) - 1) * 100`
   - Healthy: `>= 15%`
   - Watch: `5% <= value < 15%`
   - Red Flag: `< 5%`
   - Trap: Acquisitions or an abnormally low base year right before an IPO filing.

9. **PAT CAGR — 3 Year (`pat_cagr_3y`)**
   - Formula: `((PAT_t / PAT_t_minus_3) ** (1/3) - 1) * 100`
   - Healthy: `>= rev_cagr_3y` (operating leverage) and `>= 12%`
   - Watch: `0% <= value < 12%`
   - Red Flag: `< 0%` or sharply lagging Revenue CAGR
   - Trap: Profit jumps engineered by cutting R&D, halting marketing, or deferred tax reversals.

### Leverage & Solvency
10. **Debt-to-Equity (`debt_to_equity`)**
    - Formula: `Total Debt / Total Shareholders Equity`
    - Healthy: `<= 0.5`
    - Watch: `0.5 < value <= 1.5`
    - Red Flag: `> 1.5` (for non-infrastructure, non-BFSI companies) or negative equity
    - Trap: Off-balance sheet obligations, supplier credit disguised as financing, or Ind AS 116 lease liabilities.

11. **Interest Coverage Ratio (`interest_coverage`)**
    - Formula: `EBIT / Gross Interest Expense`
    - Healthy: `>= 4.0`
    - Watch: `1.5 <= value < 4.0`
    - Red Flag: `< 1.5`
    - Trap: Interest capitalized inside Capital Work-in-Progress (CWIP) hides true borrowing costs.

### Cash Flow & Efficiency
12. **OCF to PAT Ratio (`ocf_to_pat`)**
    - Formula: `Operating Cash Flow / PAT`
    - Healthy: `>= 1.0`
    - Watch: `0.6 <= value < 1.0`
    - Red Flag: `< 0.6` or negative OCF while PAT is positive
    - Trap: Aggressive revenue recognition showing paper profits without actual cash collection.

13. **Free Cash Flow (`fcf`)**
    - Formula: `Operating Cash Flow - Capital Expenditures`
    - Healthy: `> 0` consistently across years
    - Watch: Near `0` due to growth CapEx
    - Red Flag: Structurally negative across all 3 years
    - Trap: Artificially paused CapEx right before an IPO to make cash flow look temporarily positive.

14. **Days Sales Outstanding (`dso`)**
    - Formula: `(Average Accounts Receivable / Total Revenue) * 365`
    - Healthy: `<= 60` days (stable or falling YoY)
    - Watch: `60 < value <= 90` days
    - Red Flag: `> 90` days or spiking sharply vs. prior year
    - Trap: Channel stuffing—shipping excess inventory to distributors at year-end on stretched credit.

## 2. Sector-Specific Overrides
- **BFSI (Banks / NBFCs / Insurance):** Return `None` for `debt_to_equity`, `ev_ebitda`, `roce`, `interest_coverage`, and `dso`. Flag sector as `"BFSI_OVERRIDE"` so the UI displays a note that `NIM`, `GNPA/NNPA`, `PCR`, `CRAR`, `CASA`, and `P/B` apply instead.
- **SaaS / Asset-Light Tech:** Keep all computed metrics, but add a sector caveat note that `pb_ratio` and early `pe_ratio` may appear extreme or negative.
- **Infra / Power / Auto:** Add a sector caveat note to compare `roce` against WACC and inspect CWIP aging.