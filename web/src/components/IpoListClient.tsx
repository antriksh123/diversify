"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Calendar, Clock, Search } from "lucide-react";
import {
  IpoLifecycleTab,
  IpoListItem,
  IpoSegment,
} from "@/lib/types";
import DisclaimerBanner from "./DisclaimerBanner";
import SourceCitation from "./SourceCitation";
import WatchlistButton from "./WatchlistButton";

interface IpoListClientProps {
  ipos: IpoListItem[];
}

const SEGMENTS: { key: "all" | IpoSegment; label: string }[] = [
  { key: "all", label: "All" },
  { key: "mainboard", label: "Mainboard" },
  { key: "sme", label: "SME" },
];

const LIFECYCLE_TABS: { key: IpoLifecycleTab; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "live", label: "Live" },
  { key: "allotted", label: "Allotted" },
];

const PAGE_SIZE = 20;

function getSegment(ipo: IpoListItem): IpoSegment {
  if (ipo.segment === "sme") return "sme";
  if (ipo.sector.toLowerCase().includes("sme")) return "sme";
  return "mainboard";
}

function getLifecycleTab(ipo: IpoListItem): IpoLifecycleTab {
  if (ipo.status === "Open") return "live";
  if (ipo.status === "Listed") return "allotted";
  return "upcoming";
}

function formatMultiple(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return `${val.toFixed(2).replace(/\.00$/, "")}x`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "TBA";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function computeCountdownLabel(closeDate: string | null, nowMs: number): string {
  if (!closeDate) return "Close date TBA";
  const end = new Date(`${closeDate}T17:00:00+05:30`).getTime();
  if (Number.isNaN(end)) return formatDate(closeDate);
  const diff = end - nowMs;
  if (diff <= 0) return "Closing today / Closed";
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  if (days > 0) return `Closes in ${days}d ${hours}h`;
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  return `Closes in ${hours}h ${mins}m`;
}

function computeListingGain(ipo: IpoListItem): { rs: number; pct: number } | null {
  const refPrice = ipo.listing_price ?? ipo.current_price;
  if (!refPrice || !ipo.issue_price || ipo.issue_price <= 0) return null;
  const rs = refPrice - ipo.issue_price;
  const pct = (rs / ipo.issue_price) * 100;
  return { rs, pct };
}

export default function IpoListClient({ ipos }: IpoListClientProps) {
  const [segment, setSegment] = useState<"all" | IpoSegment>("all");
  const [lifecycle, setLifecycle] = useState<IpoLifecycleTab>("allotted");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Default to Live if any open issues exist, else Allotted
  useEffect(() => {
    const hasLive = ipos.some((i) => getLifecycleTab(i) === "live");
    if (hasLive) setLifecycle("live");
    else if (ipos.some((i) => getLifecycleTab(i) === "upcoming")) {
      // Keep Allotted or show Upcoming when user clicks; check counts visually
    }
  }, [ipos]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const segmentFiltered = useMemo(() => {
    if (segment === "all") return ipos;
    return ipos.filter((item) => getSegment(item) === segment);
  }, [ipos, segment]);

  const tabCounts = useMemo(() => {
    const counts = { upcoming: 0, live: 0, allotted: 0 };
    for (const item of segmentFiltered) {
      counts[getLifecycleTab(item)] += 1;
    }
    return counts;
  }, [segmentFiltered]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return segmentFiltered.filter((item) => {
      if (getLifecycleTab(item) !== lifecycle) return false;
      if (!q) return true;
      return (
        item.company_name.toLowerCase().includes(q) ||
        item.sector.toLowerCase().includes(q) ||
        (item.ticker ?? "").toLowerCase().includes(q)
      );
    });
  }, [segmentFiltered, lifecycle, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginated = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Indian IPOs &amp; Filing Scorecards
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Open access across upcoming, live, and allotted issues with
              deterministic 14-KPI breakdowns and mandatory filing citations.
            </p>
          </div>
          <span className="w-fit shrink-0 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
            No Login Required · Educational Only
          </span>
        </div>

        {/* Master Toggle: All | Mainboard | SME */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="IPO segment filter"
            className="inline-flex w-fit rounded-lg border border-slate-200 bg-slate-100 p-1"
          >
            {SEGMENTS.map((seg) => {
              const active = segment === seg.key;
              return (
                <button
                  key={seg.key}
                  type="button"
                  onClick={() => {
                    setSegment(seg.key);
                    setPage(1);
                  }}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {seg.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search company, ticker, or sector..."
              aria-label="Search IPOs"
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
        </div>

        {/* 3 Lifecycle Sub-Tabs: Upcoming | Live | Allotted */}
        <div className="flex items-center gap-1 border-b border-slate-200">
          {LIFECYCLE_TABS.map((tab) => {
            const active = lifecycle === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setLifecycle(tab.key);
                  setPage(1);
                }}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "text-slate-900"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                    active
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {tabCounts[tab.key]}
                </span>
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900" />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* IPO Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No {lifecycle} {segment === "all" ? "" : segment + " "}IPOs found.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try switching segment or lifecycle tabs above.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {paginated.map((ipo) => {
              const tab = getLifecycleTab(ipo);
              const seg = getSegment(ipo);
              const gain = computeListingGain(ipo);
              const sourceLabel = ipo.filing_url
                ? `${ipo.filing_type} Filing`
                : ipo.ticker
                ? `NSE: ${ipo.ticker.split(":")[0]}`
                : `${ipo.filing_type} (Public Filing)`;

              return (
                <article
                  key={ipo.slug}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-slate-300 hover:shadow-md"
                >
                  <div>
                    {/* Top Row: Badges + Watchlist */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 ${
                            tab === "live"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : tab === "upcoming"
                              ? "border-slate-300 bg-slate-100 text-slate-700"
                              : "border-slate-200 bg-slate-50 text-slate-600"
                          }`}
                        >
                          {tab === "live"
                            ? "Live"
                            : tab === "upcoming"
                            ? "Upcoming"
                            : "Allotted / Listed"}
                        </span>
                        <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 uppercase text-slate-600">
                          {seg}
                        </span>
                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-600">
                          {ipo.sector}
                        </span>
                      </div>
                      <WatchlistButton
                        slug={ipo.slug}
                        companyName={ipo.company_name}
                        compact
                      />
                    </div>

                    {/* Title */}
                    <Link href={`/ipo/${ipo.slug}`} className="mt-3 block">
                      <h2 className="text-lg font-bold tracking-tight text-slate-900 group-hover:text-slate-700">
                        {ipo.company_name}
                      </h2>
                      {ipo.ticker && (
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {ipo.ticker}
                        </p>
                      )}
                    </Link>

                    {/* Tab-Specific Card Body */}
                    {tab === "upcoming" && (
                      <>
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {ipo.note}
                        </p>
                        <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs">
                          <div>
                            <div className="text-[11px] text-slate-500">Issue Size</div>
                            <div className="mt-0.5 font-semibold tabular-nums text-slate-900">
                              {ipo.issue_size_cr > 0
                                ? `₹${ipo.issue_size_cr.toLocaleString("en-IN")} Cr`
                                : "TBA"}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Expected Dates</div>
                            <div className="mt-0.5 font-semibold text-slate-900">
                              {formatDate(ipo.open_date)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Lot Size</div>
                            <div className="mt-0.5 font-semibold tabular-nums text-slate-900">
                              {ipo.lot_size ? `${ipo.lot_size} sh` : "TBA"}
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {tab === "live" && (
                      <>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/50 px-3 py-2 text-xs">
                          <div>
                            <span className="text-slate-500">Price Band: </span>
                            <span className="font-semibold tabular-nums text-slate-900">
                              {ipo.issue_price_label}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-emerald-800">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {computeCountdownLabel(ipo.close_date, nowMs)}
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
                          {[
                            { label: "RII", value: ipo.subscription.retail },
                            {
                              label: "sNII",
                              value: ipo.subscription.snii ?? ipo.subscription.nii,
                            },
                            {
                              label: "bNII",
                              value: ipo.subscription.bnii ?? null,
                            },
                            { label: "QIB", value: ipo.subscription.qib },
                          ].map((col) => (
                            <div
                              key={col.label}
                              className="rounded-md border border-slate-200 bg-white px-2 py-1.5"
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
                      </>
                    )}

                    {tab === "allotted" && (
                      <div className="mt-3 space-y-2.5">
                        <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs">
                          <div>
                            <div className="text-[11px] text-slate-500">Issue Price</div>
                            <div className="mt-0.5 font-semibold tabular-nums text-slate-900">
                              {ipo.issue_price
                                ? `₹${ipo.issue_price.toLocaleString("en-IN")}`
                                : ipo.issue_price_label}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">
                              {ipo.listing_price ? "Listing Price" : "Latest Price"}
                            </div>
                            <div className="mt-0.5 font-semibold tabular-nums text-slate-900">
                              {ipo.listing_price || ipo.current_price
                                ? `₹${(ipo.listing_price ?? ipo.current_price)!.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}`
                                : "—"}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">
                              {ipo.listing_price ? "Listing Delta" : "Price Delta"}
                            </div>
                            {gain ? (
                              <div
                                className={`mt-0.5 font-semibold tabular-nums ${
                                  gain.pct >= 0
                                    ? "text-emerald-700"
                                    : "text-rose-700"
                                }`}
                              >
                                {gain.pct >= 0 ? "+" : ""}
                                {gain.pct.toFixed(1)}%
                              </div>
                            ) : (
                              <div className="mt-0.5 font-semibold text-slate-400">
                                —
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-slate-400" aria-hidden="true" />
                            Allotment: {formatDate(ipo.allotment_date ?? ipo.close_date)}
                          </span>
                          <span>
                            Listed: {formatDate(ipo.listing_date)}
                          </span>
                          {ipo.anchor_unlock_30d && (
                            <span>
                              Anchor Unlock: {formatDate(ipo.anchor_unlock_30d)}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card Footer: Mandatory Source Citation + Open X-Ray */}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                    <SourceCitation label={sourceLabel} href={ipo.filing_url} />
                    <Link
                      href={`/ipo/${ipo.slug}`}
                      className="inline-flex shrink-0 items-center gap-1 font-semibold text-slate-900 hover:text-slate-600"
                    >
                      Open X-Ray
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600 sm:flex-row">
            <span className="tabular-nums">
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

      <div className="pt-2">
        <DisclaimerBanner variant="header" />
      </div>
    </div>
  );
}
