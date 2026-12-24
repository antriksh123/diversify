"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { PortfolioHolding } from "@/lib/types";
import {
  calculateListingGain,
  calculateTotalGain,
  computePortfolioSummary,
  formatInr,
  formatPct,
} from "@/lib/portfolio-math";
import DisclaimerBanner from "./DisclaimerBanner";

const STORAGE_KEY = "diversify_ipo_portfolio_v1";

/**
 * Storage adapter isolated so migrating from localStorage to
 * Supabase Auth + `portfolio_holdings` table only requires swapping these 3 helpers.
 */
function loadPortfolioEntries(fallback: PortfolioHolding[]): PortfolioHolding[] {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved) as PortfolioHolding[];
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function savePortfolioEntries(entries: PortfolioHolding[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

function clearPortfolioEntries(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function csvCell(val: string | number | null): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function gainColorClass(value: number | null): string {
  if (value === null || value === 0) return "text-slate-700";
  return value > 0 ? "text-emerald-700" : "text-rose-700";
}

interface HoldingFormState {
  company_name: string;
  allotment_date: string;
  issue_price: string;
  lots: string;
  quantity: string;
  listing_price: string;
  current_price: string;
}

const EMPTY_FORM: HoldingFormState = {
  company_name: "",
  allotment_date: new Date().toISOString().slice(0, 10),
  issue_price: "",
  lots: "1",
  quantity: "",
  listing_price: "",
  current_price: "",
};

interface PortfolioClientProps {
  initialHoldings: PortfolioHolding[];
}

export default function PortfolioClient({
  initialHoldings,
}: PortfolioClientProps) {
  const [holdings, setHoldings] = useState<PortfolioHolding[]>(initialHoldings);
  const [hydrated, setHydrated] = useState(false);

  // Add / Edit modal state
  const [modalMode, setModalMode] = useState<"add" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<HoldingFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deletingHolding, setDeletingHolding] =
    useState<PortfolioHolding | null>(null);

  useEffect(() => {
    setHoldings(loadPortfolioEntries(initialHoldings));
    setHydrated(true);
  }, [initialHoldings]);

  useEffect(() => {
    if (!hydrated) return;
    savePortfolioEntries(holdings);
  }, [holdings, hydrated]);

  useEffect(() => {
    if (!modalMode && !deletingHolding) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalMode(null);
        setDeletingHolding(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalMode, deletingHolding]);

  const summary = useMemo(() => computePortfolioSummary(holdings), [holdings]);

  function openAddModal() {
    setForm({
      ...EMPTY_FORM,
      allotment_date: new Date().toISOString().slice(0, 10),
    });
    setEditingId(null);
    setFormError(null);
    setModalMode("add");
  }

  function openEditModal(h: PortfolioHolding) {
    setForm({
      company_name: h.company_name,
      allotment_date: h.allotment_date,
      issue_price: String(h.issue_price),
      lots: String(h.lots),
      quantity: String(h.quantity),
      listing_price: String(h.listing_price),
      current_price: String(h.current_price),
    });
    setEditingId(h.id);
    setFormError(null);
    setModalMode("edit");
  }

  function handleSaveModal(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const issue = Number(form.issue_price);
    const qty = Number(form.quantity);
    const lotsNum = Number(form.lots);
    const listing = Number(form.listing_price || form.current_price);
    const current = Number(form.current_price || form.listing_price);

    if (!form.company_name.trim()) {
      setFormError("Enter a company name.");
      return;
    }
    if (!form.allotment_date) {
      setFormError("Select an allotment date.");
      return;
    }
    if (!Number.isFinite(issue) || issue <= 0) {
      setFormError("Issue price must be a positive number.");
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError("Quantity (shares) must be a positive number.");
      return;
    }
    if (!Number.isFinite(current) || current < 0 || !Number.isFinite(listing) || listing < 0) {
      setFormError("Enter valid non-negative listing and current prices.");
      return;
    }

    if (modalMode === "edit" && editingId) {
      setHoldings((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                company_name: form.company_name.trim(),
                allotment_date: form.allotment_date,
                issue_price: issue,
                lots: Number.isFinite(lotsNum) && lotsNum > 0 ? lotsNum : 1,
                quantity: qty,
                listing_price: listing,
                current_price: current,
              }
            : item
        )
      );
    } else {
      const entry: PortfolioHolding = {
        id: `holding-${Date.now()}`,
        company_name: form.company_name.trim(),
        slug: null,
        allotment_date: form.allotment_date,
        issue_price: issue,
        lots: Number.isFinite(lotsNum) && lotsNum > 0 ? lotsNum : 1,
        quantity: qty,
        listing_price: listing,
        current_price: current,
      };
      setHoldings((prev) => [entry, ...prev]);
    }

    setModalMode(null);
    setEditingId(null);
  }

  function handleConfirmDelete() {
    if (!deletingHolding) return;
    setHoldings((prev) => prev.filter((item) => item.id !== deletingHolding.id));
    setDeletingHolding(null);
  }

  function handleResetSample() {
    setHoldings(initialHoldings);
    clearPortfolioEntries();
  }

  function handleExportCsv() {
    const headers = [
      "Company Name",
      "Allotment Date",
      "Lots",
      "Quantity",
      "Issue Price (INR)",
      "Listing Price (INR)",
      "Current Price (INR)",
      "Invested (INR)",
      "Current Value (INR)",
      "Listing Gain (INR)",
      "Listing Gain (%)",
      "Overall Gain (INR)",
      "Overall Gain (%)",
    ];

    const rows = holdings.map((h) => {
      const listing = calculateListingGain(h.issue_price, h.listing_price, h.quantity);
      const total = calculateTotalGain(h.issue_price, h.current_price, h.quantity);
      return [
        h.company_name,
        h.allotment_date,
        h.lots,
        h.quantity,
        h.issue_price,
        h.listing_price,
        h.current_price,
        total.invested,
        total.currentValue,
        listing.rupeeGain,
        listing.percentGain ?? "",
        total.rupeeGain,
        total.percentGain ?? "",
      ]
        .map(csvCell)
        .join(",");
    });

    const csvContent = [headers.map(csvCell).join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `diversify-ipo-portfolio-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <header className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              IPO Allotment Portfolio Tracker
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Log allotted IPOs locally in your browser to track invested
              capital, listing gains, overall gains, and annualized XIRR using
              deterministic calculations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openAddModal}
              className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              + Add Allotment
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={holdings.length === 0}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleResetSample}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Reset sample
            </button>
          </div>
        </div>

        <DisclaimerBanner variant="header" />
      </header>

      {/* Summary KPI Cards */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Total Invested</div>
          <div className="mt-1.5 text-xl font-bold tabular-nums text-slate-900">
            {formatInr(summary.totalInvested)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {holdings.length} allotted IPO{holdings.length === 1 ? "" : "s"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Current Value</div>
          <div className="mt-1.5 text-xl font-bold tabular-nums text-slate-900">
            {formatInr(summary.currentValue)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Based on entered prices
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Listing Gain</div>
          <div
            className={`mt-1.5 text-xl font-bold tabular-nums ${gainColorClass(
              summary.listingGainRs
            )}`}
          >
            {formatInr(summary.listingGainRs, true)}
          </div>
          <div
            className={`mt-0.5 text-xs font-medium tabular-nums ${gainColorClass(
              summary.listingGainPct
            )}`}
          >
            {formatPct(summary.listingGainPct, true)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Overall Gain</div>
          <div
            className={`mt-1.5 text-xl font-bold tabular-nums ${gainColorClass(
              summary.overallGainRs
            )}`}
          >
            {formatInr(summary.overallGainRs, true)}
          </div>
          <div
            className={`mt-0.5 text-xs font-medium tabular-nums ${gainColorClass(
              summary.overallGainPct
            )}`}
          >
            {formatPct(summary.overallGainPct, true)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">XIRR (p.a.)</div>
          <div
            className={`mt-1.5 text-xl font-bold tabular-nums ${gainColorClass(
              summary.xirrPct
            )}`}
          >
            {formatPct(summary.xirrPct, true)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Newton-Raphson · ACT/365
          </div>
        </div>
      </section>

      {/* Holdings Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">
              Allotted IPO Holdings
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Persisted in browser local storage (ready to migrate to Supabase
              Auth + tables later).
            </p>
          </div>
          <span className="text-xs text-slate-500">
            {holdings.length} record{holdings.length === 1 ? "" : "s"}
          </span>
        </div>

        {holdings.length === 0 ? (
          <div className="mt-6 rounded-lg border border-dashed border-slate-200 p-8 text-center">
            <p className="text-sm text-slate-600">
              No IPO allotments logged yet.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-3 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              + Add Your First Allotment
            </button>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Company</th>
                  <th className="px-3 py-2 font-semibold">Allotment Date</th>
                  <th className="px-3 py-2 text-right font-semibold">Qty / Lots</th>
                  <th className="px-3 py-2 text-right font-semibold">Issue</th>
                  <th className="px-3 py-2 text-right font-semibold">Listing</th>
                  <th className="px-3 py-2 text-right font-semibold">Current</th>
                  <th className="px-3 py-2 text-right font-semibold">Invested</th>
                  <th className="px-3 py-2 text-right font-semibold">Listing Gain</th>
                  <th className="px-3 py-2 text-right font-semibold">Overall Gain</th>
                  <th className="px-3 py-2 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {holdings.map((h) => {
                  const listing = calculateListingGain(
                    h.issue_price,
                    h.listing_price,
                    h.quantity
                  );
                  const total = calculateTotalGain(
                    h.issue_price,
                    h.current_price,
                    h.quantity
                  );
                  return (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        {h.slug ? (
                          <Link
                            href={`/ipo/${h.slug}`}
                            className="text-indigo-700 hover:underline"
                          >
                            {h.company_name}
                          </Link>
                        ) : (
                          h.company_name
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {h.allotment_date}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {h.quantity} ({h.lots}L)
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {formatInr(h.issue_price)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {formatInr(h.listing_price)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-slate-900">
                        {formatInr(h.current_price)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {formatInr(total.invested)}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-medium ${gainColorClass(
                          listing.rupeeGain
                        )}`}
                      >
                        <div>{formatInr(listing.rupeeGain, true)}</div>
                        <div className="text-[11px] font-normal">
                          {formatPct(listing.percentGain, true)}
                        </div>
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-medium ${gainColorClass(
                          total.rupeeGain
                        )}`}
                      >
                        <div>{formatInr(total.rupeeGain, true)}</div>
                        <div className="text-[11px] font-normal">
                          {formatPct(total.percentGain, true)}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(h)}
                            className="rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingHolding(h)}
                            className="rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-rose-700 hover:border-rose-200 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Allotment Modal */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="holding-modal-title"
        >
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => setModalMode(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3
              id="holding-modal-title"
              className="text-lg font-bold tracking-tight text-slate-900"
            >
              {modalMode === "edit" ? "Edit Allotted IPO" : "Add Allotted IPO"}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              All values are saved locally in your browser.
            </p>

            <form onSubmit={handleSaveModal} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Company Name
                </label>
                <input
                  type="text"
                  value={form.company_name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, company_name: e.target.value }))
                  }
                  placeholder="e.g., Kaveri Grid Solutions Ltd"
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Allotment Date
                </label>
                <input
                  type="date"
                  value={form.allotment_date}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      allotment_date: e.target.value,
                    }))
                  }
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Issue Price (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={form.issue_price}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, issue_price: e.target.value }))
                  }
                  placeholder="405"
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Lots
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.lots}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, lots: e.target.value }))
                  }
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Quantity (Shares)
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.quantity}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, quantity: e.target.value }))
                  }
                  placeholder="37"
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Listing Price (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={form.listing_price}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, listing_price: e.target.value }))
                  }
                  placeholder="440"
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Current Price (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={form.current_price}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, current_price: e.target.value }))
                  }
                  placeholder="455"
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {formError && (
                <div className="sm:col-span-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="mt-2 flex items-center justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {modalMode === "edit" ? "Save Changes" : "Add Allotment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingHolding && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <button
            type="button"
            aria-label="Cancel deletion"
            onClick={() => setDeletingHolding(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3
              id="delete-modal-title"
              className="text-base font-bold text-slate-900"
            >
              Delete Allotment?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Remove{" "}
              <span className="font-semibold text-slate-900">
                {deletingHolding.company_name}
              </span>{" "}
              ({deletingHolding.quantity} shares allotted on{" "}
              {deletingHolding.allotment_date}) from your local portfolio?
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingHolding(null)}
                className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-md bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
