"""Deterministic KPI calculation engine for Indian equities and IPO filings.

All derived ratios and CAGRs are computed strictly in pure Python using formulas,
neutral benchmark thresholds, and sector overrides from ``rules/kpi-definations.md``.
Never delegate financial arithmetic to an LLM.

Note on units:
- Aggregate monetary items (revenue, ebitda, ebit, pat, total_debt, equity,
  tangible_net_worth, cash_and_equivalents, total_assets, current_liabilities,
  gross_interest_expense, ocf, capex, accounts_receivable, market_cap) should be
  normalized to a consistent currency unit (e.g., INR Crores).
- ``capex`` is expected as a positive cash outflow magnitude so ``FCF = OCF - CapEx``.
- ``share_price`` and ``diluted_eps`` are in INR per share.
"""

from typing import Dict, List, Optional, Sequence
from pydantic import BaseModel, Field
from typing_extensions import Literal

BenchmarkStatus = Literal["Healthy", "Watch", "Red Flag"]

BFSI_OVERRIDE_TAG = "BFSI_OVERRIDE"
BFSI_OVERRIDDEN_KPIS = frozenset(
    {"debt_to_equity", "ev_ebitda", "roce", "interest_coverage", "dso"}
)
BFSI_OVERRIDE_NOTE = (
    "BFSI_OVERRIDE: Not applicable for Banks, NBFCs, or Insurance companies because "
    "debt functions as operating inventory. Evaluate NIM, GNPA/NNPA, PCR, CRAR, CASA, "
    "and P/B instead."
)
SAAS_TECH_NOTE = (
    "SaaS / Asset-Light Tech caveat: P/B ratio and early-stage P/E ratio may appear "
    "extreme or negative because core economic assets (IP, R&D, brand) are expensed "
    "rather than capitalized."
)
INFRA_POWER_AUTO_NOTE = (
    "Infra / Power / Auto caveat: Compare ROCE strictly against estimated WACC and "
    "inspect Capital Work-in-Progress (CWIP) aging and project asset impairments."
)


class RawFinancialYear(BaseModel):
    """Audited raw financial line items extracted for a single fiscal year."""

    fiscal_year: str = Field(..., description="Fiscal year label, e.g., 'FY26'")
    revenue: Optional[float] = None
    ebitda: Optional[float] = None
    ebit: Optional[float] = None
    pat: Optional[float] = None
    total_debt: Optional[float] = None
    equity: Optional[float] = None
    tangible_net_worth: Optional[float] = None
    cash_and_equivalents: Optional[float] = None
    total_assets: Optional[float] = None
    current_liabilities: Optional[float] = None
    gross_interest_expense: Optional[float] = None
    ocf: Optional[float] = None
    capex: Optional[float] = None
    accounts_receivable: Optional[float] = None
    market_cap: Optional[float] = None
    share_price: Optional[float] = None
    diluted_eps: Optional[float] = None
    source_page: str = Field(
        ..., description="Filing citation, e.g., 'DRHP p. 214'"
    )


class ComputedKPI(BaseModel):
    """Output schema for a single deterministically computed KPI."""

    kpi_key: str
    fiscal_year: str
    value: Optional[float] = None
    benchmark_status: Optional[BenchmarkStatus] = None
    formula_with_values: str
    sector_note: Optional[str] = None
    status_note: Optional[str] = None
    source_page: Optional[str] = None


# ---------------------------------------------------------------------------
# Sector helpers
# ---------------------------------------------------------------------------


def is_bfsi_sector(sector: Optional[str]) -> bool:
    """Return True if the sector represents a Bank, NBFC, or Insurance firm."""
    if not sector:
        return False
    normalized = sector.strip().lower()
    keywords = ("bfsi", "bank", "nbfc", "insurance", "financial service", "lending")
    return any(keyword in normalized for keyword in keywords)


def _is_saas_tech_sector(sector: Optional[str]) -> bool:
    if not sector:
        return False
    normalized = sector.strip().lower()
    keywords = ("saas", "software", "asset-light", "asset light", "tech")
    return any(keyword in normalized for keyword in keywords)


def _is_infra_power_auto_sector(sector: Optional[str]) -> bool:
    if not sector:
        return False
    normalized = sector.strip().lower()
    keywords = ("infra", "power", "auto", "energy", "utility")
    return any(keyword in normalized for keyword in keywords)


def _bfsi_override_result(
    kpi_key: str,
    fiscal_year: str,
    source_page: Optional[str],
) -> ComputedKPI:
    return ComputedKPI(
        kpi_key=kpi_key,
        fiscal_year=fiscal_year,
        value=None,
        benchmark_status=None,
        formula_with_values="N/A (BFSI_OVERRIDE)",
        sector_note=BFSI_OVERRIDE_NOTE,
        status_note="Metric suppressed under BFSI sector override rule.",
        source_page=source_page,
    )


def _round_val(val: float, decimals: int = 2) -> float:
    return round(float(val), decimals)


def _fmt(val: Optional[float]) -> str:
    if val is None:
        return "missing"
    return f"{val:,.2f}"


# ---------------------------------------------------------------------------
# Individual deterministic KPI functions (14 core KPIs)
# ---------------------------------------------------------------------------


def compute_pe_ratio(
    current: RawFinancialYear,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """P/E Ratio = Market Price per Share / Diluted EPS."""
    sector_note = SAAS_TECH_NOTE if _is_saas_tech_sector(sector) else None
    price = current.share_price
    eps = current.diluted_eps

    if price is None or eps is None:
        return ComputedKPI(
            kpi_key="pe_ratio",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(price)} / {_fmt(eps)}",
            sector_note=sector_note,
            status_note="Missing share price or diluted EPS.",
            source_page=current.source_page,
        )
    if eps == 0:
        return ComputedKPI(
            kpi_key="pe_ratio",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(price)} / 0.00",
            sector_note=sector_note,
            status_note="Zero diluted EPS; P/E ratio is undefined.",
            source_page=current.source_page,
        )

    value = _round_val(price / eps)
    if value <= 0 or value > 60:
        status: BenchmarkStatus = "Red Flag"
    elif value <= 25:
        status = "Healthy"
    else:
        status = "Watch"

    return ComputedKPI(
        kpi_key="pe_ratio",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=f"{_fmt(price)} / {_fmt(eps)} = {value:.2f}x",
        sector_note=sector_note,
        status_note="Loss-making company (negative P/E)." if value <= 0 else None,
        source_page=current.source_page,
    )


def compute_pb_ratio(
    current: RawFinancialYear,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """P/B Ratio = Market Capitalization / Total Tangible Net Worth."""
    sector_note: Optional[str] = None
    if _is_saas_tech_sector(sector):
        sector_note = SAAS_TECH_NOTE
    elif is_bfsi_sector(sector):
        sector_note = (
            "BFSI note: P/B is a primary valuation lens for lenders alongside NIM, "
            "GNPA/NNPA, PCR, CRAR, and CASA."
        )

    mcap = current.market_cap
    tnw = current.tangible_net_worth
    if mcap is None or tnw is None:
        return ComputedKPI(
            kpi_key="pb_ratio",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(mcap)} / {_fmt(tnw)}",
            sector_note=sector_note,
            status_note="Missing market capitalization or tangible net worth.",
            source_page=current.source_page,
        )
    if tnw <= 0:
        return ComputedKPI(
            kpi_key="pb_ratio",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(mcap)} / {_fmt(tnw)}",
            sector_note=sector_note,
            status_note="Zero or negative tangible net worth; P/B ratio is undefined.",
            source_page=current.source_page,
        )

    value = _round_val(mcap / tnw)
    if 1.0 <= value <= 3.0:
        status: BenchmarkStatus = "Healthy"
    elif (3.0 < value <= 8.0) or (0.5 <= value < 1.0):
        status = "Watch"
    else:
        status = "Red Flag"

    return ComputedKPI(
        kpi_key="pb_ratio",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=f"{_fmt(mcap)} / {_fmt(tnw)} = {value:.2f}x",
        sector_note=sector_note,
        source_page=current.source_page,
    )


def compute_ev_ebitda(
    current: RawFinancialYear,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """EV / EBITDA = (Market Cap + Total Debt - Cash) / EBITDA."""
    if is_bfsi_sector(sector):
        return _bfsi_override_result("ev_ebitda", current.fiscal_year, current.source_page)

    mcap = current.market_cap
    debt = current.total_debt
    cash = current.cash_and_equivalents
    ebitda = current.ebitda

    if None in (mcap, debt, cash, ebitda):
        return ComputedKPI(
            kpi_key="ev_ebitda",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(mcap)} + {_fmt(debt)} - {_fmt(cash)}) / {_fmt(ebitda)}",
            status_note="Missing market cap, debt, cash, or EBITDA.",
            source_page=current.source_page,
        )
    if ebitda == 0:
        return ComputedKPI(
            kpi_key="ev_ebitda",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(mcap)} + {_fmt(debt)} - {_fmt(cash)}) / 0.00",
            status_note="Zero EBITDA; EV/EBITDA is undefined.",
            source_page=current.source_page,
        )

    ev = mcap + debt - cash
    value = _round_val(ev / ebitda)
    if 0 < value <= 14:
        status: BenchmarkStatus = "Healthy"
    elif 14 < value <= 25:
        status = "Watch"
    else:
        status = "Red Flag"

    return ComputedKPI(
        kpi_key="ev_ebitda",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=(
            f"({_fmt(mcap)} + {_fmt(debt)} - {_fmt(cash)}) / {_fmt(ebitda)} = {value:.2f}x"
        ),
        status_note="Non-positive EV/EBITDA." if value <= 0 else None,
        source_page=current.source_page,
    )


def compute_ebitda_margin(
    current: RawFinancialYear,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """EBITDA Margin (%) = (EBITDA / Total Revenue) * 100."""
    ebitda = current.ebitda
    rev = current.revenue
    if ebitda is None or rev is None:
        return ComputedKPI(
            kpi_key="ebitda_margin",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(ebitda)} / {_fmt(rev)}) * 100",
            status_note="Missing EBITDA or revenue.",
            source_page=current.source_page,
        )
    if rev <= 0:
        return ComputedKPI(
            kpi_key="ebitda_margin",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(ebitda)} / {_fmt(rev)}) * 100",
            status_note="Zero or negative revenue; EBITDA margin is undefined.",
            source_page=current.source_page,
        )

    value = _round_val((ebitda / rev) * 100)
    if value >= 15:
        status: BenchmarkStatus = "Healthy"
    elif value >= 8:
        status = "Watch"
    else:
        status = "Red Flag"

    return ComputedKPI(
        kpi_key="ebitda_margin",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=f"({_fmt(ebitda)} / {_fmt(rev)}) * 100 = {value:.2f}%",
        source_page=current.source_page,
    )


def compute_pat_margin(
    current: RawFinancialYear,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """Net Profit Margin (%) = (PAT / Total Revenue) * 100."""
    pat = current.pat
    rev = current.revenue
    if pat is None or rev is None:
        return ComputedKPI(
            kpi_key="pat_margin",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(pat)} / {_fmt(rev)}) * 100",
            status_note="Missing PAT or revenue.",
            source_page=current.source_page,
        )
    if rev <= 0:
        return ComputedKPI(
            kpi_key="pat_margin",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(pat)} / {_fmt(rev)}) * 100",
            status_note="Zero or negative revenue; PAT margin is undefined.",
            source_page=current.source_page,
        )

    value = _round_val((pat / rev) * 100)
    if value >= 8:
        status: BenchmarkStatus = "Healthy"
    elif value >= 3:
        status = "Watch"
    else:
        status = "Red Flag"

    return ComputedKPI(
        kpi_key="pat_margin",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=f"({_fmt(pat)} / {_fmt(rev)}) * 100 = {value:.2f}%",
        source_page=current.source_page,
    )


def compute_roe(
    current: RawFinancialYear,
    prior: Optional[RawFinancialYear] = None,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """ROE (%) = (PAT / Average Shareholders' Equity) * 100."""
    pat = current.pat
    eq_curr = current.equity
    if pat is None or eq_curr is None:
        return ComputedKPI(
            kpi_key="roe",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(pat)} / {_fmt(eq_curr)}) * 100",
            status_note="Missing PAT or shareholders' equity.",
            source_page=current.source_page,
        )

    if prior is not None and prior.equity is not None:
        avg_equity = (prior.equity + eq_curr) / 2.0
        denom_expr = f"(({_fmt(prior.equity)} + {_fmt(eq_curr)}) / 2)"
    else:
        avg_equity = eq_curr
        denom_expr = _fmt(eq_curr)

    if avg_equity <= 0:
        return ComputedKPI(
            kpi_key="roe",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(pat)} / {denom_expr}) * 100",
            status_note="Zero or negative average equity; ROE is undefined.",
            source_page=current.source_page,
        )

    value = _round_val((pat / avg_equity) * 100)
    if value >= 15:
        status: BenchmarkStatus = "Healthy"
    elif value >= 10:
        status = "Watch"
    else:
        status = "Red Flag"

    return ComputedKPI(
        kpi_key="roe",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=f"({_fmt(pat)} / {denom_expr}) * 100 = {value:.2f}%",
        source_page=current.source_page,
    )


def compute_roce(
    current: RawFinancialYear,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """ROCE (%) = (EBIT / (Total Assets - Current Liabilities)) * 100."""
    if is_bfsi_sector(sector):
        return _bfsi_override_result("roce", current.fiscal_year, current.source_page)

    sector_note = INFRA_POWER_AUTO_NOTE if _is_infra_power_auto_sector(sector) else None
    ebit = current.ebit
    assets = current.total_assets
    curr_liab = current.current_liabilities

    if None in (ebit, assets, curr_liab):
        return ComputedKPI(
            kpi_key="roce",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(ebit)} / ({_fmt(assets)} - {_fmt(curr_liab)})) * 100",
            sector_note=sector_note,
            status_note="Missing EBIT, total assets, or current liabilities.",
            source_page=current.source_page,
        )

    capital_employed = assets - curr_liab
    if capital_employed <= 0:
        return ComputedKPI(
            kpi_key="roce",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(ebit)} / ({_fmt(assets)} - {_fmt(curr_liab)})) * 100",
            sector_note=sector_note,
            status_note="Zero or negative capital employed; ROCE is undefined.",
            source_page=current.source_page,
        )

    value = _round_val((ebit / capital_employed) * 100)
    if value >= 18:
        status: BenchmarkStatus = "Healthy"
    elif value >= 12:
        status = "Watch"
    else:
        status = "Red Flag"

    return ComputedKPI(
        kpi_key="roce",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=(
            f"({_fmt(ebit)} / ({_fmt(assets)} - {_fmt(curr_liab)})) * 100 = {value:.2f}%"
        ),
        sector_note=sector_note,
        source_page=current.source_page,
    )


def compute_rev_cagr_3y(
    start: RawFinancialYear,
    end: RawFinancialYear,
    periods: int = 3,
) -> ComputedKPI:
    """Revenue CAGR (%) = ((Rev_t / Rev_t_minus_n) ** (1/n) - 1) * 100."""
    fy_label = f"{start.fiscal_year}-{end.fiscal_year}"
    source_page = f"{start.source_page}; {end.source_page}"
    rev_start = start.revenue
    rev_end = end.revenue

    if rev_start is None or rev_end is None:
        return ComputedKPI(
            kpi_key="rev_cagr_3y",
            fiscal_year=fy_label,
            value=None,
            benchmark_status=None,
            formula_with_values=f"(({_fmt(rev_end)} / {_fmt(rev_start)}) ** (1/{periods}) - 1) * 100",
            status_note="Missing start or end revenue for CAGR.",
            source_page=source_page,
        )
    if periods <= 0 or rev_start <= 0 or rev_end <= 0:
        return ComputedKPI(
            kpi_key="rev_cagr_3y",
            fiscal_year=fy_label,
            value=None,
            benchmark_status=None,
            formula_with_values=f"(({_fmt(rev_end)} / {_fmt(rev_start)}) ** (1/{periods}) - 1) * 100",
            status_note="CAGR requires positive start and end revenue values.",
            source_page=source_page,
        )

    value = _round_val(((rev_end / rev_start) ** (1.0 / periods) - 1.0) * 100)
    if value >= 15:
        status: BenchmarkStatus = "Healthy"
    elif value >= 5:
        status = "Watch"
    else:
        status = "Red Flag"

    note = (
        f"Computed over {periods} compounding year(s) ({fy_label}); "
        "provide 4 annual filings for a full 3-year compounding window."
        if periods != 3
        else None
    )
    return ComputedKPI(
        kpi_key="rev_cagr_3y",
        fiscal_year=fy_label,
        value=value,
        benchmark_status=status,
        formula_with_values=(
            f"(({_fmt(rev_end)} / {_fmt(rev_start)}) ** (1/{periods}) - 1) * 100 = {value:.2f}%"
        ),
        status_note=note,
        source_page=source_page,
    )


def compute_pat_cagr_3y(
    start: RawFinancialYear,
    end: RawFinancialYear,
    periods: int = 3,
    rev_cagr: Optional[float] = None,
) -> ComputedKPI:
    """PAT CAGR (%) = ((PAT_t / PAT_t_minus_n) ** (1/n) - 1) * 100."""
    fy_label = f"{start.fiscal_year}-{end.fiscal_year}"
    source_page = f"{start.source_page}; {end.source_page}"
    pat_start = start.pat
    pat_end = end.pat

    if pat_start is None or pat_end is None:
        return ComputedKPI(
            kpi_key="pat_cagr_3y",
            fiscal_year=fy_label,
            value=None,
            benchmark_status=None,
            formula_with_values=f"(({_fmt(pat_end)} / {_fmt(pat_start)}) ** (1/{periods}) - 1) * 100",
            status_note="Missing start or end PAT for CAGR.",
            source_page=source_page,
        )
    if periods <= 0 or pat_start <= 0 or pat_end <= 0:
        return ComputedKPI(
            kpi_key="pat_cagr_3y",
            fiscal_year=fy_label,
            value=None,
            benchmark_status=None,
            formula_with_values=f"(({_fmt(pat_end)} / {_fmt(pat_start)}) ** (1/{periods}) - 1) * 100",
            status_note="Cannot compute PAT CAGR with zero or negative base/terminal PAT.",
            source_page=source_page,
        )

    value = _round_val(((pat_end / pat_start) ** (1.0 / periods) - 1.0) * 100)
    if value < 0:
        status: BenchmarkStatus = "Red Flag"
    elif value >= 12 and (rev_cagr is None or value >= rev_cagr):
        status = "Healthy"
    else:
        status = "Watch"

    notes: List[str] = []
    if periods != 3:
        notes.append(
            f"Computed over {periods} compounding year(s) ({fy_label}); "
            "provide 4 annual filings for a full 3-year compounding window."
        )
    if rev_cagr is not None and value < rev_cagr:
        notes.append(
            f"PAT CAGR ({value:.2f}%) lags Revenue CAGR ({rev_cagr:.2f}%)."
        )

    return ComputedKPI(
        kpi_key="pat_cagr_3y",
        fiscal_year=fy_label,
        value=value,
        benchmark_status=status,
        formula_with_values=(
            f"(({_fmt(pat_end)} / {_fmt(pat_start)}) ** (1/{periods}) - 1) * 100 = {value:.2f}%"
        ),
        status_note=" ".join(notes) if notes else None,
        source_page=source_page,
    )


def compute_debt_to_equity(
    current: RawFinancialYear,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """Debt-to-Equity = Total Debt / Total Shareholders' Equity."""
    if is_bfsi_sector(sector):
        return _bfsi_override_result(
            "debt_to_equity", current.fiscal_year, current.source_page
        )

    debt = current.total_debt
    eq = current.equity
    if debt is None or eq is None:
        return ComputedKPI(
            kpi_key="debt_to_equity",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(debt)} / {_fmt(eq)}",
            status_note="Missing total debt or shareholders' equity.",
            source_page=current.source_page,
        )
    if eq == 0:
        return ComputedKPI(
            kpi_key="debt_to_equity",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(debt)} / 0.00",
            status_note="Zero shareholders' equity; Debt-to-Equity is undefined.",
            source_page=current.source_page,
        )
    if eq < 0:
        return ComputedKPI(
            kpi_key="debt_to_equity",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status="Red Flag",
            formula_with_values=f"{_fmt(debt)} / {_fmt(eq)}",
            status_note="Negative shareholders' equity; Debt-to-Equity ratio is undefined (flagged Red Flag).",
            source_page=current.source_page,
        )

    value = _round_val(debt / eq)
    if value <= 0.5:
        status: BenchmarkStatus = "Healthy"
    elif value <= 1.5:
        status = "Watch"
    else:
        status = "Red Flag"

    return ComputedKPI(
        kpi_key="debt_to_equity",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=f"{_fmt(debt)} / {_fmt(eq)} = {value:.2f}x",
        source_page=current.source_page,
    )


def compute_interest_coverage(
    current: RawFinancialYear,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """Interest Coverage Ratio = EBIT / Gross Interest Expense."""
    if is_bfsi_sector(sector):
        return _bfsi_override_result(
            "interest_coverage", current.fiscal_year, current.source_page
        )

    ebit = current.ebit
    interest = current.gross_interest_expense
    if ebit is None or interest is None:
        return ComputedKPI(
            kpi_key="interest_coverage",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(ebit)} / {_fmt(interest)}",
            status_note="Missing EBIT or gross interest expense.",
            source_page=current.source_page,
        )
    if interest <= 0:
        return ComputedKPI(
            kpi_key="interest_coverage",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(ebit)} / {_fmt(interest)}",
            status_note="Zero or non-positive gross interest expense; coverage ratio is undefined.",
            source_page=current.source_page,
        )

    value = _round_val(ebit / interest)
    if value >= 4.0:
        status: BenchmarkStatus = "Healthy"
    elif value >= 1.5:
        status = "Watch"
    else:
        status = "Red Flag"

    return ComputedKPI(
        kpi_key="interest_coverage",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=f"{_fmt(ebit)} / {_fmt(interest)} = {value:.2f}x",
        source_page=current.source_page,
    )


def compute_ocf_to_pat(
    current: RawFinancialYear,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """OCF to PAT Ratio = Operating Cash Flow / PAT."""
    ocf = current.ocf
    pat = current.pat
    if ocf is None or pat is None:
        return ComputedKPI(
            kpi_key="ocf_to_pat",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(ocf)} / {_fmt(pat)}",
            status_note="Missing OCF or PAT.",
            source_page=current.source_page,
        )
    if pat <= 0:
        return ComputedKPI(
            kpi_key="ocf_to_pat",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(ocf)} / {_fmt(pat)}",
            status_note="Zero or negative PAT; OCF-to-PAT ratio is not meaningful.",
            source_page=current.source_page,
        )

    value = _round_val(ocf / pat)
    if value >= 1.0:
        status: BenchmarkStatus = "Healthy"
    elif value >= 0.6:
        status = "Watch"
    else:
        status = "Red Flag"

    return ComputedKPI(
        kpi_key="ocf_to_pat",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=f"{_fmt(ocf)} / {_fmt(pat)} = {value:.2f}x",
        status_note="Negative OCF while PAT is positive." if ocf < 0 else None,
        source_page=current.source_page,
    )


def compute_fcf(
    current: RawFinancialYear,
    history: Optional[Sequence[RawFinancialYear]] = None,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """Free Cash Flow = Operating Cash Flow - Capital Expenditures."""
    sector_note = INFRA_POWER_AUTO_NOTE if _is_infra_power_auto_sector(sector) else None
    ocf = current.ocf
    capex = current.capex
    if ocf is None or capex is None:
        return ComputedKPI(
            kpi_key="fcf",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"{_fmt(ocf)} - {_fmt(capex)}",
            sector_note=sector_note,
            status_note="Missing OCF or CapEx.",
            source_page=current.source_page,
        )

    value = _round_val(ocf - capex)
    hist_values: List[float] = []
    if history:
        for row in history:
            if row.ocf is not None and row.capex is not None:
                hist_values.append(row.ocf - row.capex)

    status_note: Optional[str] = None
    if value > 0:
        status: BenchmarkStatus = "Healthy"
    elif value == 0:
        status = "Watch"
        status_note = "FCF is near zero."
    elif len(hist_values) >= 3 and all(v < 0 for v in hist_values[-3:]):
        status = "Red Flag"
        status_note = "Structurally negative FCF across all 3 reported years."
    else:
        status = "Watch" if hist_values and any(v > 0 for v in hist_values) else "Red Flag"
        status_note = "Negative FCF in the latest fiscal year."

    return ComputedKPI(
        kpi_key="fcf",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=f"{_fmt(ocf)} - {_fmt(capex)} = {value:,.2f}",
        sector_note=sector_note,
        status_note=status_note,
        source_page=current.source_page,
    )


def compute_dso(
    current: RawFinancialYear,
    prior: Optional[RawFinancialYear] = None,
    sector: str = "Manufacturing",
) -> ComputedKPI:
    """Days Sales Outstanding = (Average Accounts Receivable / Total Revenue) * 365."""
    if is_bfsi_sector(sector):
        return _bfsi_override_result("dso", current.fiscal_year, current.source_page)

    ar_curr = current.accounts_receivable
    rev = current.revenue
    if ar_curr is None or rev is None:
        return ComputedKPI(
            kpi_key="dso",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(ar_curr)} / {_fmt(rev)}) * 365",
            status_note="Missing accounts receivable or revenue.",
            source_page=current.source_page,
        )
    if rev <= 0:
        return ComputedKPI(
            kpi_key="dso",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values=f"({_fmt(ar_curr)} / {_fmt(rev)}) * 365",
            status_note="Zero or negative revenue; DSO is undefined.",
            source_page=current.source_page,
        )

    if prior is not None and prior.accounts_receivable is not None:
        avg_ar = (prior.accounts_receivable + ar_curr) / 2.0
        ar_expr = f"(({_fmt(prior.accounts_receivable)} + {_fmt(ar_curr)}) / 2)"
    else:
        avg_ar = ar_curr
        ar_expr = _fmt(ar_curr)

    value = _round_val((avg_ar / rev) * 365.0)
    if value <= 60:
        status: BenchmarkStatus = "Healthy"
    elif value <= 90:
        status = "Watch"
    else:
        status = "Red Flag"

    return ComputedKPI(
        kpi_key="dso",
        fiscal_year=current.fiscal_year,
        value=value,
        benchmark_status=status,
        formula_with_values=f"({ar_expr} / {_fmt(rev)}) * 365 = {value:.2f} days",
        source_page=current.source_page,
    )


# ---------------------------------------------------------------------------
# Orchestrator
# ---------------------------------------------------------------------------


def compute_all_kpis(
    financials: Sequence[RawFinancialYear],
    sector: str = "Manufacturing",
) -> List[ComputedKPI]:
    """Compute all 14 core KPIs for the latest fiscal year in ``financials``.

    Parameters
    ----------
    financials:
        Chronologically ordered sequence of audited ``RawFinancialYear`` records
        (oldest first, latest last).
    sector:
        Company sector string used to apply ``BFSI_OVERRIDE`` and sector caveats.
    """
    if not financials:
        raise ValueError("financials must contain at least one RawFinancialYear.")

    current = financials[-1]
    prior = financials[-2] if len(financials) >= 2 else None

    if len(financials) >= 4:
        cagr_start = financials[-4]
        cagr_periods = 3
    elif len(financials) >= 2:
        cagr_start = financials[0]
        cagr_periods = len(financials) - 1
    else:
        cagr_start = None
        cagr_periods = 0

    if cagr_start is not None:
        rev_cagr_kpi = compute_rev_cagr_3y(cagr_start, current, periods=cagr_periods)
        pat_cagr_kpi = compute_pat_cagr_3y(
            cagr_start,
            current,
            periods=cagr_periods,
            rev_cagr=rev_cagr_kpi.value,
        )
    else:
        rev_cagr_kpi = ComputedKPI(
            kpi_key="rev_cagr_3y",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values="Insufficient history",
            status_note="At least 2 fiscal years required to compute revenue CAGR.",
            source_page=current.source_page,
        )
        pat_cagr_kpi = ComputedKPI(
            kpi_key="pat_cagr_3y",
            fiscal_year=current.fiscal_year,
            value=None,
            benchmark_status=None,
            formula_with_values="Insufficient history",
            status_note="At least 2 fiscal years required to compute PAT CAGR.",
            source_page=current.source_page,
        )

    return [
        # Valuation
        compute_pe_ratio(current, sector=sector),
        compute_pb_ratio(current, sector=sector),
        compute_ev_ebitda(current, sector=sector),
        # Profitability
        compute_ebitda_margin(current, sector=sector),
        compute_pat_margin(current, sector=sector),
        compute_roe(current, prior=prior, sector=sector),
        compute_roce(current, sector=sector),
        # Growth
        rev_cagr_kpi,
        pat_cagr_kpi,
        # Leverage & Solvency
        compute_debt_to_equity(current, sector=sector),
        compute_interest_coverage(current, sector=sector),
        # Cash Flow & Efficiency
        compute_ocf_to_pat(current, sector=sector),
        compute_fcf(current, history=financials, sector=sector),
        compute_dso(current, prior=prior, sector=sector),
    ]


def kpis_to_dict(kpis: Sequence[ComputedKPI]) -> Dict[str, ComputedKPI]:
    """Index a list of ComputedKPI models by ``kpi_key``."""
    return {kpi.kpi_key: kpi for kpi in kpis}
