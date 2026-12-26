"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MarketNewsItem } from "@/lib/types";
import SourceCitation from "./SourceCitation";
import SearchInput from "./SearchInput";

interface NewsClientProps {
  items: MarketNewsItem[];
}

const IPO_FOCUS_TERMS = [
  "ipo",
  "drhp",
  "rhp",
  "sebi",
  "listing",
  "allotment",
  "sme",
  "mainboard",
  "anchor",
  "fpi",
  "issue",
];

function isIpoRelated(item: MarketNewsItem): boolean {
  if (item.ipo_slug || item.company_tag) return true;
  const text = [
    item.title ?? item.headline ?? "",
    (item.simplified_bullets ?? item.summary ?? []).join(" "),
    (item.impacted_stocks ?? item.impacted_entities ?? []).join(" "),
  ]
    .join(" ")
    .toLowerCase();
  return IPO_FOCUS_TERMS.some((term) => text.includes(term));
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export default function NewsClient({ items }: NewsClientProps) {
  const [query, setQuery] = useState("");
  const [showAllFeed, setShowAllFeed] = useState(false);

  const ipoFocused = useMemo(() => items.filter(isIpoRelated), [items]);
  const baseItems = showAllFeed || ipoFocused.length === 0 ? items : ipoFocused;

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return baseItems;
    return baseItems.filter((item) => {
      const haystack = [
        item.title ?? item.headline ?? "",
        item.company_tag ?? "",
        item.source_name,
        (item.simplified_bullets ?? item.summary ?? []).join(" "),
        (item.impacted_stocks ?? item.impacted_entities ?? []).join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [baseItems, query]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              IPO News
            </h1>
            <p className="mt-1 text-sm text-muted">
              Curated briefs on IPO-bound companies, SEBI filing rules, and
              verified publisher links.
            </p>
          </div>
          <span className="w-fit shrink-0 rounded-full border border-hairline bg-neutral-badge-bg px-3 py-1 text-xs font-medium text-neutral-badge">
            Verified Sources Only
          </span>
        </div>

        {/* Manual Type-to-Filter Search + Scope Toggle */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Filter news by company, keyword, or headline..."
            ariaLabel="Filter news by company name, keyword, or headline"
            className="sm:max-w-md"
          />

          {items.length > ipoFocused.length && ipoFocused.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAllFeed((v) => !v)}
              className="min-h-[44px] shrink-0 rounded-lg border border-hairline bg-surface px-3.5 text-xs font-semibold text-brand hover:bg-brand-soft"
            >
              {showAllFeed
                ? "Show IPO-focused only"
                : `View all synced briefs (${items.length})`}
            </button>
          )}
        </div>
      </header>

      {/* News Cards */}
      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-hairline bg-surface p-10 text-center">
          <p className="text-sm font-semibold text-ink">
            No news articles match &ldquo;{query}&rdquo;.
          </p>
          <p className="mt-1 text-xs text-muted">
            Clear your search or view all synced briefs.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setShowAllFeed(true);
            }}
            className="mt-4 min-h-[44px] rounded-lg border border-hairline bg-brand-soft px-4 text-xs font-semibold text-brand hover:bg-blue-100"
          >
            Reset News Filter
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const title = item.title ?? item.headline ?? "Untitled Update";
            const bullets = item.simplified_bullets ?? item.summary ?? [];
            const oneLineImpact =
              bullets[0] ?? "Factual update from verified publisher.";
            const tags = item.impacted_stocks ?? item.impacted_entities ?? [];
            const companyTag = item.company_tag ?? tags[0] ?? "IPO Watch";

            return (
              <article
                key={item.id}
                className="rounded-xl border border-hairline bg-surface p-5 transition-colors hover:border-slate-300"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.ipo_slug ? (
                      <Link
                        href={`/ipo/${item.ipo_slug}`}
                        className="rounded-md border border-blue-200/80 bg-brand-soft px-2 py-0.5 font-medium text-brand hover:bg-blue-100"
                      >
                        {companyTag}
                      </Link>
                    ) : (
                      <span className="rounded-md border border-hairline bg-neutral-badge-bg px-2 py-0.5 font-medium text-neutral-badge">
                        {companyTag}
                      </span>
                    )}
                    <time
                      dateTime={item.published_at}
                      className="tabular-nums text-muted"
                    >
                      {formatDate(item.published_at)}
                    </time>
                  </div>

                  <SourceCitation
                    label={item.source_name}
                    href={item.source_url}
                  />
                </div>

                <h2 className="mt-2.5 text-base font-bold tracking-tight text-ink sm:text-lg">
                  {title}
                </h2>

                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {oneLineImpact}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
