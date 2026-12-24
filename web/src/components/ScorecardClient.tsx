"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CompanyScorecardPayload,
  ComputedKPI,
  KpiLearningGuideEntry,
} from "@/lib/types";
import { KPI_CATEGORIES, formatKpiValue } from "@/lib/kpi-guide";
import DisclaimerBanner from "./DisclaimerBanner";
import StatusBadge from "./StatusBadge";
import KpiLearningDrawer from "./KpiLearningDrawer";

interface ScorecardClientProps {
  data: CompanyScorecardPayload;
  guideMap: Record<string, KpiLearningGuideEntry>;
}

export default function ScorecardClient({
  data,
  guideMap,
}: ScorecardClientProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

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

  return (
    <div className="bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              <span aria-hidden="true">←</span>
              Back to IPO List
            </Link>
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
                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-700">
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

            {/* Neutral Status Summary Counts */}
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
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8 space-y-10">
        {/* Instruction hint */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
          <p className="text-sm text-slate-600">
            Click any KPI card below to open the{" "}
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

        {/* 5 KPI Category Sections */}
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
                        <span className="text-sm font-semibold text-slate-800 group-hover:text-indigo-700">
                          {guide.display_name}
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

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                        {kpi.source_page ?? "Filing cited"}
                      </span>
                      <span className="font-medium text-indigo-600 group-hover:translate-x-0.5 transition-transform">
                        Learn more →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        {/* Filing Disclosures: Risk Factors & Objects of the Issue */}
        <section className="grid gap-6 pt-2 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              Top Disclosed Risk Factors
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Extracted verbatim-grounded disclosures with filing page citations.
            </p>
            <ul className="mt-4 space-y-4">
              {data.top_risk_factors.map((risk) => (
                <li
                  key={risk.title}
                  className="border-l-2 border-rose-300 pl-3.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {risk.title}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {risk.source_page}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {risk.detail}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              Objects of the Issue
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Stated uses of proceeds disclosed in the filing.
            </p>
            <ul className="mt-4 space-y-4">
              {data.objects_of_the_issue.map((obj) => (
                <li
                  key={obj.title}
                  className="border-l-2 border-indigo-300 pl-3.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {obj.title}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {obj.source_page}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {obj.detail}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Raw Audited Financial Snapshot Table */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              Audited Financial Inputs (INR Crores)
            </h2>
            <span className="text-xs text-slate-500">
              Source values used by deterministic Python KPI engine
            </span>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Line Item</th>
                  {data.raw_financials.map((row) => (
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
                  { label: "Accounts Receivable", field: "accounts_receivable" },
                ].map((metric) => (
                  <tr key={metric.field} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-medium text-slate-800">
                      {metric.label}
                    </td>
                    {data.raw_financials.map((row) => {
                      const val =
                        row[metric.field as keyof typeof row] as number | null;
                      return (
                        <td key={row.fiscal_year} className="px-3 py-2 text-right">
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
