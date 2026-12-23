"""Unit tests for backend/kpi_engine.py deterministic financial math."""

import pytest

from backend.kpi_engine import (
    BFSI_OVERRIDDEN_KPIS,
    BFSI_OVERRIDE_TAG,
    RawFinancialYear,
    compute_all_kpis,
    compute_dso,
    compute_ebitda_margin,
    compute_pat_cagr_3y,
    compute_pat_margin,
    compute_rev_cagr_3y,
    compute_roe,
    kpis_to_dict,
)


EXPECTED_KPI_KEYS = {
    "pe_ratio",
    "pb_ratio",
    "ev_ebitda",
    "ebitda_margin",
    "pat_margin",
    "roe",
    "roce",
    "rev_cagr_3y",
    "pat_cagr_3y",
    "debt_to_equity",
    "interest_coverage",
    "ocf_to_pat",
    "fcf",
    "dso",
}


def _manufacturing_3y():
    """Three-year mock audited financials for a manufacturing company (INR Crores)."""
    return [
        RawFinancialYear(
            fiscal_year="FY24",
            revenue=1000.0,
            ebitda=180.0,
            ebit=150.0,
            pat=100.0,
            total_debt=150.0,
            equity=500.0,
            tangible_net_worth=480.0,
            cash_and_equivalents=80.0,
            total_assets=900.0,
            current_liabilities=200.0,
            gross_interest_expense=15.0,
            ocf=120.0,
            capex=50.0,
            accounts_receivable=110.0,
            market_cap=1800.0,
            share_price=180.0,
            diluted_eps=10.0,
            source_page="DRHP p. 198",
        ),
        RawFinancialYear(
            fiscal_year="FY25",
            revenue=1200.0,
            ebitda=228.0,
            ebit=190.0,
            pat=130.0,
            total_debt=120.0,
            equity=600.0,
            tangible_net_worth=580.0,
            cash_and_equivalents=110.0,
            total_assets=1020.0,
            current_liabilities=220.0,
            gross_interest_expense=14.0,
            ocf=150.0,
            capex=60.0,
            accounts_receivable=130.0,
            market_cap=2200.0,
            share_price=220.0,
            diluted_eps=13.0,
            source_page="DRHP p. 201",
        ),
        RawFinancialYear(
            fiscal_year="FY26",
            revenue=1440.0,
            ebitda=288.0,
            ebit=240.0,
            pat=169.0,
            total_debt=100.0,
            equity=700.0,
            tangible_net_worth=680.0,
            cash_and_equivalents=140.0,
            total_assets=1150.0,
            current_liabilities=250.0,
            gross_interest_expense=12.0,
            ocf=200.0,
            capex=70.0,
            accounts_receivable=150.0,
            market_cap=2600.0,
            share_price=260.0,
            diluted_eps=16.9,
            source_page="DRHP p. 204",
        ),
    ]


def test_manufacturing_company_all_14_kpis():
    data = _manufacturing_3y()
    results = compute_all_kpis(data, sector="Manufacturing")
    by_key = kpis_to_dict(results)

    assert set(by_key.keys()) == EXPECTED_KPI_KEYS

    # Valuation
    assert by_key["pe_ratio"].value == pytest.approx(15.38, abs=0.01)
    assert by_key["pe_ratio"].benchmark_status == "Healthy"

    assert by_key["pb_ratio"].value == pytest.approx(2600 / 680, abs=0.01)
    assert by_key["pb_ratio"].benchmark_status == "Watch"

    # EV = 2600 + 100 - 140 = 2560; EV/EBITDA = 2560 / 288 = 8.89
    assert by_key["ev_ebitda"].value == pytest.approx(8.89, abs=0.01)
    assert by_key["ev_ebitda"].benchmark_status == "Healthy"

    # Profitability
    assert by_key["ebitda_margin"].value == pytest.approx(20.0, abs=0.01)
    assert by_key["ebitda_margin"].benchmark_status == "Healthy"

    assert by_key["pat_margin"].value == pytest.approx(11.74, abs=0.01)
    assert by_key["pat_margin"].benchmark_status == "Healthy"

    # Avg equity = (600 + 700) / 2 = 650; ROE = 169 / 650 * 100 = 26.0
    assert by_key["roe"].value == pytest.approx(26.0, abs=0.01)
    assert by_key["roe"].benchmark_status == "Healthy"

    # Capital employed = 1150 - 250 = 900; ROCE = 240 / 900 * 100 = 26.67
    assert by_key["roce"].value == pytest.approx(26.67, abs=0.01)
    assert by_key["roce"].benchmark_status == "Healthy"

    # Growth (3 annual rows => 2 compounding periods, noted explicitly)
    assert by_key["rev_cagr_3y"].value == pytest.approx(20.0, abs=0.01)
    assert by_key["rev_cagr_3y"].benchmark_status == "Healthy"
    assert "2 compounding year" in (by_key["rev_cagr_3y"].status_note or "")

    assert by_key["pat_cagr_3y"].value == pytest.approx(30.0, abs=0.01)
    assert by_key["pat_cagr_3y"].benchmark_status == "Healthy"

    # Leverage & Solvency
    assert by_key["debt_to_equity"].value == pytest.approx(100 / 700, abs=0.01)
    assert by_key["debt_to_equity"].benchmark_status == "Healthy"

    assert by_key["interest_coverage"].value == pytest.approx(20.0, abs=0.01)
    assert by_key["interest_coverage"].benchmark_status == "Healthy"

    # Cash Flow & Efficiency
    assert by_key["ocf_to_pat"].value == pytest.approx(200 / 169, abs=0.01)
    assert by_key["ocf_to_pat"].benchmark_status == "Healthy"

    assert by_key["fcf"].value == pytest.approx(130.0, abs=0.01)
    assert by_key["fcf"].benchmark_status == "Healthy"

    # Avg AR = (130 + 150) / 2 = 140; DSO = (140 / 1440) * 365 = 35.49
    assert by_key["dso"].value == pytest.approx(35.49, abs=0.01)
    assert by_key["dso"].benchmark_status == "Healthy"


def test_bfsi_override_for_bank_nbfc():
    bank_data = [
        RawFinancialYear(
            fiscal_year="FY25",
            revenue=8000.0,
            ebitda=3000.0,
            ebit=2800.0,
            pat=1500.0,
            total_debt=45000.0,
            equity=9000.0,
            tangible_net_worth=8800.0,
            cash_and_equivalents=5000.0,
            total_assets=60000.0,
            current_liabilities=2000.0,
            gross_interest_expense=3500.0,
            ocf=1800.0,
            capex=200.0,
            accounts_receivable=40000.0,
            market_cap=22000.0,
            share_price=440.0,
            diluted_eps=30.0,
            source_page="Annual Report p. 112",
        ),
        RawFinancialYear(
            fiscal_year="FY26",
            revenue=9200.0,
            ebitda=3400.0,
            ebit=3100.0,
            pat=1800.0,
            total_debt=52000.0,
            equity=10500.0,
            tangible_net_worth=10200.0,
            cash_and_equivalents=5800.0,
            total_assets=69000.0,
            current_liabilities=2400.0,
            gross_interest_expense=4100.0,
            ocf=2100.0,
            capex=250.0,
            accounts_receivable=46000.0,
            market_cap=25500.0,
            share_price=510.0,
            diluted_eps=36.0,
            source_page="Annual Report p. 115",
        ),
    ]

    by_key = kpis_to_dict(compute_all_kpis(bank_data, sector="BFSI - Private Bank"))

    for key in BFSI_OVERRIDDEN_KPIS:
        assert by_key[key].value is None
        assert by_key[key].benchmark_status is None
        assert BFSI_OVERRIDE_TAG in (by_key[key].sector_note or "")

    # Non-overridden KPIs like P/B and ROE should still compute cleanly
    assert by_key["pb_ratio"].value == pytest.approx(25500 / 10200, abs=0.01)
    assert by_key["pb_ratio"].benchmark_status == "Healthy"
    assert by_key["roe"].value is not None


def test_edge_cases_zero_revenue_negative_pat_missing_receivables():
    start = RawFinancialYear(
        fiscal_year="FY23",
        revenue=0.0,
        pat=-50.0,
        accounts_receivable=None,
        equity=-10.0,
        source_page="DRHP p. 150",
    )
    end = RawFinancialYear(
        fiscal_year="FY26",
        revenue=0.0,
        ebitda=0.0,
        ebit=-20.0,
        pat=-30.0,
        total_debt=100.0,
        equity=-25.0,
        tangible_net_worth=-25.0,
        cash_and_equivalents=10.0,
        total_assets=100.0,
        current_liabilities=125.0,
        gross_interest_expense=0.0,
        ocf=-15.0,
        capex=10.0,
        accounts_receivable=None,
        market_cap=200.0,
        share_price=20.0,
        diluted_eps=0.0,
        source_page="DRHP p. 154",
    )

    # Zero revenue guards
    assert compute_ebitda_margin(end).value is None
    assert compute_pat_margin(end).value is None
    assert compute_rev_cagr_3y(start, end, periods=3).value is None

    # Negative base/terminal PAT guards
    pat_cagr = compute_pat_cagr_3y(start, end, periods=3)
    assert pat_cagr.value is None
    assert "negative" in (pat_cagr.status_note or "").lower()

    # Missing receivables guard
    dso = compute_dso(end)
    assert dso.value is None
    assert dso.benchmark_status is None

    # Full run should never crash on zero/negative/missing inputs
    by_key = kpis_to_dict(compute_all_kpis([start, end], sector="Manufacturing"))
    assert by_key["pe_ratio"].value is None
    assert by_key["pb_ratio"].value is None
    assert by_key["ev_ebitda"].value is None
    assert by_key["roe"].value is None
    assert by_key["roce"].value is None
    assert by_key["debt_to_equity"].value is None
    assert by_key["debt_to_equity"].benchmark_status == "Red Flag"
    assert by_key["interest_coverage"].value is None
    assert by_key["ocf_to_pat"].value is None
    assert by_key["fcf"].value == pytest.approx(-25.0, abs=0.01)


def test_negative_equity_roe_guard():
    yr = RawFinancialYear(
        fiscal_year="FY26",
        pat=10.0,
        equity=-5.0,
        source_page="DRHP p. 220",
    )
    res = compute_roe(yr)
    assert res.value is None
    assert res.benchmark_status is None
    assert "negative" in (res.status_note or "").lower()
