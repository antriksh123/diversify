"""Fetch current/EOD prices for listed IPO tickers and update web/data/ipos.json.

Supports:
  1. Twelve Data API (`TWELVE_DATA_API_KEY`) — e.g., symbol='RELIANCE:NSE'
  2. Indian Stock Market API (`INDIAN_API_KEY`) — fallback provider

Gracefully falls back to cached values in `web/data/ipos.json` if API keys are
missing, rate-limited (HTTP 429), or unreachable.

Usage:
    python backend/data_sync/fetch_market_data.py
    python backend/data_sync/fetch_market_data.py --dry-run
"""

import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

_REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

DEFAULT_IPOS_PATH = _REPO_ROOT / "web" / "data" / "ipos.json"
REQUEST_TIMEOUT_SEC = 12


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


def fetch_price_twelve_data(
    symbol: str,
    api_key: str,
    requests_mod: Any,
) -> Optional[float]:
    """Fetch latest/EOD price from Twelve Data `/price` endpoint."""
    url = "https://api.twelvedata.com/price"
    params = {"symbol": symbol, "apikey": api_key}
    resp = requests_mod.get(url, params=params, timeout=REQUEST_TIMEOUT_SEC)
    if resp.status_code == 429:
        print(f"[WARN] Twelve Data rate limit hit for {symbol}; keeping cached price.")
        return None
    if resp.status_code != 200:
        print(f"[WARN] Twelve Data HTTP {resp.status_code} for {symbol}.")
        return None

    data = resp.json()
    if isinstance(data, dict) and data.get("status") == "error":
        print(f"[WARN] Twelve Data error for {symbol}: {data.get('message')}")
        return None

    raw_price = data.get("price") if isinstance(data, dict) else None
    if raw_price is None:
        return None
    try:
        price = float(raw_price)
        return round(price, 2) if price > 0 else None
    except (TypeError, ValueError):
        return None


def fetch_price_indian_api(
    symbol_or_name: str,
    api_key: str,
    requests_mod: Any,
) -> Optional[float]:
    """Fetch latest NSE/BSE price from Indian Stock Market API."""
    url = "https://stock.indianapi.in/stock"
    # Strip exchange suffix like ':NSE' if present for name lookup
    clean_name = symbol_or_name.split(":")[0].strip()
    headers = {"x-api-key": api_key}
    params = {"name": clean_name}
    resp = requests_mod.get(
        url, headers=headers, params=params, timeout=REQUEST_TIMEOUT_SEC
    )
    if resp.status_code == 429:
        print(f"[WARN] Indian API rate limit hit for {clean_name}; keeping cached price.")
        return None
    if resp.status_code != 200:
        print(f"[WARN] Indian API HTTP {resp.status_code} for {clean_name}.")
        return None

    data = resp.json()
    current_price = data.get("currentPrice") if isinstance(data, dict) else None
    raw_price: Any = None
    if isinstance(current_price, dict):
        raw_price = current_price.get("NSE") or current_price.get("BSE")
    elif isinstance(current_price, (int, float, str)):
        raw_price = current_price

    if raw_price is None:
        return None
    try:
        price = float(str(raw_price).replace(",", "").strip())
        return round(price, 2) if price > 0 else None
    except (TypeError, ValueError):
        return None


def fetch_ticker_price(
    ipo: Dict[str, Any],
    twelve_data_key: Optional[str],
    indian_api_key: Optional[str],
    requests_mod: Any,
) -> Tuple[Optional[float], Optional[str]]:
    """Resolve price using Indian API first (best NSE/BSE coverage), then Twelve Data fallback."""
    ticker = ipo.get("ticker") or ipo.get("symbol")
    lookup_key = str(ticker).strip() if ticker else str(ipo.get("company_name", "")).strip()
    if not lookup_key:
        return None, None

    if indian_api_key:
        price = fetch_price_indian_api(lookup_key, indian_api_key, requests_mod)
        if price is not None:
            return price, "indian_api"

    if twelve_data_key and ticker:
        price = fetch_price_twelve_data(lookup_key, twelve_data_key, requests_mod)
        if price is not None:
            return price, "twelve_data"

    return None, None


def sync_market_data(
    ipos_path: Path = DEFAULT_IPOS_PATH,
    dry_run: bool = False,
    max_tickers: int = 40,
    delay_sec: float = 0.0,
) -> int:
    _load_dotenv_if_available()

    if not ipos_path.exists():
        print(f"[ERROR] File not found: {ipos_path}")
        return 1

    with ipos_path.open("r", encoding="utf-8") as fh:
        ipos: List[Dict[str, Any]] = json.load(fh)

    twelve_data_key = os.getenv("TWELVE_DATA_API_KEY", "").strip() or None
    indian_api_key = os.getenv("INDIAN_API_KEY", "").strip() or None

    if not twelve_data_key and not indian_api_key:
        print(
            "[FALLBACK] Neither TWELVE_DATA_API_KEY nor INDIAN_API_KEY is set. "
            f"Keeping cached prices in {ipos_path}."
        )
        return 0

    requests_mod = _get_requests()
    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
    updated_count = 0

    # Prioritize the most recently listed IPOs so free-tier API quotas are never exceeded
    listed_indices = [
        idx for idx, ipo in enumerate(ipos) if str(ipo.get("status", "")).lower() == "listed"
    ]
    listed_indices.sort(
        key=lambda i: str(ipos[i].get("listing_date") or ""),
        reverse=True,
    )
    target_indices = listed_indices[: max(0, max_tickers)]
    if len(listed_indices) > len(target_indices):
        print(
            f"[QUOTA GUARD] Limiting live price sync to {len(target_indices)} most recently "
            f"listed IPO(s) out of {len(listed_indices)} total."
        )

    for call_num, idx in enumerate(target_indices):
        ipo = ipos[idx]
        if call_num > 0 and delay_sec > 0:
            time.sleep(delay_sec)

        try:
            price, provider = fetch_ticker_price(
                ipo,
                twelve_data_key=twelve_data_key,
                indian_api_key=indian_api_key,
                requests_mod=requests_mod,
            )
        except Exception as exc:  # pragma: no cover - defensive network guard
            print(
                f"[WARN] Price fetch failed for {ipo.get('company_name')}: {exc}. "
                "Keeping cached value."
            )
            continue

        if price is None:
            print(
                f"[CACHE] Kept cached price for {ipo.get('company_name')} "
                f"(current_price={ipo.get('current_price')})."
            )
            continue

        ipo["current_price"] = price
        ipo["price_source"] = provider
        ipo["price_updated_at"] = now_iso
        updated_count += 1
        print(
            f"[OK] {ipo.get('company_name')}: updated current_price=₹{price:.2f} via {provider}"
        )

    if dry_run:
        print(f"[DRY-RUN] Would update {updated_count} listed IPO record(s).")
        return 0

    if updated_count > 0:
        tmp_path = ipos_path.with_suffix(".json.tmp")
        with tmp_path.open("w", encoding="utf-8") as fh:
            json.dump(ipos, fh, indent=2, ensure_ascii=False)
            fh.write("\n")
        tmp_path.replace(ipos_path)
        print(f"[DONE] Saved {updated_count} updated price(s) to {ipos_path}.")
    else:
        print(f"[DONE] No live prices updated; cached {ipos_path} left unchanged.")

    return 0


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Sync current/EOD prices for listed IPOs into web/data/ipos.json."
    )
    parser.add_argument(
        "--ipos-path",
        type=str,
        default=str(DEFAULT_IPOS_PATH),
        help="Path to ipos.json file (default: web/data/ipos.json).",
    )
    parser.add_argument(
        "--max-tickers",
        type=int,
        default=40,
        help="Max most-recently-listed IPOs to poll per run (free-tier quota guard).",
    )
    parser.add_argument(
        "--delay-sec",
        type=float,
        default=0.0,
        help="Optional pause between API requests (e.g., 8.0 for Twelve Data 8 req/min free tier).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Fetch prices without overwriting ipos.json.",
    )
    args = parser.parse_args(argv)
    return sync_market_data(
        ipos_path=Path(args.ipos_path),
        dry_run=args.dry_run,
        max_tickers=args.max_tickers,
        delay_sec=args.delay_sec,
    )


if __name__ == "__main__":
    raise SystemExit(main())
