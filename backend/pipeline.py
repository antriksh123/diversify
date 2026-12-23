"""Automated Stock & IPO Filing Pipeline (PDF -> CrewAI -> Deterministic KPIs).

Usage:
    # Generate a realistic sample payload without a PDF or API key:
    python backend/pipeline.py --mock --out data/sample_output.json

    # Run against a real DRHP/RHP/Annual Report PDF (requires GEMINI_API_KEY):
    python backend/pipeline.py --pdf path/to/sample.pdf --out data/sample_output.json
"""

import argparse
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

from pydantic import BaseModel, Field

# Ensure repo root is importable when executed directly as `python backend/pipeline.py`
_REPO_ROOT = Path(__file__).resolve().parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from backend.kpi_engine import ComputedKPI, RawFinancialYear, compute_all_kpis  # noqa: E402

# ---------------------------------------------------------------------------
# Compliance constants (exact wording & blocklist from rules/compliance.md)
# ---------------------------------------------------------------------------

MANDATORY_DISCLAIMER = (
    "For educational and informational purposes only. Compiled strictly from "
    "publicly accessible SEBI, DRHP, RHP, and stock exchange filings. This "
    "platform does not offer investment advice, research reports, or securities "
    "recommendations. The creator is not a SEBI-registered Research Analyst (RA) "
    "or Investment Adviser (IA)."
)

PROHIBITED_TERMS: List[str] = [
    "buy now",
    "strong buy",
    "must buy",
    "accumulate",
    "sell now",
    "avoid this ipo",
    "apply for listing gains",
    "do not apply",
    "multibagger",
    "multi-bagger",
    "sure-shot",
    "guaranteed return",
    "guaranteed listing gain",
    "risk-free return",
    "target price",
    "expected listing price",
    "fair value target",
    "explosive upside",
    "gmp",
    "grey market premium",
]

# ---------------------------------------------------------------------------
# Pydantic output schemas (strict source_page citations on every item)
# ---------------------------------------------------------------------------


class CitedDisclosure(BaseModel):
    """A single factual disclosure excerpt with a mandatory filing citation."""

    title: str
    detail: str
    source_page: str = Field(..., description="Filing reference, e.g., 'DRHP p. 42'")


class ExtractedFilingData(BaseModel):
    """Structured output produced by the Filing Extractor Agent."""

    company_name: str
    ticker_or_status: str = Field(
        ..., description="e.g., 'DRHP Draft', 'RHP Filed', or 'NSE:SYMBOL'"
    )
    sector: str
    filing_type: str = Field(..., description="e.g., 'DRHP', 'RHP', or 'Annual Report'")
    filing_url: Optional[str] = None
    raw_financials: List[RawFinancialYear] = Field(
        ..., description="Chronologically ordered raw financial years (oldest first)."
    )
    top_risk_factors: List[CitedDisclosure] = Field(
        ..., max_items=3, description="Top 3 documented risk factors from the filing."
    )
    objects_of_the_issue: List[CitedDisclosure] = Field(
        default_factory=list,
        description="Stated uses of issue proceeds (if applicable to DRHP/RHP).",
    )


class ComplianceReviewOutput(BaseModel):
    """Structured output produced by the Compliance Gatekeeper Agent."""

    top_risk_factors: List[CitedDisclosure]
    objects_of_the_issue: List[CitedDisclosure]
    executive_summary: str
    rewritten_count: int = 0
    compliance_notes: List[str] = Field(default_factory=list)


class PipelineOutputPayload(BaseModel):
    """Final verified JSON payload ready for Supabase, Next.js UI, and downstream tools."""

    company_name: str
    ticker_or_status: str
    sector: str
    filing_type: str
    filing_url: Optional[str] = None
    executive_summary: str
    raw_financials: List[RawFinancialYear]
    computed_kpis: List[ComputedKPI]
    top_risk_factors: List[CitedDisclosure]
    objects_of_the_issue: List[CitedDisclosure]
    compliance_verified: bool
    compliance_notes: List[str] = Field(default_factory=list)
    disclaimer: str = MANDATORY_DISCLAIMER


# ---------------------------------------------------------------------------
# Serialization helper (Pydantic v1 & v2 compatible)
# ---------------------------------------------------------------------------


def _model_to_dict(model: BaseModel) -> Dict[str, Any]:
    if hasattr(model, "model_dump"):
        return model.model_dump()  # type: ignore[attr-defined]
    return model.dict()


def _schema_json(model_cls: Any) -> str:
    if hasattr(model_cls, "model_json_schema"):
        return json.dumps(model_cls.model_json_schema(), indent=2)
    return model_cls.schema_json(indent=2)


def _parse_json_from_llm(raw_text: str) -> Dict[str, Any]:
    """Strip optional markdown code fences and parse JSON from an LLM response."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(.*?)\s*```", cleaned, flags=re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    return json.loads(cleaned)


# ---------------------------------------------------------------------------
# 1. PDF parser helper (pdfplumber with [PAGE N] tags + tables)
# ---------------------------------------------------------------------------


def _format_table_as_markdown(table: Sequence[Sequence[Optional[str]]]) -> str:
    rows: List[str] = []
    for row in table:
        cells = [
            (cell or "").replace("\n", " ").strip()
            for cell in row
        ]
        if any(cells):
            rows.append("| " + " | ".join(cells) + " |")
    return "\n".join(rows)


def extract_pdf_pages(
    pdf_path: Path,
    max_pages: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """Extract text and tables per page while preserving `[PAGE N]` tags."""
    try:
        import pdfplumber  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "pdfplumber is required for PDF parsing. Install backend/requirements.txt."
        ) from exc

    if not pdf_path.exists():
        raise FileNotFoundError(f"PDF file not found: {pdf_path}")

    pages: List[Dict[str, Any]] = []
    with pdfplumber.open(str(pdf_path)) as pdf:
        total = len(pdf.pages)
        limit = min(total, max_pages) if max_pages else total
        for idx in range(limit):
            page_num = idx + 1
            page = pdf.pages[idx]
            text = (page.extract_text() or "").strip()
            tables = page.extract_tables() or []

            table_blocks: List[str] = []
            for t_idx, table in enumerate(tables, start=1):
                formatted = _format_table_as_markdown(table)
                if formatted:
                    table_blocks.append(f"[TABLE {t_idx} ON PAGE {page_num}]\n{formatted}")

            combined_parts = [f"[PAGE {page_num}]"]
            if text:
                combined_parts.append(text)
            if table_blocks:
                combined_parts.append("\n\n".join(table_blocks))

            pages.append(
                {
                    "page_number": page_num,
                    "text": "\n\n".join(combined_parts),
                    "table_count": len(table_blocks),
                }
            )
    return pages


def chunk_tagged_pages(
    pages: Sequence[Dict[str, Any]],
    max_chars: int = 18000,
) -> List[str]:
    """Group `[PAGE N]`-tagged page blocks into LLM-sized chunks without splitting a page."""
    chunks: List[str] = []
    current_parts: List[str] = []
    current_len = 0

    for page in pages:
        block = page["text"]
        if current_parts and current_len + len(block) > max_chars:
            chunks.append("\n\n---\n\n".join(current_parts))
            current_parts = []
            current_len = 0
        current_parts.append(block)
        current_len += len(block)

    if current_parts:
        chunks.append("\n\n---\n\n".join(current_parts))
    return chunks


# ---------------------------------------------------------------------------
# Deterministic compliance blocklist guardrail (mirrors rules/compliance.md)
# ---------------------------------------------------------------------------


def find_prohibited_terms(text: str) -> List[str]:
    """Return any prohibited advisory/promotional phrases found (case-insensitive)."""
    lowered = text.lower()
    hits: List[str] = []
    for term in PROHIBITED_TERMS:
        pattern = r"\b" + re.escape(term) + r"\b"
        if re.search(pattern, lowered):
            hits.append(term)
    return hits


def validate_payload_compliance(payload: PipelineOutputPayload) -> List[str]:
    """Scan all narrative text fields in a payload against the prohibited blocklist."""
    texts: List[str] = [payload.executive_summary]
    for item in payload.top_risk_factors:
        texts.extend([item.title, item.detail])
    for item in payload.objects_of_the_issue:
        texts.extend([item.title, item.detail])

    found = set()
    for txt in texts:
        for hit in find_prohibited_terms(txt):
            found.add(hit)
    return sorted(found)


# ---------------------------------------------------------------------------
# 2. CrewAI multi-agent workflow (Filing Extractor + Compliance Gatekeeper)
# ---------------------------------------------------------------------------


def _build_gemini_llm(model_name: str = "gemini/gemini-2.0-flash"):
    """Instantiate a CrewAI LLM configured for Gemini Flash via GEMINI_API_KEY."""
    try:
        from dotenv import load_dotenv  # type: ignore

        load_dotenv()
    except ImportError:
        pass

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not set. Add it to .env or run with --mock."
        )

    from crewai import LLM  # type: ignore

    return LLM(model=model_name, api_key=api_key, temperature=0.0)


def run_crewai_pipeline(
    tagged_chunks: Sequence[str],
    filing_type: str = "DRHP",
    model_name: str = "gemini/gemini-2.0-flash",
) -> tuple:
    """Run Filing Extractor Agent and Compliance Gatekeeper Agent via CrewAI."""
    try:
        from crewai import Agent, Crew, Process, Task  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "crewai is required for live extraction. Install backend/requirements.txt "
            "or run with --mock."
        ) from exc

    llm = _build_gemini_llm(model_name=model_name)

    # Combine relevant chunks up to a safe prompt budget for free-tier Gemini Flash
    excerpt = "\n\n---\n\n".join(tagged_chunks[:6])

    extractor_agent = Agent(
        role="Filing Extractor Agent",
        goal=(
            "Extract strictly raw audited financial line items, top 3 risk factors, "
            "and Objects of the Issue from DRHP/RHP/Annual Report text with exact "
            "source_page citations. Never calculate financial ratios or CAGRs."
        ),
        backstory=(
            "You are a meticulous Indian equity filing parser. You read [PAGE N] "
            "markers carefully, normalize aggregate monetary items to INR Crores "
            "(leaving share_price and diluted_eps in INR per share, and capex as a "
            "positive outflow), return null when a figure is missing, and cite "
            "every single item with its exact page number (e.g., 'DRHP p. 204')."
        ),
        llm=llm,
        verbose=False,
        allow_delegation=False,
    )

    compliance_agent = Agent(
        role="Compliance Gatekeeper Agent",
        goal=(
            "Ensure every narrative sentence strictly adheres to India/SEBI "
            "non-advisory educational standards by removing prohibited terms and "
            "rewriting subjective phrasing into neutral, factual statements."
        ),
        backstory=(
            "You are a strict compliance reviewer enforcing rules/compliance.md. "
            "You preserve all factual numbers and source_page citations while "
            "eliminating promotional, predictive, or recommendation language."
        ),
        llm=llm,
        verbose=False,
        allow_delegation=False,
    )

    extraction_task = Task(
        description=(
            f"Analyze the following {filing_type} excerpt containing [PAGE N] tags.\n"
            "Extract:\n"
            "1. company_name, ticker_or_status, sector, filing_type\n"
            "2. raw_financials (oldest fiscal year first; raw figures ONLY, NO ratios)\n"
            "3. top_risk_factors (strictly top 3, each with source_page)\n"
            "4. objects_of_the_issue (each with source_page)\n\n"
            "Return ONLY valid JSON matching this schema:\n"
            f"{_schema_json(ExtractedFilingData)}\n\n"
            "FILING EXCERPT:\n"
            f"{excerpt}"
        ),
        expected_output="Valid JSON strictly matching ExtractedFilingData.",
        agent=extractor_agent,
    )

    extraction_crew = Crew(
        agents=[extractor_agent],
        tasks=[extraction_task],
        process=Process.sequential,
        verbose=False,
    )
    extraction_raw = str(extraction_crew.kickoff())
    extracted = ExtractedFilingData(**_parse_json_from_llm(extraction_raw))

    compliance_task = Task(
        description=(
            "Review the extracted risk factors and Objects of the Issue below, and "
            "draft a concise, neutral 2-3 sentence executive_summary citing the filing "
            "pages. Check ALL narrative text against this prohibited blocklist:\n"
            f"{', '.join(PROHIBITED_TERMS)}\n\n"
            "Rewrite any subjective, promotional, predictive, or advisory wording "
            "into neutral, factual statements. Do NOT alter any numbers or source_page "
            "citations. Do NOT calculate financial ratios.\n\n"
            "Return ONLY valid JSON matching this schema:\n"
            f"{_schema_json(ComplianceReviewOutput)}\n\n"
            "INPUT NARRATIVE JSON:\n"
            f"{json.dumps({'company_name': extracted.company_name, 'sector': extracted.sector, 'top_risk_factors': [_model_to_dict(r) for r in extracted.top_risk_factors], 'objects_of_the_issue': [_model_to_dict(o) for o in extracted.objects_of_the_issue]}, indent=2)}"
        ),
        expected_output="Valid JSON strictly matching ComplianceReviewOutput.",
        agent=compliance_agent,
    )

    compliance_crew = Crew(
        agents=[compliance_agent],
        tasks=[compliance_task],
        process=Process.sequential,
        verbose=False,
    )
    compliance_raw = str(compliance_crew.kickoff())
    reviewed = ComplianceReviewOutput(**_parse_json_from_llm(compliance_raw))

    return extracted, reviewed


# ---------------------------------------------------------------------------
# Mock data builder (--mock mode: zero PDF / zero API key needed)
# ---------------------------------------------------------------------------


def build_mock_payload() -> PipelineOutputPayload:
    """Generate a realistic, fully compliant sample payload with deterministic KPIs."""
    raw_financials = [
        RawFinancialYear(
            fiscal_year="FY23",
            revenue=840.0,
            ebitda=142.8,
            ebit=118.0,
            pat=76.0,
            total_debt=165.0,
            equity=420.0,
            tangible_net_worth=405.0,
            cash_and_equivalents=62.0,
            total_assets=780.0,
            current_liabilities=170.0,
            gross_interest_expense=17.5,
            ocf=92.0,
            capex=44.0,
            accounts_receivable=98.0,
            market_cap=None,
            share_price=None,
            diluted_eps=7.6,
            source_page="DRHP p. 196",
        ),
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
            market_cap=None,
            share_price=None,
            diluted_eps=10.0,
            source_page="DRHP p. 199",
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
            market_cap=None,
            share_price=None,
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

    computed = compute_all_kpis(raw_financials, sector="Specialty Manufacturing")

    payload = PipelineOutputPayload(
        company_name="Aether Precision Components Ltd (Mock Sample)",
        ticker_or_status="DRHP Draft",
        sector="Specialty Manufacturing",
        filing_type="DRHP",
        filing_url=None,
        executive_summary=(
            "Reported revenue increased from ₹840.00 Cr in FY23 (DRHP p. 196) to "
            "₹1,440.00 Cr in FY26 (DRHP p. 204), while reported PAT moved from "
            "₹76.00 Cr to ₹169.00 Cr over the same period. Key documented disclosures "
            "include customer concentration among the top five OEMs and raw material "
            "price sensitivity."
        ),
        raw_financials=raw_financials,
        computed_kpis=computed,
        top_risk_factors=[
            CitedDisclosure(
                title="Customer Concentration",
                detail=(
                    "The top five automotive and industrial customers accounted for "
                    "61.4% of restated revenue in FY26; any reduction in order volumes "
                    "could affect revenue stability."
                ),
                source_page="DRHP p. 34",
            ),
            CitedDisclosure(
                title="Raw Material Price Volatility",
                detail=(
                    "Specialty steel and alloy inputs represented 54.2% of total "
                    "expenses in FY26, with limited long-term fixed-price supplier "
                    "contracts."
                ),
                source_page="DRHP p. 39",
            ),
            CitedDisclosure(
                title="Working Capital & Capacity Ramp Risk",
                detail=(
                    "Delays in commissioning the proposed Pune machining unit could "
                    "postpone planned capacity additions and extend payback timelines."
                ),
                source_page="DRHP p. 45",
            ),
        ],
        objects_of_the_issue=[
            CitedDisclosure(
                title="Capital Expenditure for New Facility",
                detail=(
                    "Funding machinery and civil works for the new precision machining "
                    "plant in Pune (₹185.00 Cr from fresh issue proceeds)."
                ),
                source_page="DRHP p. 102",
            ),
            CitedDisclosure(
                title="Debt Repayment / Prepayment",
                detail=(
                    "Partial prepayment of outstanding term loan facilities availed by "
                    "the company (₹65.00 Cr)."
                ),
                source_page="DRHP p. 105",
            ),
            CitedDisclosure(
                title="General Corporate Purposes",
                detail=(
                    "Working capital and general corporate requirements capped at "
                    "applicable SEBI ICDR limits."
                ),
                source_page="DRHP p. 107",
            ),
        ],
        compliance_verified=True,
        compliance_notes=[
            "Mock sample passed deterministic prohibited-terms check (0 hits)."
        ],
    )

    hits = validate_payload_compliance(payload)
    if hits:
        raise ValueError(f"Compliance guardrail failed on mock payload: {hits}")
    return payload


# ---------------------------------------------------------------------------
# CLI entrypoint
# ---------------------------------------------------------------------------


def write_payload(payload: PipelineOutputPayload, out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8") as fh:
        json.dump(_model_to_dict(payload), fh, indent=2, ensure_ascii=False)


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Stock & IPO Filing KPI Pipeline (DRHP/RHP/Annual Report -> JSON)"
    )
    parser.add_argument(
        "--pdf",
        type=str,
        default=None,
        help="Path to input DRHP/RHP/Annual Report PDF file.",
    )
    parser.add_argument(
        "--out",
        type=str,
        default="data/sample_output.json",
        help="Output JSON path (default: data/sample_output.json).",
    )
    parser.add_argument(
        "--filing-type",
        type=str,
        default="DRHP",
        help="Filing type label (DRHP, RHP, Annual Report).",
    )
    parser.add_argument(
        "--max-pages",
        type=int,
        default=None,
        help="Optional cap on PDF pages to parse in dry-run mode.",
    )
    parser.add_argument(
        "--model",
        type=str,
        default="gemini/gemini-2.0-flash",
        help="CrewAI/LiteLLM Gemini Flash model identifier.",
    )
    parser.add_argument(
        "--mock",
        action="store_true",
        help="Generate a realistic sample output JSON without a PDF or API key.",
    )
    args = parser.parse_args(argv)

    out_path = Path(args.out)

    if args.mock:
        payload = build_mock_payload()
        write_payload(payload, out_path)
        print(
            f"[MOCK] Wrote {len(payload.computed_kpis)} deterministic KPIs to {out_path}"
        )
        return 0

    if not args.pdf:
        parser.error("Provide --pdf path/to/sample.pdf or use --mock.")

    pages = extract_pdf_pages(Path(args.pdf), max_pages=args.max_pages)
    chunks = chunk_tagged_pages(pages)
    print(f"[PARSE] Extracted {len(pages)} page(s) into {len(chunks)} chunk(s).")

    extracted, reviewed = run_crewai_pipeline(
        tagged_chunks=chunks,
        filing_type=args.filing_type,
        model_name=args.model,
    )

    # All derived ratios and CAGRs are computed strictly in pure Python
    computed_kpis = compute_all_kpis(
        extracted.raw_financials, sector=extracted.sector
    )

    payload = PipelineOutputPayload(
        company_name=extracted.company_name,
        ticker_or_status=extracted.ticker_or_status,
        sector=extracted.sector,
        filing_type=extracted.filing_type,
        filing_url=extracted.filing_url,
        executive_summary=reviewed.executive_summary,
        raw_financials=extracted.raw_financials,
        computed_kpis=computed_kpis,
        top_risk_factors=reviewed.top_risk_factors,
        objects_of_the_issue=reviewed.objects_of_the_issue,
        compliance_verified=False,
        compliance_notes=reviewed.compliance_notes,
    )

    # Hard deterministic gate mirroring rules/compliance.md
    hits = validate_payload_compliance(payload)
    if hits:
        raise RuntimeError(
            f"Compliance gatekeeper halted write: prohibited terms remain: {hits}"
        )
    payload.compliance_verified = True

    write_payload(payload, out_path)
    print(f"[OK] Wrote verified KPI payload to {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
