"""Fetch upcoming/open/listed Indian IPO metadata and official subscription multiples.

Data sources (tried in order):
  1. `IPO_FEED_URL` env var (optional configurable JSON endpoint)
  2. `https://stock.indianapi.in/ipo` (when `INDIAN_API_KEY` is set)
  3. Optional one-time `--import-csv path/to/past_ipos.csv` for backfilling 2+ years
     of NSE / Chittorgarh mainboard IPO exports safely.

Guarantees:
  - Graceful fallback to cached `web/data/ipos.json` if keys are missing,
    rate-limited (HTTP 429), or unreachable.
  - Non-destructive merge: never wipes existing `slug`, `ticker`, `filing_url`,
    or verified `current_price` fields.
  - Strict compliance check using `find_prohibited_terms()` from `backend.pipeline`
    ensuring zero prohibited terms (including GMP / grey market premium) are written.
  - Supports `--dry-run`.

Usage:
    python backend/data_sync/fetch_ipos.py
    python backend/data_sync/fetch_ipos.py --dry-run
    python backend/data_sync/fetch_ipos.py --import-csv data/past_mainboard_ipos.csv
"""

import argparse
import csv
import json
import os
import re
import sys
from datetime import date, datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

_REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from backend.pipeline import find_prohibited_terms  # noqa: E402

DEFAULT_IPOS_PATH = _REPO_ROOT / "web" / "data" / "ipos.json"
INDIAN_API_IPO_URL = "https://stock.indianapi.in/ipo"
REQUEST_TIMEOUT_SEC = 15

# Extra keys that must never appear in persisted IPO JSON payloads
_FORBIDDEN_KEY_FRAGMENTS = ("gmp", "grey_market", "greymarket")


def _load_dotenv_if_available() -> None:
    try:
        from dotenv import load_dotenv  # type: ignore

        load_dotenv(_REPO_ROOT / ".env")
    except ImportError:
        pass


def _get_requests():
    try:
        import requests  # type: ignore

        return requests
    except ImportError as exc:
        raise RuntimeError(
            "The 'requests' package is required. Run: pip install -r backend/requirements.txt"
        ) from exc


def _slugify(name: str) -> str:
    cleaned = name.lower()
    cleaned = re.sub(r"\b(limited|ltd\.?|ipo)\b", "", cleaned)
    cleaned = re.sub(r"[^a-z0-9]+", "-", cleaned).strip("-")
    return cleaned or "unnamed-ipo"


def _normalize_company_key(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", re.sub(r"\b(limited|ltd\.?|ipo)\b", "", name.lower()))


def _parse_float(raw: Any) -> Optional[float]:
    if raw is None or raw == "":
        return None
    if isinstance(raw, (int, float)):
        return round(float(raw), 2)
    text = str(raw).replace(",", "").replace("₹", "").replace("Rs.", "").replace("Cr", "")
    text = text.replace("Crores", "").replace("Crore", "").replace("x", "").replace("X", "").strip()
    if not text or text.lower() in ("na", "n/a", "tba", "-", "—", "null", "none"):
        return None
    try:
        return round(float(text), 2)
    except ValueError:
        return None


def _parse_int(raw: Any) -> Optional[int]:
    val = _parse_float(raw)
    return int(round(val)) if val is not None else None


def _parse_date(raw: Any) -> Optional[str]:
    """Normalize NSE/portal date strings (e.g., '22-Dec-26' or '2026-12-22') to ISO YYYY-MM-DD."""
    text = str(raw or "").strip()
    if not text or text.lower() in ("-", "—", "na", "n/a", "tba", "null", "none"):
        return None
    for fmt in ("%Y-%m-%d", "%d-%b-%y", "%d-%b-%Y", "%d-%B-%Y", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(text, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return text


def _parse_price_band(raw_band: Any) -> Tuple[Optional[float], Optional[float], Optional[str]]:
    """Parse strings like 'Rs.93 to Rs.98' or '₹100 - ₹105' into (floor, cap, label)."""
    text = str(raw_band or "").strip()
    if not text or text.lower() in ("-", "—", "na", "n/a", "tba", "null", "none"):
        return None, None, None
    nums = [float(n.replace(",", "")) for n in re.findall(r"\d+(?:,\d+)*(?:\.\d+)?", text)]
    if len(nums) >= 2:
        floor_p, cap_p = round(nums[0], 2), round(nums[-1], 2)
        label = f"₹{floor_p:,.0f} – ₹{cap_p:,.0f}" if (floor_p.is_integer() and cap_p.is_integer()) else f"₹{floor_p:,.2f} – ₹{cap_p:,.2f}"
        return floor_p, cap_p, label
    if len(nums) == 1:
        p = round(nums[0], 2)
        label = f"₹{p:,.0f}" if p.is_integer() else f"₹{p:,.2f}"
        return p, p, label
    return None, None, text


def _infer_status(
    raw_status: Any,
    open_date: Optional[str],
    close_date: Optional[str],
    listing_date: Optional[str],
) -> str:
    s = str(raw_status or "").strip().lower()
    if s:
        if "list" in s or "closed" in s:
            return "Listed"
        if "open" in s or "live" in s or "active" in s:
            return "Open"
        if "upcom" in s or "forthcom" in s or "draft" in s:
            return "Upcoming"

    today_iso = date.today().isoformat()
    if listing_date and listing_date <= today_iso:
        return "Listed"
    if open_date and close_date:
        if open_date <= today_iso <= close_date:
            return "Open"
        if open_date > today_iso:
            return "Upcoming"
        if close_date < today_iso:
            return "Listed"
    return "Upcoming"


def _normalize_status(raw_status: Any) -> str:
    return _infer_status(raw_status, None, None, None)


def _strip_forbidden_keys(obj: Dict[str, Any]) -> Dict[str, Any]:
    return {
        k: v
        for k, v in obj.items()
        if not any(frag in k.lower() for frag in _FORBIDDEN_KEY_FRAGMENTS)
    }


def _passes_compliance(record: Dict[str, Any]) -> bool:
    text_fields = [
        str(record.get("company_name") or ""),
        str(record.get("sector") or ""),
        str(record.get("note") or ""),
        str(record.get("issue_price_label") or ""),
    ]
    hits = find_prohibited_terms(" ".join(text_fields))
    if hits:
        print(
            f"[COMPLIANCE DROP] Skipping '{record.get('company_name')}' due to prohibited term(s): {hits}"
        )
        return False
    return True


def _normalize_remote_record(raw: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    raw = _strip_forbidden_keys(raw)
    company_name = str(
        raw.get("companyName") or raw.get("company_name") or raw.get("name") or ""
    ).strip()
    if not company_name:
        return None

    # Keep only mainboard Equity IPOs (skip SME, DEBT, InvIT, REIT)
    ipo_type = str(
        raw.get("security_type") or raw.get("ipoType") or raw.get("ipo_type") or raw.get("type") or ""
    ).strip().lower()
    if ipo_type and ipo_type not in ("equity", "mainboard", "mainboard ipo"):
        return None

    raw_symbol = str(raw.get("ticker") or raw.get("symbol") or "").strip().upper()
    ticker: Optional[str] = None
    if raw_symbol and raw_symbol not in ("-", "—", "NA", "N/A", "TBA"):
        ticker = raw_symbol if ":" in raw_symbol else f"{raw_symbol}:NSE"

    sub_raw = raw.get("subscription") if isinstance(raw.get("subscription"), dict) else {}
    floor_from_band, cap_from_band, label_from_band = _parse_price_band(
        raw.get("priceBand") or raw.get("issue_price_label")
    )
    cap_price = _parse_float(raw.get("capPrice") or raw.get("issue_price") or raw.get("max_price"))
    if cap_price is None:
        cap_price = cap_from_band
    floor_price = _parse_float(raw.get("floorPrice") or raw.get("min_price")) or floor_from_band

    price_label = label_from_band or ""
    if not price_label:
        if floor_price and cap_price and floor_price != cap_price:
            price_label = f"₹{floor_price:,.0f} – ₹{cap_price:,.0f}"
        elif cap_price:
            price_label = f"₹{cap_price:,.0f}"
        else:
            price_label = "Price Band TBA"

    open_date = _parse_date(raw.get("openDate") or raw.get("open_date"))
    close_date = _parse_date(raw.get("closeDate") or raw.get("close_date"))
    listing_date = _parse_date(raw.get("listingDate") or raw.get("listing_date"))
    status = _infer_status(raw.get("status"), open_date, close_date, listing_date)

    issue_desc = str(raw.get("issue_desc") or "").strip()
    default_note = (
        f"{issue_desc} · NSE Mainboard IPO." if issue_desc else "Synced from IPO data feed."
    )

    record: Dict[str, Any] = {
        "slug": str(raw.get("slug") or _slugify(company_name)).strip(),
        "company_name": company_name,
        "ticker": ticker,
        "sector": str(raw.get("sector") or "Mainboard Equity").strip(),
        "filing_type": str(raw.get("filing_type") or "RHP").strip(),
        "status": status,
        "issue_price_label": price_label,
        "issue_price": cap_price,
        "current_price": _parse_float(raw.get("current_price") or raw.get("currentPrice")),
        "price_source": raw.get("price_source"),
        "price_updated_at": raw.get("price_updated_at"),
        "lot_size": _parse_int(raw.get("lotSize") or raw.get("lot_size")),
        "issue_size_cr": _parse_float(raw.get("issueSize") or raw.get("issue_size_cr")) or 0.0,
        "open_date": open_date,
        "close_date": close_date,
        "listing_date": listing_date,
        "filing_url": raw.get("filing_url") or raw.get("rhp_url") or None,
        "subscription": {
            "qib": _parse_float(sub_raw.get("qib") or raw.get("qib")),
            "nii": _parse_float(sub_raw.get("nii") or raw.get("nii") or raw.get("hni")),
            "retail": _parse_float(sub_raw.get("retail") or raw.get("retail") or raw.get("rii")),
            "total": _parse_float(sub_raw.get("total") or raw.get("total")),
        },
        "note": str(raw.get("note") or default_note).strip(),
    }

    return record if _passes_compliance(record) else None


def merge_ipo_records(
    existing: List[Dict[str, Any]],
    incoming: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """Non-destructively merge incoming records into existing list.

    Preserves existing `slug`, `ticker`, `filing_url`, verified `current_price`,
    and non-null local metadata whenever incoming fields are missing/null.
    """
    merged: List[Dict[str, Any]] = [dict(item) for item in existing]
    by_slug: Dict[str, int] = {}
    by_ticker: Dict[str, int] = {}
    by_name: Dict[str, int] = {}

    for idx, item in enumerate(merged):
        if item.get("slug"):
            by_slug[str(item["slug"]).lower()] = idx
        if item.get("ticker"):
            by_ticker[str(item["ticker"]).upper()] = idx
        if item.get("company_name"):
            by_name[_normalize_company_key(str(item["company_name"]))] = idx

    for inc in incoming:
        slug_key = str(inc.get("slug") or "").lower()
        ticker_key = str(inc.get("ticker") or "").upper()
        name_key = _normalize_company_key(str(inc.get("company_name") or ""))

        match_idx: Optional[int] = None
        if slug_key and slug_key in by_slug:
            match_idx = by_slug[slug_key]
        elif ticker_key and ticker_key in by_ticker:
            match_idx = by_ticker[ticker_key]
        elif name_key and name_key in by_name:
            match_idx = by_name[name_key]

        if match_idx is None:
            new_idx = len(merged)
            merged.append(inc)
            by_slug[slug_key] = new_idx
            if ticker_key:
                by_ticker[ticker_key] = new_idx
            if name_key:
                by_name[name_key] = new_idx
            continue

        target = merged[match_idx]
        # Update non-null scalar fields while protecting verified local fields
        protected = {"slug", "ticker", "filing_url", "current_price", "price_source", "price_updated_at"}
        for key, value in inc.items():
            if key == "subscription" and isinstance(value, dict):
                old_sub = target.get("subscription") if isinstance(target.get("subscription"), dict) else {}
                target["subscription"] = {
                    sub_k: (value.get(sub_k) if value.get(sub_k) is not None else old_sub.get(sub_k))
                    for sub_k in ("qib", "nii", "retail", "total")
                }
                continue
            if key in protected:
                # Only populate protected field if currently empty/null
                if not target.get(key) and value not in (None, ""):
                    target[key] = value
                continue
            if key == "issue_size_cr" and (value is None or value == 0) and target.get("issue_size_cr"):
                continue
            if key == "note" and target.get("note"):
                continue
            if value not in (None, ""):
                target[key] = value

    # Sort newest first: Open -> Upcoming -> Listed, then latest date descending
    status_rank = {"Open": 0, "Upcoming": 1, "Listed": 2}
    merged.sort(
        key=lambda item: (
            status_rank.get(str(item.get("status") or ""), 3),
            -(int(str(item.get("open_date") or item.get("listing_date") or "0000-00-00").replace("-", "")[:8] or "0")),
        )
    )
    return merged


def fetch_from_feed(
    requests_mod: Any,
    feed_url: Optional[str],
    indian_api_key: Optional[str],
) -> List[Dict[str, Any]]:
    raw_items: List[Dict[str, Any]] = []

    if feed_url:
        resp = requests_mod.get(feed_url, timeout=REQUEST_TIMEOUT_SEC)
        if resp.status_code == 200:
            data = resp.json()
            items = data if isinstance(data, list) else data.get("ipos") or data.get("data") or []
            if isinstance(items, list):
                raw_items.extend(x for x in items if isinstance(x, dict))
                print(f"[FEED] Fetched {len(raw_items)} IPO record(s) from IPO_FEED_URL.")
                return raw_items
        print(f"[WARN] IPO_FEED_URL returned HTTP {resp.status_code}; trying Indian API fallback.")

    if indian_api_key:
        headers = {"x-api-key": indian_api_key}
        resp = requests_mod.get(INDIAN_API_IPO_URL, headers=headers, timeout=REQUEST_TIMEOUT_SEC)
        if resp.status_code == 429:
            print("[WARN] Indian API rate limit hit on /ipo; keeping cached ipos.json.")
            return []
        if resp.status_code != 200:
            print(f"[WARN] Indian API /ipo returned HTTP {resp.status_code}; keeping cached ipos.json.")
            return []
        data = resp.json()
        if isinstance(data, list):
            raw_items = [x for x in data if isinstance(x, dict)]
        elif isinstance(data, dict):
            # Some responses group IPOs under keys like upcoming/open/listed
            for bucket in ("upcoming", "open", "listed", "active", "data", "ipos"):
                val = data.get(bucket)
                if isinstance(val, list):
                    raw_items.extend(x for x in val if isinstance(x, dict))
        print(f"[FEED] Fetched {len(raw_items)} IPO record(s) from indianapi.in/ipo.")

    return raw_items


def load_from_csv(csv_path: Path) -> List[Dict[str, Any]]:
    """Import a verified historical mainboard IPO CSV export (e.g., 2-year NSE/Chittorgarh list)."""
    if not csv_path.exists():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")

    rows: List[Dict[str, Any]] = []
    with csv_path.open("r", encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            rows.append(dict(row))
    print(f"[CSV] Loaded {len(rows)} row(s) from {csv_path}.")
    return rows


def sync_ipos(
    ipos_path: Path = DEFAULT_IPOS_PATH,
    import_csv: Optional[Path] = None,
    dry_run: bool = False,
) -> int:
    _load_dotenv_if_available()

    existing: List[Dict[str, Any]] = []
    if ipos_path.exists():
        with ipos_path.open("r", encoding="utf-8") as fh:
            existing = json.load(fh)

    raw_incoming: List[Dict[str, Any]] = []
    if import_csv is not None:
        raw_incoming = load_from_csv(import_csv)
    else:
        feed_url = os.getenv("IPO_FEED_URL", "").strip() or None
        indian_api_key = os.getenv("INDIAN_API_KEY", "").strip() or None
        if not feed_url and not indian_api_key:
            print(
                "[FALLBACK] Neither IPO_FEED_URL nor INDIAN_API_KEY is set. "
                f"Keeping cached {ipos_path}."
            )
            return 0
        requests_mod = _get_requests()
        try:
            raw_incoming = fetch_from_feed(
                requests_mod=requests_mod,
                feed_url=feed_url,
                indian_api_key=indian_api_key,
            )
        except Exception as exc:  # pragma: no cover - defensive network guard
            print(f"[WARN] IPO feed fetch failed: {exc}. Keeping cached {ipos_path}.")
            return 0

    normalized: List[Dict[str, Any]] = []
    for raw in raw_incoming:
        rec = _normalize_remote_record(raw)
        if rec is not None:
            normalized.append(rec)

    if not normalized:
        print(f"[CACHE] No valid mainboard IPO records to merge; keeping cached {ipos_path}.")
        return 0

    merged = merge_ipo_records(existing, normalized)

    if dry_run:
        print(
            f"[DRY-RUN] Would merge {len(normalized)} compliant record(s) "
            f"({len(existing)} -> {len(merged)} total) into {ipos_path}."
        )
        return 0

    ipos_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = ipos_path.with_suffix(".json.tmp")
    with tmp_path.open("w", encoding="utf-8") as fh:
        json.dump(merged, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    tmp_path.replace(ipos_path)
    print(f"[DONE] Merged {len(normalized)} record(s); saved {len(merged)} IPO(s) to {ipos_path}.")
    return 0


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Sync Indian mainboard IPO metadata & subscription multiples into web/data/ipos.json."
    )
    parser.add_argument(
        "--ipos-path",
        type=str,
        default=str(DEFAULT_IPOS_PATH),
        help="Path to ipos.json (default: web/data/ipos.json).",
    )
    parser.add_argument(
        "--import-csv",
        type=str,
        default=None,
        help="Optional CSV export of past mainboard IPOs (for 2-year backfill).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Fetch/parse and check compliance without overwriting ipos.json.",
    )
    args = parser.parse_args(argv)
    return sync_ipos(
        ipos_path=Path(args.ipos_path),
        import_csv=Path(args.import_csv) if args.import_csv else None,
        dry_run=args.dry_run,
    )


if __name__ == "__main__":
    raise SystemExit(main())
