"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpDown, Info } from "lucide-react";
import {
  CompanyScorecardPayload,
  ComputedKPI,
  KpiLearningGuideEntry,
  PeerComparisonRow,
} from "@/lib/types";
import { KPI_CATEGORIES, formatKpiValue } from "@/lib/kpi-guide";
import DisclaimerBanner from "./DisclaimerBanner";
import StatusBadge from "./StatusBadge";
import KpiLearningDrawer from "./KpiLearningDrawer";
import SourceCitation from "./SourceCitation";
import WatchlistButton from "./WatchlistButton";

type XRayTab = "snapshot" | "financials" | "objects" | "peers";

interface ScorecardClientProps {
  data: CompanyScorecardPayload;
  guideMap: Record<string, KpiLearningGuideEntry>;
  slug?: string;
}

const XRAY_TABS: { key: XRayTab; label: string }[] = [
  { key: "snapshot", label: "Snapshot" },
  { key: "financials", label: "Financials" },
  { key: "objects", label: "Objects & Risks" },
  { key: "peers", label: "Peer Comparison" },
];

type PeerSortField =
  | "pe_ratio"
  | "pb_ratio"
  | "roe_pct"
  | "ebitda_margin_pct"
  | "revenue_cr";

function TrendBars({
  title,
  values,
  unit = "Cr",
}: {
  title: string;
  values: { fy: string; value: number | null; source_page: string }[];
  unit?: string;
}) {
  const maxAbs = Math.max(
    1,
    ...values.map((v) => (v.value !== null ? Math.abs(v.value) : 0))
  );

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-800">{title}</span>
        <span className="text-[11px] text-slate-500">INR {unit}</span>
      </div>
      <div className="space-y-2.5">
        {values.map((row) => {
          const pct =
            row.value !== null
              ? Math.max(4, Math.round((Math.abs(row.value) / maxAbs) * 100))
              : 0;
          const isNeg = row.value !== null && row.value < 0;
          return (
            <div key={row.fy} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-600">{row.fy}</span>
                <span
                  className={`font-semibold tabular-nums ${
                    isNeg ? "text-rose-700" : "text-slate-900"
                  }`}
                >
                  {row.value !== null
                    ? row.value.toLocaleString("en-IN", {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })
                    : "—"}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className={`h-full rounded-full transition-all ${
                    isNeg ? "bg-rose-500" : "bg-slate-800"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ScorecardClient({
  data,
  guideMap,
  slug,
}: ScorecardClientProps) {
  const [activeTab, setActiveTab] = useState<XRayTab>("snapshot");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [peerSort, setPeerSort] = useState<{
    field: PeerSortField;
    dir: "asc" | "desc";
  }>({ field: "pe_ratio", dir: "asc" });

  const kpiByKey = useMemo(() => {
    const map: Record<string, ComputedKPI> = {};
    for (const item of data.computed_kpis) {
      map[item.kpi_key] = item;
    }
    return map;
  }, [data.computed_kpis]);

  const counts = useMemo(() => {
    const summary = { Healthy: 0, Watch: 0, "Red Flag": 0, "N/A": 0 };
    for (const item of data.computed_kpis) {
      const label = item.benchmark_status ?? "N/A";
      summary[label] += 1;
    }
    return summary;
  }, [data.computed_kpis]);

  const selectedKpi = selectedKey ? kpiByKey[selectedKey] ?? null : null;
  const selectedGuide = selectedKey ? guideMap[selectedKey] ?? null : null;

  const sortedPeers = useMemo<PeerComparisonRow[]>(() => {
    const rows = [...(data.peers ?? [])];
    rows.sort((a, b) => {
      const av = a[peerSort.field];
      const bv = b[peerSort.field];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return peerSort.dir === "asc" ? av - bv : bv - av;
    });
    return rows;
  }, [data.peers, peerSort]);

  function togglePeerSort(field: PeerSortField) {
    setPeerSort((prev) =>
      prev.field === field
        ? { field, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { field, dir: "asc" }
    );
  }

  const freshPct =
    data.fresh_issue_cr && data.issue_size_cr && data.issue_size_cr > 0
      ? Math.round((data.fresh_issue_cr / data.issue_size_cr) * 100)
      : null;

  const last3Years = data.raw_financials.slice(-3);

  return (
    <div className="bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <span aria-hidden="true">←</span>
              Back to IPO List
            </Link>
            {slug && (
              <WatchlistButton slug={slug} companyName={data.company_name} />
            )}
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                <span className="rounded-md bg-slate-900 px-2 py-0.5 text-white">
                  {data.filing_type}
                </span>
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700">
                  {data.ticker_or_status}
                </span>
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-slate-700">
                  {data.sector}
                </span>
                {data.compliance_verified && (
                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
                    Compliance Checked
                  </span>
                )}
              </div>
              <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {data.company_name}
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
                {data.executive_summary}
              </p>
            </div>

            {/* PRESERVED Neutral Status Summary Counts */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:shrink-0">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-center">
                <div className="text-lg font-bold tabular-nums text-emerald-700">
                  {counts.Healthy}
                </div>
                <div className="text-[11px] font-medium text-emerald-800">
                  Healthy
                </div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-center">
                <div className="text-lg font-bold tabular-nums text-amber-800">
                  {counts.Watch}
                </div>
                <div className="text-[11px] font-medium text-amber-800">
                  Watch
                </div>
              </div>
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-center">
                <div className="text-lg font-bold tabular-nums text-rose-700">
                  {counts["Red Flag"]}
                </div>
                <div className="text-[11px] font-medium text-rose-800">
                  Red Flag
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-center">
                <div className="text-lg font-bold tabular-nums text-slate-700">
                  {counts["N/A"]}
                </div>
                <div className="text-[11px] font-medium text-slate-600">
                  N/A
                </div>
              </div>
            </div>
          </div>

          {/* Mandatory Non-Advisory Disclaimer below header */}
          <div className="mt-5">
            <DisclaimerBanner variant="header" />
          </div>

          {/* 4 Progressive-Disclosure Sub-Tabs */}
          <div className="mt-5 flex overflow-x-auto border-b border-slate-200">
            {XRAY_TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative shrink-0 px-4 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "text-slate-900"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-8 sm:px-6 lg:px-8">
        {/* ================= TAB 1: SNAPSHOT (Preserved KPI Scorecard & KPI Cards) ================= */}
        {activeTab === "snapshot" && (
          <>
            {/* Compact 3x2 Snapshot Strip */}
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  label: "Issue Size (Fresh vs. OFS)",
                  value: data.issue_size_cr
                    ? `₹${data.issue_size_cr.toLocaleString("en-IN")} Cr`
                    : "Pending Filing",
                  sub:
                    data.fresh_issue_cr !== null &&
                    data.fresh_issue_cr !== undefined &&
                    data.ofs_cr !== null &&
                    data.ofs_cr !== undefined
                      ? `Fresh ₹${data.fresh_issue_cr.toLocaleString("en-IN")} Cr · OFS ₹${data.ofs_cr.toLocaleString("en-IN")} Cr`
                      : "Split disclosed in RHP",
                  source: `${data.filing_type} Cover`,
                },
                {
                  label: "Price Band & Lot Size",
                  value: data.price_band_label ?? "See IPO Card",
                  sub: data.lot_size
                    ? `1 Lot = ${data.lot_size} shares`
                    : "Lot size disclosed in RHP",
                  source: `${data.filing_type} Notice`,
                },
                {
                  label: "Revenue CAGR (3Y)",
                  value: formatKpiValue(
                    kpiByKey["rev_cagr_3y"]?.value ?? null,
                    "rev_cagr_3y"
                  ),
                  sub: "Compounded annual top-line growth",
                  source:
                    kpiByKey["rev_cagr_3y"]?.source_page ??
                    `${data.filing_type} (pending)`,
                },
                {
                  label: "PAT / EBITDA Margin",
                  value: `${formatKpiValue(
                    kpiByKey["pat_margin"]?.value ?? null,
                    "pat_margin"
                  )} / ${formatKpiValue(
                    kpiByKey["ebitda_margin"]?.value ?? null,
                    "ebitda_margin"
                  )}`,
                  sub: "Latest restated fiscal year",
                  source:
                    kpiByKey["ebitda_margin"]?.source_page ??
                    `${data.filing_type} (pending)`,
                },
                {
                  label: "ROE / ROCE",
                  value: `${formatKpiValue(
                    kpiByKey["roe"]?.value ?? null,
                    "roe"
                  )} / ${formatKpiValue(
                    kpiByKey["roce"]?.value ?? null,
                    "roce"
                  )}`,
                  sub: "Return on equity & capital employed",
                  source:
                    kpiByKey["roe"]?.source_page ??
                    `${data.filing_type} (pending)`,
                },
                {
                  label: "P/E vs. Industry P/E",
                  value: `${formatKpiValue(
                    kpiByKey["pe_ratio"]?.value ?? null,
                    "pe_ratio"
                  )} vs. ${
                    data.industry_pe ? `${data.industry_pe.toFixed(1)}x` : "—"
                  }`,
                  sub: `D/E: ${formatKpiValue(
                    kpiByKey["debt_to_equity"]?.value ?? null,
                    "debt_to_equity"
                  )}`,
                  source:
                    kpiByKey["pe_ratio"]?.source_page ??
                    `${data.filing_type} (pending)`,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="text-xs font-medium text-slate-500">
                    {stat.label}
                  </div>
                  <div className="mt-1.5 text-lg font-bold tabular-nums tracking-tight text-slate-900">
                    {stat.value}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="truncate">{stat.sub}</span>
                    <SourceCitation label={stat.source} href={data.filing_url} />
                  </div>
                </div>
              ))}
            </section>

            {/* Instruction hint */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
              <p className="text-sm text-slate-600">
                Click any KPI card (or the{" "}
                <Info className="inline h-3.5 w-3.5 text-slate-500" aria-hidden="true" />{" "}
                info icon) to open the{" "}
                <span className="font-semibold text-slate-900">
                  Embedded Learning Guide
                </span>{" "}
                with exact formulas, plugged-in numbers, accounting traps, and
                sector caveats.
              </p>
              <span className="hidden shrink-0 text-xs font-medium text-slate-500 sm:inline">
                14 Core Metrics · Deterministic Math
              </span>
            </div>

            {/* PRESERVED 5 KPI Category Sections & KPI Cards */}
            {KPI_CATEGORIES.map((category) => (
              <section key={category.key} className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">
                    {category.key}
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {category.description}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {category.kpiKeys.map((key) => {
                    const kpi = kpiByKey[key];
                    const guide = guideMap[key];
                    if (!kpi || !guide) return null;

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedKey(key)}
                        className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 group-hover:text-indigo-700">
                              <span>{guide.display_name}</span>
                              <Info
                                className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-indigo-600"
                                aria-hidden="true"
                              />
                            </span>
                            <StatusBadge status={kpi.benchmark_status} />
                          </div>

                          <div className="mt-3 flex items-baseline gap-2">
                            <span className="text-2xl font-bold tabular-nums tracking-tight text-slate-900">
                              {formatKpiValue(kpi.value, kpi.kpi_key)}
                            </span>
                            <span className="text-xs font-medium text-slate-400">
                              {kpi.fiscal_year}
                            </span>
                          </div>

                          <p className="mt-2 truncate font-mono text-[11px] text-slate-500">
                            {kpi.formula_with_values}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                          <SourceCitation
                            label={kpi.source_page ?? `${data.filing_type} (pending)`}
                            href={data.filing_url}
                          />
                          <span className="shrink-0 font-medium text-indigo-600 transition-transform group-hover:translate-x-0.5">
                            Learn more →
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </>
        )}

        {/* ================= TAB 2: FINANCIALS ================= */}
        {activeTab === "financials" && (
          <div className="space-y-6">
            {last3Years.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
                Audited 3-year financial statements are pending PDF ingestion via{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
                  backend/pipeline.py
                </code>
                . Zero fabricated figures are shown.
              </div>
            ) : (
              <>
                <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <TrendBars
                    title="Revenue"
                    values={last3Years.map((r) => ({
                      fy: r.fiscal_year,
                      value: r.revenue,
                      source_page: r.source_page,
                    }))}
                  />
                  <TrendBars
                    title="EBITDA"
                    values={last3Years.map((r) => ({
                      fy: r.fiscal_year,
                      value: r.ebitda,
                      source_page: r.source_page,
                    }))}
                  />
                  <TrendBars
                    title="Profit After Tax (PAT)"
                    values={last3Years.map((r) => ({
                      fy: r.fiscal_year,
                      value: r.pat,
                      source_page: r.source_page,
                    }))}
                  />
                  <TrendBars
                    title="Operating Cash Flow"
                    values={last3Years.map((r) => ({
                      fy: r.fiscal_year,
                      value: r.ocf,
                      source_page: r.source_page,
                    }))}
                  />
                </section>

                <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-base font-bold tracking-tight text-slate-900">
                      3-Year Audited Financial Inputs (INR Crores)
                    </h2>
                    <SourceCitation
                      label={`${data.filing_type} Financial Statements`}
                      href={data.filing_url}
                    />
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Line Item</th>
                          {last3Years.map((row) => (
                            <th
                              key={row.fiscal_year}
                              className="px-3 py-2 text-right font-semibold"
                            >
                              <div>{row.fiscal_year}</div>
                              <div className="text-[10px] font-normal text-slate-400">
                                {row.source_page}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 tabular-nums text-slate-700">
                        {[
                          { label: "Revenue", field: "revenue" },
                          { label: "EBITDA", field: "ebitda" },
                          { label: "EBIT", field: "ebit" },
                          { label: "PAT", field: "pat" },
                          { label: "Total Debt", field: "total_debt" },
                          { label: "Shareholders' Equity", field: "equity" },
                          { label: "Operating Cash Flow (OCF)", field: "ocf" },
                          { label: "Capital Expenditures", field: "capex" },
                          {
                            label: "Accounts Receivable",
                            field: "accounts_receivable",
                          },
                        ].map((metric) => (
                          <tr key={metric.field} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2 font-medium text-slate-800">
                              {metric.label}
                            </td>
                            {last3Years.map((row) => {
                              const val =
                                row[metric.field as keyof typeof row] as
                                  | number
                                  | null;
                              return (
                                <td
                                  key={row.fiscal_year}
                                  className="px-3 py-2 text-right"
                                >
                                  {val !== null
                                    ? val.toLocaleString("en-IN", {
                                        minimumFractionDigits: 1,
                                        maximumFractionDigits: 2,
                                      })
                                    : "—"}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {/* ================= TAB 3: OBJECTS & RISKS ================= */}
        {activeTab === "objects" && (
          <div className="space-y-6">
            {/* Fresh Issue vs OFS + Promoter Holding */}
            <section className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    Fresh Issue vs. Offer for Sale (OFS)
                  </h2>
                  <SourceCitation
                    label={`${data.filing_type} Objects`}
                    href={data.filing_url}
                  />
                </div>
                {freshPct !== null &&
                data.fresh_issue_cr !== null &&
                data.ofs_cr !== null ? (
                  <div className="mt-4 space-y-3">
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="bg-slate-900"
                        style={{ width: `${freshPct}%` }}
                      />
                      <div
                        className="bg-slate-400"
                        style={{ width: `${100 - freshPct}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-slate-500">Fresh Issue ({freshPct}%)</div>
                        <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
                          ₹{data.fresh_issue_cr!.toLocaleString("en-IN")} Cr
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-slate-500">OFS ({100 - freshPct}%)</div>
                        <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
                          ₹{data.ofs_cr!.toLocaleString("en-IN")} Cr
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs leading-relaxed text-slate-500">
                    Exact Fresh Issue vs. OFS split will populate after parsing
                    the official {data.filing_type} PDF.
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    Promoter Holding (Pre / Post Issue)
                  </h2>
                  <SourceCitation
                    label={data.promoter_citation ?? `${data.filing_type} Capital Structure`}
                    href={data.filing_url}
                  />
                </div>
                {data.promoter_holding_pre !== undefined &&
                data.promoter_holding_pre !== null ? (
                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-slate-500">Pre-Issue Holding</div>
                      <div className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">
                        {data.promoter_holding_pre.toFixed(1)}%
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-slate-500">Post-Issue Holding</div>
                      <div className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">
                        {data.promoter_holding_post !== undefined &&
                        data.promoter_holding_post !== null
                          ? `${data.promoter_holding_post.toFixed(1)}%`
                          : "—"}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs leading-relaxed text-slate-500">
                    Pre-issue and post-issue promoter shareholding percentages
                    will populate once the official {data.filing_type} PDF is
                    ingested.
                  </p>
                )}
              </div>
            </section>

            {/* Use of Proceeds & Top 5 Risks */}
            <section className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold tracking-tight text-slate-900">
                  Use of Proceeds (Objects of the Issue)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Stated deployment of fresh issue proceeds disclosed in the filing.
                </p>
                <ul className="mt-4 space-y-4">
                  {data.objects_of_the_issue.map((obj) => (
                    <li
                      key={obj.title}
                      className="border-l-2 border-slate-300 pl-3.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {obj.title}
                        </span>
                        <SourceCitation
                          label={obj.source_page}
                          href={obj.source_url ?? data.filing_url}
                        />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {obj.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold tracking-tight text-slate-900">
                  Top Disclosed Risk Factors
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Up to top 5 risk disclosures with mandatory page/section citations.
                </p>
                <ul className="mt-4 space-y-4">
                  {data.top_risk_factors.slice(0, 5).map((risk) => (
                    <li
                      key={risk.title}
                      className="border-l-2 border-rose-300 pl-3.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {risk.title}
                        </span>
                        <SourceCitation
                          label={risk.source_page}
                          href={risk.source_url ?? data.filing_url}
                        />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {risk.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        )}

        {/* ================= TAB 4: PEER COMPARISON ================= */}
        {activeTab === "peers" && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-base font-bold tracking-tight text-slate-900">
                  Listed Peer Comparison
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Click any column header to sort valuation and profitability
                  multiples (sourced from Basis for Issue Price disclosures).
                </p>
              </div>
              <SourceCitation
                label={`${data.filing_type} Basis for Issue Price`}
                href={data.filing_url}
              />
            </div>

            {sortedPeers.length === 0 ? (
              <div className="mt-6 rounded-lg border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                Peer comparison table will populate automatically once the
                official {data.filing_type} PDF Basis for Issue Price table is
                ingested. Zero unverified peer figures are displayed.
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Company</th>
                      {[
                        { field: "pe_ratio" as PeerSortField, label: "P/E (x)" },
                        { field: "pb_ratio" as PeerSortField, label: "P/B (x)" },
                        { field: "roe_pct" as PeerSortField, label: "ROE (%)" },
                        {
                          field: "ebitda_margin_pct" as PeerSortField,
                          label: "EBITDA %",
                        },
                        {
                          field: "revenue_cr" as PeerSortField,
                          label: "Revenue (Cr)",
                        },
                      ].map((col) => (
                        <th key={col.field} className="px-3 py-2 text-right font-semibold">
                          <button
                            type="button"
                            onClick={() => togglePeerSort(col.field)}
                            className="inline-flex items-center gap-1 hover:text-slate-900"
                          >
                            {col.label}
                            <ArrowUpDown className="h-3 w-3 text-slate-400" aria-hidden="true" />
                          </button>
                        </th>
                      ))}
                      <th className="px-3 py-2 font-semibold">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums text-slate-700">
                    {sortedPeers.map((peer) => (
                      <tr
                        key={peer.company_name}
                        className={
                          peer.is_issuer ? "bg-slate-50 font-semibold" : "hover:bg-slate-50/70"
                        }
                      >
                        <td className="px-3 py-2.5 text-slate-900">
                          <div>{peer.company_name}</div>
                          {peer.ticker && (
                            <div className="font-mono text-[10px] font-normal text-slate-500">
                              {peer.ticker}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {peer.pe_ratio !== null ? `${peer.pe_ratio.toFixed(1)}x` : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {peer.pb_ratio !== null ? `${peer.pb_ratio.toFixed(2)}x` : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {peer.roe_pct !== null ? `${peer.roe_pct.toFixed(1)}%` : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {peer.ebitda_margin_pct !== null
                            ? `${peer.ebitda_margin_pct.toFixed(1)}%`
                            : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {peer.revenue_cr !== null
                            ? `₹${peer.revenue_cr.toLocaleString("en-IN")}`
                            : "—"}
                        </td>
                        <td className="px-3 py-2.5">
                          <SourceCitation
                            label={peer.source_page}
                            href={data.filing_url}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Slide-over Embedded KPI Learning Guide Drawer */}
      <KpiLearningDrawer
        kpi={selectedKpi}
        guide={selectedGuide}
        companyName={data.company_name}
        onClose={() => setSelectedKey(null)}
      />
    </div>
  );
}
