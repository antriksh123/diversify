"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { IpoLifecycleStatus, IpoListItem } from "@/lib/types";
import DisclaimerBanner from "./DisclaimerBanner";

interface IpoListClientProps {
  ipos: IpoListItem[];
}

const STATUS_BADGE: Record<IpoLifecycleStatus, string> = {
  Open: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Upcoming: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Listed: "bg-slate-100 text-slate-700 border-slate-200",
};

const FILTERS: ("All" | IpoLifecycleStatus)[] = [
  "All",
  "Open",
  "Upcoming",
  "Listed",
];

const PAGE_SIZE = 20;

function formatMultiple(val: number | null): string {
  if (val === null || Number.isNaN(val)) return "—";
  return `${val.toFixed(1)}x`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "TBA";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function IpoListClient({ ipos }: IpoListClientProps) {
  const [filter, setFilter] = useState<"All" | IpoLifecycleStatus>("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ipos.filter((item) => {
      if (filter !== "All" && item.status !== filter) return false;
      if (!q) return true;
      return (
        item.company_name.toLowerCase().includes(q) ||
        item.sector.toLowerCase().includes(q) ||
        (item.ticker ?? "").toLowerCase().includes(q)
      );
    });
  }, [ipos, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginated = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <header className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Indian IPO Filings &amp; KPI Scorecards
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Upcoming, open, and recently listed mainboard IPOs with official
              subscription data and deterministic 14-KPI breakdowns. Click any
              IPO to inspect its full scorecard and learning guide.
            </p>
          </div>
          <span className="shrink-0 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
            Mainboard IPOs · Zero Unofficial Metrics
          </span>
        </div>

        <DisclaimerBanner variant="header" />
      </header>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setFilter(tab);
                  setPage(1);
                }}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Search company, ticker, or sector..."
          aria-label="Search IPOs by company or sector"
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:w-64"
        />
      </div>

      {/* IPO Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No IPOs match your current filter.
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {paginated.map((ipo) => (
            <Link
              key={ipo.slug}
              href={`/ipo/${ipo.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 ${STATUS_BADGE[ipo.status]}`}
                    >
                      {ipo.status}
                    </span>
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-600">
                      {ipo.filing_type}
                    </span>
                    <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-700">
                      {ipo.sector}
                    </span>
                  </div>
                  {ipo.issue_size_cr > 0 && (
                    <span className="text-xs font-medium tabular-nums text-slate-500">
                      ₹{ipo.issue_size_cr.toLocaleString("en-IN")} Cr
                    </span>
                  )}
                </div>

                <h2 className="mt-3 text-lg font-bold tracking-tight text-slate-900 group-hover:text-indigo-700">
                  {ipo.company_name}
                </h2>
                {ipo.ticker && (
                  <p className="mt-0.5 font-mono text-[11px] font-medium text-slate-500">
                    {ipo.ticker}
                    {typeof ipo.current_price === "number" && (
                      <span className="ml-2 text-slate-800">
                        · LTP ₹{ipo.current_price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    )}
                  </p>
                )}
                <p className="mt-1 text-xs text-slate-500">{ipo.note}</p>

                {/* Price & Close Date */}
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div>
                    <div className="text-slate-500">Issue Price</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-slate-900">
                      {ipo.issue_price_label}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Closing Date</div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {formatDate(ipo.close_date)}
                    </div>
                  </div>
                </div>

                {/* Subscription Multiples */}
                <div className="mt-3">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Subscription Multiples (Times)
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    {[
                      { label: "QIB", value: ipo.subscription.qib },
                      { label: "NII", value: ipo.subscription.nii },
                      { label: "Retail", value: ipo.subscription.retail },
                      { label: "Total", value: ipo.subscription.total, highlight: true },
                    ].map((col) => (
                      <div
                        key={col.label}
                        className={`rounded-md border px-2 py-1.5 ${
                          col.highlight
                            ? "border-slate-300 bg-slate-100"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="text-[10px] font-medium text-slate-500">
                          {col.label}
                        </div>
                        <div className="mt-0.5 font-bold tabular-nums text-slate-900">
                          {formatMultiple(col.value)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="text-slate-500">
                  {ipo.lot_size ? `Lot size: ${ipo.lot_size} shares` : ipo.status === "Listed" ? "Lot size: —" : "Lot size: TBA"}
                </span>
                <span className="font-semibold text-indigo-600 transition-transform group-hover:translate-x-0.5">
                  Open KPI Scorecard →
                </span>
              </div>
            </Link>
          ))}
          </div>

          {/* Pagination Controls (scales smoothly past 20+ IPOs) */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600 sm:flex-row">
            <span>
              Showing{" "}
              <span className="font-semibold text-slate-900">
                {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filtered.length)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-900">
                {filtered.length}
              </span>{" "}
              IPO{filtered.length === 1 ? "" : "s"}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ← Previous
                </button>
                <span className="tabular-nums text-slate-500">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next →
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
