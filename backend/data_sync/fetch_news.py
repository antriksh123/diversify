"""Fetch Indian business/market news via Currents API, summarize with Gemini Flash,
verify against rules/compliance.md blocklist, and write web/data/news.json.

Output schema per article:
  - id
  - title
  - simplified_bullets (2-3 plain-English factual bullets)
  - impacted_stocks (factual ticker/sector tags)
  - category
  - source_name
  - source_url
  - published_at

Gracefully falls back to existing cached `web/data/news.json` if `CURRENTS_API_KEY`
is missing, rate-limited, or unreachable.

Usage:
    python backend/data_sync/fetch_news.py
    python backend/data_sync/fetch_news.py --max-items 8 --dry-run
"""

import argparse
import hashlib
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence
from urllib.parse import urlparse

_REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from backend.pipeline import find_prohibited_terms  # noqa: E402

DEFAULT_NEWS_PATH = _REPO_ROOT / "web" / "data" / "news.json"
REQUEST_TIMEOUT_SEC = 15
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"

MARKET_KEYWORDS = (
    "stock", "stocks", "share", "shares", "ipo", "sebi", "rbi", "nse", "bse",
    "nifty", "sensex", "market", "markets", "economy", "economic", "gdp",
    "inflation", "rupee", "bank", "banks", "nbfc", "interest rate", "repo",
    "earnings", "revenue", "profit", "quarterly", "q1", "q2", "q3", "q4",
    "dividend", "mutual fund", "bond", "bond yield", "fii", "dii", "equity",
    "listing", "valuation", "capex", "merger", "acquisition", "finance",
    "budget", "tax", "export", "import", "sector", "data centre", "data center",
    "semiconductor", "manufacturing", "ev", "energy", "power", "infra",
)


def _is_market_relevant(article: Dict[str, Any]) -> bool:
    haystack = f"{article.get('title') or ''} {article.get('description') or ''}".lower()
    return any(re.search(r"\b" + re.escape(kw) + r"\b", haystack) for kw in MARKET_KEYWORDS)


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


def _extract_source_name(url: str, fallback: str = "Financial Press") -> str:
    try:
        host = urlparse(url).netloc.lower()
        if host.startswith("www."):
            host = host[4:]
        return host or fallback
    except Exception:
        return fallback


def _article_id(title: str, url: str) -> str:
    digest = hashlib.sha1(f"{title}|{url}".encode("utf-8")).hexdigest()[:10]
    return f"news-{digest}"


def _parse_json_object(raw_text: str) -> Optional[Dict[str, Any]]:
    cleaned = raw_text.strip()
    match = re.search(r"```(?:json)?\s*(.*?)\s*```", cleaned, flags=re.DOTALL)
    if match:
        cleaned = match.group(1).strip()
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        return None


def fetch_currents_articles(
    api_key: str,
    requests_mod: Any,
    max_items: int = 10,
) -> List[Dict[str, Any]]:
    """Fetch Indian business/market news from Currents API and filter for relevance."""
    url = "https://api.currentsapi.services/v1/search"
    params = {
        "country": "IN",
        "category": "business",
        "language": "en",
        "keywords": "stock market OR IPO OR SEBI OR RBI OR Nifty OR Sensex OR earnings",
        "apiKey": api_key,
    }
    resp = requests_mod.get(url, params=params, timeout=REQUEST_TIMEOUT_SEC)
    if resp.status_code == 429:
        print("[WARN] Currents API rate limit reached; keeping cached news.")
        return []
    if resp.status_code != 200:
        print(f"[WARN] Currents API /search returned HTTP {resp.status_code}; trying /latest-news.")
        resp = requests_mod.get(
            "https://api.currentsapi.services/v1/latest-news",
            params={"country": "IN", "category": "business", "language": "en", "apiKey": api_key},
            timeout=REQUEST_TIMEOUT_SEC,
        )
        if resp.status_code != 200:
            print(f"[WARN] Currents API returned HTTP {resp.status_code}; keeping cached news.")
            return []

    payload = resp.json()
    articles = payload.get("news", []) if isinstance(payload, dict) else []
    if not isinstance(articles, list):
        return []
    relevant = [a for a in articles if isinstance(a, dict) and _is_market_relevant(a)]
    # Fall back to business category items only if keyword search was overly strict
    if not relevant:
        print("[INFO] Strict market keyword filter matched 0 items; keeping cached news.")
        return []
    return relevant[:max_items]


def summarize_with_gemini(
    article: Dict[str, Any],
    gemini_api_key: str,
    requests_mod: Any,
    model: str = DEFAULT_GEMINI_MODEL,
) -> Optional[Dict[str, Any]]:
    """Summarize one news item into neutral bullets + impacted tickers/sectors."""
    title = str(article.get("title") or "").strip()
    desc = str(article.get("description") or "").strip()
    if not title:
        return None

    prompt = (
        "You are a neutral Indian financial news summarizer strictly following "
        "educational, non-advisory SEBI guidelines.\n"
        "NEVER include investment advice, buy/sell/hold language, price targets, "
        "listing gain predictions, GMP, or promotional words.\n\n"
        f"Headline: {title}\n"
        f"Summary/Excerpt: {desc}\n\n"
        "Return ONLY valid JSON with these exact keys:\n"
        "{\n"
        '  "title": "<neutral factual headline>",\n'
        '  "simplified_bullets": ["<bullet 1>", "<bullet 2>", "<optional bullet 3>"],\n'
        '  "impacted_stocks": ["<factual company/ticker or sector tag>", "..."],\n'
        '  "category": "<one of: Macro & Policy, Regulation, Markets, Infrastructure & Energy, Commodities, Healthcare, Technology, Corporate>"\n'
        "}\n"
    )

    endpoint = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    )
    resp = requests_mod.post(
        endpoint,
        params={"key": gemini_api_key},
        json={
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.1},
        },
        timeout=REQUEST_TIMEOUT_SEC,
    )
    if resp.status_code == 404 and model != "gemini-flash-lite-latest":
        fallback_endpoint = (
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent"
        )
        resp = requests_mod.post(
            fallback_endpoint,
            params={"key": gemini_api_key},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.1},
            },
            timeout=REQUEST_TIMEOUT_SEC,
        )
    if resp.status_code != 200:
        print(f"[WARN] Gemini HTTP {resp.status_code} for '{title[:40]}...'")
        return None

    body = resp.json()
    try:
        raw_text = body["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError, TypeError):
        return None

    parsed = _parse_json_object(raw_text)
    if not parsed:
        return None

    bullets = parsed.get("simplified_bullets")
    tags = parsed.get("impacted_stocks")
    if not isinstance(bullets, list) or not bullets:
        return None

    return {
        "title": str(parsed.get("title") or title).strip(),
        "simplified_bullets": [str(b).strip() for b in bullets[:3] if str(b).strip()],
        "impacted_stocks": (
            [str(t).strip() for t in tags[:5] if str(t).strip()]
            if isinstance(tags, list)
            else []
        ),
        "category": str(parsed.get("category") or "Markets").strip(),
    }


def _fallback_neutral_summary(article: Dict[str, Any]) -> Dict[str, Any]:
    title = str(article.get("title") or "").strip()
    desc = str(article.get("description") or "").strip()
    bullets = []
    if desc:
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", desc) if s.strip()]
        bullets = sentences[:3]
    if not bullets:
        bullets = [title]

    raw_cats = article.get("category") or []
    tags = [str(c).title() for c in raw_cats[:3]] if isinstance(raw_cats, list) else ["Indian Markets"]
    if not tags:
        tags = ["Indian Markets"]

    return {
        "title": title,
        "simplified_bullets": bullets,
        "impacted_stocks": tags,
        "category": "Markets",
    }


def passes_compliance_blocklist(item: Dict[str, Any]) -> bool:
    """Return True only if all text passes rules/compliance.md blocklist check."""
    text_to_check = " ".join(
        [
            str(item.get("title", "")),
            " ".join(item.get("simplified_bullets", [])),
            " ".join(item.get("impacted_stocks", [])),
        ]
    )
    hits = find_prohibited_terms(text_to_check)
    if hits:
        print(
            f"[COMPLIANCE DROP] Dropped article containing prohibited term(s) {hits}: "
            f"{item.get('title', '')[:60]}"
        )
        return False
    return True


def sync_news(
    news_path: Path = DEFAULT_NEWS_PATH,
    max_items: int = 8,
    model: str = DEFAULT_GEMINI_MODEL,
    dry_run: bool = False,
) -> int:
    _load_dotenv_if_available()

    currents_key = os.getenv("CURRENTS_API_KEY", "").strip() or None
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip() or None

    if not currents_key:
        print(
            "[FALLBACK] CURRENTS_API_KEY is not set. "
            f"Keeping cached news in {news_path}."
        )
        return 0

    requests_mod = _get_requests()
    try:
        raw_articles = fetch_currents_articles(
            api_key=currents_key,
            requests_mod=requests_mod,
            max_items=max_items,
        )
    except Exception as exc:  # pragma: no cover - defensive network guard
        print(f"[WARN] Currents API request failed: {exc}. Keeping cached news.")
        return 0

    if not raw_articles:
        print(f"[CACHE] No fresh articles retrieved; keeping cached {news_path}.")
        return 0

    processed: List[Dict[str, Any]] = []
    for article in raw_articles:
        source_url = str(article.get("url") or "").strip()
        if not source_url:
            continue

        summarized: Optional[Dict[str, Any]] = None
        if gemini_key:
            try:
                summarized = summarize_with_gemini(
                    article=article,
                    gemini_api_key=gemini_key,
                    requests_mod=requests_mod,
                    model=model,
                )
            except Exception as exc:
                print(f"[WARN] Gemini summarization failed: {exc}")

        if summarized is None:
            summarized = _fallback_neutral_summary(article)

        author_or_source = str(article.get("author") or "").strip()
        source_name = _extract_source_name(source_url, fallback=author_or_source or "Financial Press")
        published_at = str(article.get("published") or "").strip()

        record = {
            "id": _article_id(summarized["title"], source_url),
            "title": summarized["title"],
            "simplified_bullets": summarized["simplified_bullets"],
            "impacted_stocks": summarized["impacted_stocks"],
            "category": summarized["category"],
            "source_name": source_name,
            "source_url": source_url,
            "published_at": published_at,
        }

        if not passes_compliance_blocklist(record):
            continue

        processed.append(record)

    if not processed:
        print(f"[CACHE] All fetched articles were filtered/empty; keeping cached {news_path}.")
        return 0

    if dry_run:
        print(f"[DRY-RUN] Prepared {len(processed)} compliant news article(s).")
        return 0

    news_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = news_path.with_suffix(".json.tmp")
    with tmp_path.open("w", encoding="utf-8") as fh:
        json.dump(processed, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    tmp_path.replace(news_path)
    print(f"[DONE] Saved {len(processed)} compliant news article(s) to {news_path}.")
    return 0


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Fetch and summarize compliant Indian business news into web/data/news.json."
    )
    parser.add_argument(
        "--news-path",
        type=str,
        default=str(DEFAULT_NEWS_PATH),
        help="Output path for news.json (default: web/data/news.json).",
    )
    parser.add_argument(
        "--max-items",
        type=int,
        default=8,
        help="Maximum articles to fetch from Currents API.",
    )
    parser.add_argument(
        "--model",
        type=str,
        default=DEFAULT_GEMINI_MODEL,
        help="Gemini model identifier (default: gemini-2.0-flash).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Fetch and summarize without overwriting news.json.",
    )
    args = parser.parse_args(argv)
    return sync_news(
        news_path=Path(args.news_path),
        max_items=args.max_items,
        model=args.model,
        dry_run=args.dry_run,
    )


if __name__ == "__main__":
    raise SystemExit(main())
