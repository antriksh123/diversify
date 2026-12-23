"use client";

import { useEffect } from "react";
import { ComputedKPI, KpiLearningGuideEntry } from "@/lib/types";
import { formatKpiValue } from "@/lib/kpi-guide";
import StatusBadge from "./StatusBadge";

interface KpiLearningDrawerProps {
  kpi: ComputedKPI | null;
  guide: KpiLearningGuideEntry | null;
  companyName: string;
  onClose: () => void;
}

export default function KpiLearningDrawer({
  kpi,
  guide,
  companyName,
  onClose,
}: KpiLearningDrawerProps) {
  useEffect(() => {
    if (!kpi) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [kpi, onClose]);

  if (!kpi || !guide) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kpi-drawer-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close learning guide drawer"
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] transition-opacity"
      />

      {/* Slide-over panel */}
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col overflow-hidden bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="border-b border-slate-200 px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                {guide.category} · Embedded Learning Guide
              </p>
              <h2
                id="kpi-drawer-title"
                className="mt-1 text-xl font-bold tracking-tight text-slate-900"
              >
                {guide.display_name}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {companyName} · {kpi.fiscal_year}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Close panel"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.75}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-3xl font-bold tabular-nums tracking-tight text-slate-900">
              {formatKpiValue(kpi.value, kpi.kpi_key)}
            </span>
            <StatusBadge status={kpi.benchmark_status} />
            {kpi.source_page && (
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
                <svg
                  className="h-3.5 w-3.5 text-slate-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.75}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
                  />
                </svg>
                {kpi.source_page}
              </span>
            )}
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Plain-English Explanation */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Plain-English Explanation
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {guide.plain_english}
            </p>
          </section>

          {/* Formula with Actual Plugged-in Values */}
          <section className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Formula &amp; Actual Computation
            </h3>
            <p className="mt-2 font-mono text-xs text-slate-600">
              {guide.formula}
            </p>
            <div className="mt-2.5 rounded-md border border-slate-200 bg-white px-3 py-2.5 font-mono text-sm font-medium text-slate-900 break-words">
              {kpi.formula_with_values}
            </div>
            {kpi.status_note && (
              <p className="mt-2 text-xs text-slate-600">{kpi.status_note}</p>
            )}
          </section>

          {/* Evaluation Rubric: Good vs Watch vs Red Flag */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Benchmark Rubric (Neutral Reference)
            </h3>
            <div className="mt-2.5 space-y-2.5">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                <div className="text-xs font-semibold text-emerald-800">
                  Healthy
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-emerald-900/90">
                  {guide.good_range}
                </p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
                <div className="text-xs font-semibold text-amber-800">
                  Watch
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-amber-900/90">
                  {guide.watch_range}
                </p>
              </div>
              <div className="rounded-lg border border-rose-200 bg-rose-50/70 px-3.5 py-2.5">
                <div className="text-xs font-semibold text-rose-800">
                  Red Flag
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-rose-900/90">
                  {guide.bad_range}
                </p>
              </div>
            </div>
          </section>

          {/* Common Accounting Traps */}
          <section className="rounded-lg border border-amber-200/80 bg-amber-50/40 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-900">
              When This Metric Lies (Common Traps)
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {guide.common_traps}
            </p>
          </section>

          {/* Sector Caveats */}
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Sector Caveats &amp; Overrides
            </h3>
            {kpi.sector_note && (
              <div className="mt-2 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-900">
                {kpi.sector_note}
              </div>
            )}
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {guide.sector_caveats}
            </p>
          </section>
        </div>

        {/* Drawer Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3 text-[11px] leading-snug text-slate-500">
          Deterministic Python calculation from audited filing line items.
          Educational reference only — not investment advice.
        </div>
      </aside>
    </div>
  );
}
