"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MarketNewsItem } from "@/lib/types";
import DisclaimerBanner from "./DisclaimerBanner";
import SourceCitation from "./SourceCitation";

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
  const [showAllFeed, setShowAllFeed] = useState(false);

  const ipoFocused = useMemo(() => items.filter(isIpoRelated), [items]);
  const visibleItems = showAllFeed || ipoFocused.length === 0 ? items : ipoFocused;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              IPO News
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Zero-noise factual feed restricted to IPO-bound companies, SEBI
              filing rules, and verified publisher links.
            </p>
          </div>
          <span className="w-fit shrink-0 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
            Open Browsing · Verified Sources Only
          </span>
        </div>

        {/* Toggle when broader market briefs exist in cached news.json */}
        {items.length > ipoFocused.length && ipoFocused.length > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
            <span>
              Showing{" "}
              <span className="font-semibold text-slate-900">
                {visibleItems.length}
              </span>{" "}
              {showAllFeed
                ? "total briefs (including broader market updates)"
                : "IPO-focused briefs"}
              .
            </span>
            <button
              type="button"
              onClick={() => setShowAllFeed((v) => !v)}
              className="font-semibold text-slate-900 underline underline-offset-2 hover:text-slate-600"
            >
              {showAllFeed ? "Filter strictly to IPO news" : "View all synced briefs"}
            </button>
          </div>
        )}
      </header>

      {/* News Cards */}
      <div className="space-y-3">
        {visibleItems.map((item) => {
          const title = item.title ?? item.headline ?? "Untitled Update";
          const bullets = item.simplified_bullets ?? item.summary ?? [];
          const oneLineImpact = bullets[0] ?? "Factual update from verified publisher.";
          const tags = item.impacted_stocks ?? item.impacted_entities ?? [];
          const companyTag = item.company_tag ?? tags[0] ?? "IPO Watch";

          return (
            <article
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-slate-300"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  {item.ipo_slug ? (
                    <Link
                      href={`/ipo/${item.ipo_slug}`}
                      className="rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-medium text-slate-800 hover:bg-slate-200"
                    >
                      {companyTag}
                    </Link>
                  ) : (
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
                      {companyTag}
                    </span>
                  )}
                  <time
                    dateTime={item.published_at}
                    className="tabular-nums text-slate-500"
                  >
                    {formatDate(item.published_at)}
                  </time>
                </div>

                {/* Mandatory verified source link */}
                <SourceCitation
                  label={item.source_name}
                  href={item.source_url}
                />
              </div>

              <h2 className="mt-2.5 text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                {title}
              </h2>

              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {oneLineImpact}
              </p>
            </article>
          );
        })}
      </div>

      <div className="pt-2">
        <DisclaimerBanner variant="header" />
      </div>
    </div>
  );
}
