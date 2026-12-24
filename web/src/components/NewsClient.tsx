"use client";

import { useMemo, useState } from "react";
import { MarketNewsItem } from "@/lib/types";
import DisclaimerBanner from "./DisclaimerBanner";

interface NewsClientProps {
  items: MarketNewsItem[];
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    }) + " IST"
  );
}

export default function NewsClient({ items }: NewsClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(items.map((item) => item.category ?? "Markets"))
    );
    return ["All", ...unique];
  }, [items]);

  const filtered = useMemo(() => {
    if (selectedCategory === "All") return items;
    return items.filter(
      (item) => (item.category ?? "Markets") === selectedCategory
    );
  }, [items, selectedCategory]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <header className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Simplified Indian Market News
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Concise, factual summaries of policy, regulatory, and sector
              developments — paired with potentially affected sectors and direct
              primary source links.
            </p>
          </div>
          <span className="shrink-0 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
            Factual Briefs · Mock Draft Data
          </span>
        </div>

        <DisclaimerBanner variant="header" />
      </header>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* News Cards */}
      <div className="space-y-4">
        {filtered.map((item) => {
          const title = item.title ?? item.headline ?? "Untitled Update";
          const bullets = item.simplified_bullets ?? item.summary ?? [];
          const tags = item.impacted_stocks ?? item.impacted_entities ?? [];
          const category = item.category ?? "Markets";

          return (
            <article
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                    {category}
                  </span>
                  <span className="font-medium text-slate-600">
                    {item.source_name}
                  </span>
                </div>
                <time
                  dateTime={item.published_at}
                  className="tabular-nums text-slate-500"
                >
                  {formatTimestamp(item.published_at)}
                </time>
              </div>

              <h2 className="mt-2.5 text-lg font-bold tracking-tight text-slate-900">
                {title}
              </h2>

              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
                {bullets.map((bullet, idx) => (
                  <li key={idx}>{bullet}</li>
                ))}
              </ul>

              <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Potentially Impacted:
                  </span>
                  {tags.map((entity) => (
                    <span
                      key={entity}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {entity}
                    </span>
                  ))}
                </div>

                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Read full story
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
