"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Bookmark, Briefcase, Lock, LogOut, ShieldCheck } from "lucide-react";
import { IpoListItem, PortfolioHolding } from "@/lib/types";
import {
  calculateListingGain,
  calculateTotalGain,
  computePortfolioSummary,
  formatInr,
  formatPct,
} from "@/lib/portfolio-math";
import {
  ActiveSession,
  LOCAL_PORTFOLIO_KEY,
  loadLocalSession,
  loadLocalWatchlist,
  saveLocalSession,
  saveLocalWatchlist,
} from "@/lib/auth-state";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import DisclaimerBanner from "./DisclaimerBanner";
import AuthModal from "./AuthModal";

function loadPortfolioEntries(fallback: PortfolioHolding[]): PortfolioHolding[] {
  try {
    const saved = window.localStorage.getItem(LOCAL_PORTFOLIO_KEY);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved) as PortfolioHolding[];
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function savePortfolioEntries(entries: PortfolioHolding[]): void {
  try {
    window.localStorage.setItem(LOCAL_PORTFOLIO_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

function csvCell(val: string | number | null): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function gainColorClass(value: number | null): string {
  if (value === null || value === 0) return "text-slate-700";
  return value > 0 ? "text-emerald-700" : "text-rose-700";
}

interface PortfolioClientProps {
  initialHoldings: PortfolioHolding[];
  allIpos: IpoListItem[];
}

export default function PortfolioClient({
  initialHoldings,
  allIpos,
}: PortfolioClientProps) {
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [subTab, setSubTab] = useState<"portfolio" | "watchlist">("portfolio");

  const [holdings, setHoldings] = useState<PortfolioHolding[]>(initialHoldings);
  const [watchlistSlugs, setWatchlistSlugs] = useState<string[]>([]);

  // Add / Edit modal
  const listedIpos = useMemo(
    () => allIpos.filter((i) => i.status === "Listed"),
    [allIpos]
  );
  const [modalMode, setModalMode] = useState<"add" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [lotsCount, setLotsCount] = useState<number>(1);
  const [manualShares, setManualShares] = useState<string>("");
  const [issuePriceInput, setIssuePriceInput] = useState<string>("");
  const [listingPriceInput, setListingPriceInput] = useState<string>("");
  const [currentPriceInput, setCurrentPriceInput] = useState<string>("");
  const [allotmentDateInput, setAllotmentDateInput] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingHolding, setDeletingHolding] =
    useState<PortfolioHolding | null>(null);

  const selectedIpo = useMemo(
    () => listedIpos.find((i) => i.slug === selectedSlug) ?? null,
    [listedIpos, selectedSlug]
  );

  // Sync auth state on mount
  useEffect(() => {
    const syncAuth = async () => {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          setSession({
            id: data.session.user.id,
            label:
              data.session.user.phone || data.session.user.email || "Signed in",
            provider: "phone_otp",
          });
          setAuthChecked(true);
          return;
        }
      }
      setSession(loadLocalSession());
      setAuthChecked(true);
    };
    void syncAuth();
    window.addEventListener("diversify-auth-change", syncAuth);
    return () => window.removeEventListener("diversify-auth-change", syncAuth);
  }, []);

  // Load holdings & watchlist whenever session changes
  useEffect(() => {
    if (!session) return;
    setHoldings(loadPortfolioEntries(initialHoldings));
    setWatchlistSlugs(loadLocalWatchlist());

    const onWatchlistChange = () => setWatchlistSlugs(loadLocalWatchlist());
    window.addEventListener("diversify-watchlist-change", onWatchlistChange);
    return () =>
      window.removeEventListener("diversify-watchlist-change", onWatchlistChange);
  }, [session, initialHoldings]);

  useEffect(() => {
    if (!session) return;
    savePortfolioEntries(holdings);
  }, [holdings, session]);

  const summary = useMemo(() => computePortfolioSummary(holdings), [holdings]);

  const watchlistItems = useMemo(
    () => allIpos.filter((ipo) => watchlistSlugs.includes(ipo.slug)),
    [allIpos, watchlistSlugs]
  );

  function openAddModal() {
    const defaultIpo = listedIpos[0];
    setEditingId(null);
    setSelectedSlug(defaultIpo?.slug ?? "");
    setLotsCount(1);
    setManualShares(
      defaultIpo?.lot_size ? String(defaultIpo.lot_size) : ""
    );
    setIssuePriceInput(
      defaultIpo?.issue_price ? String(defaultIpo.issue_price) : ""
    );
    const refPrice = defaultIpo?.current_price ?? defaultIpo?.listing_price ?? defaultIpo?.issue_price;
    setListingPriceInput(refPrice ? String(refPrice) : "");
    setCurrentPriceInput(refPrice ? String(refPrice) : "");
    setAllotmentDateInput(
      defaultIpo?.allotment_date ?? defaultIpo?.listing_date ?? new Date().toISOString().slice(0, 10)
    );
    setFormError(null);
    setModalMode("add");
  }

  function openEditModal(h: PortfolioHolding) {
    setEditingId(h.id);
    setSelectedSlug(h.slug ?? "");
    setLotsCount(h.lots || 1);
    setManualShares(String(h.quantity));
    setIssuePriceInput(String(h.issue_price));
    setListingPriceInput(String(h.listing_price));
    setCurrentPriceInput(String(h.current_price));
    setAllotmentDateInput(h.allotment_date);
    setFormError(null);
    setModalMode("edit");
  }

  function handleIpoSelect(newSlug: string) {
    setSelectedSlug(newSlug);
    const ipo = listedIpos.find((i) => i.slug === newSlug);
    if (!ipo) return;
    setLotsCount(1);
    if (ipo.lot_size) setManualShares(String(ipo.lot_size));
    if (ipo.issue_price) setIssuePriceInput(String(ipo.issue_price));
    const refPrice = ipo.current_price ?? ipo.listing_price ?? ipo.issue_price;
    if (refPrice) {
      setListingPriceInput(String(refPrice));
      setCurrentPriceInput(String(refPrice));
    }
    if (ipo.allotment_date || ipo.listing_date) {
      setAllotmentDateInput(ipo.allotment_date ?? ipo.listing_date!);
    }
  }

  function handleSave(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const ipoName = selectedIpo?.company_name ?? "Allotted IPO";
    const issue = Number(issuePriceInput);
    const computedShares = selectedIpo?.lot_size
      ? selectedIpo.lot_size * lotsCount
      : Number(manualShares);
    const listing = Number(listingPriceInput || currentPriceInput);
    const current = Number(currentPriceInput || listingPriceInput);

    if (!Number.isFinite(issue) || issue <= 0) {
      setFormError("Issue price must be a positive number.");
      return;
    }
    if (!Number.isFinite(computedShares) || computedShares <= 0) {
      setFormError("Select lots or enter a valid number of allotted shares.");
      return;
    }
    if (!Number.isFinite(current) || current < 0) {
      setFormError("Enter a valid current price.");
      return;
    }

    if (modalMode === "edit" && editingId) {
      setHoldings((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                company_name: selectedIpo?.company_name ?? item.company_name,
                slug: selectedSlug || item.slug,
                lots: lotsCount,
                quantity: computedShares,
                issue_price: issue,
                listing_price: Number.isFinite(listing) ? listing : current,
                current_price: current,
                allotment_date: allotmentDateInput,
              }
            : item
        )
      );
    } else {
      const next: PortfolioHolding = {
        id: `holding-${Date.now()}`,
        company_name: ipoName,
        slug: selectedSlug || null,
        lots: lotsCount,
        quantity: computedShares,
        issue_price: issue,
        listing_price: Number.isFinite(listing) ? listing : current,
        current_price: current,
        allotment_date: allotmentDateInput,
      };
      setHoldings((prev) => [next, ...prev]);
    }
    setModalMode(null);
  }

  function handleExportCsv() {
    const headers = [
      "Company",
      "Allotment Date",
      "Lots",
      "Shares",
      "Issue Price",
      "Current Price",
      "Invested",
      "Current Value",
      "Unrealized P&L (INR)",
      "Unrealized P&L (%)",
    ];
    const rows = holdings.map((h) => {
      const total = calculateTotalGain(h.issue_price, h.current_price, h.quantity);
      return [
        h.company_name,
        h.allotment_date,
        h.lots,
        h.quantity,
        h.issue_price,
        h.current_price,
        total.invested,
        total.currentValue,
        total.rupeeGain,
        total.percentGain ?? "",
      ]
        .map(csvCell)
        .join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `diversify-portfolio-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSignOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut();
    saveLocalSession(null);
    setSession(null);
  }

  function removeWatchlistItem(slug: string) {
    const next = watchlistSlugs.filter((s) => s !== slug);
    saveLocalWatchlist(next);
    setWatchlistSlugs(next);
  }

  // Loading state
  if (!authChecked) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-40 animate-pulse rounded-xl bg-slate-200/70" />
      </div>
    );
  }

  // Auth Gate (Login ONLY prompted here or when saving to Watchlist)
  if (!session) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-800">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Sign in for IPO Portfolio &amp; Watchlist
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Browsing IPOs and IPO News is always 100% open. Sign in with Phone
            OTP, Google, or Email Magic Link to track allotted lots and save
            followed IPOs.
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Zero PAN, Aadhaar, or Demat linking required
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Sign in / Beta Preview
            </button>
          </div>
        </div>

        <DisclaimerBanner variant="header" />

        <AuthModal
          open={authOpen}
          reason="Access your private IPO Portfolio and Watchlist."
          onClose={() => setAuthOpen(false)}
          onAuthenticated={(s) => setSession(s)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              IPO Portfolio
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Signed in as{" "}
              <span className="font-semibold text-slate-900">{session.label}</span>
              {session.provider === "local_preview" && (
                <span className="ml-2 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                  Local Beta Storage
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {subTab === "portfolio" && (
              <>
                <button
                  type="button"
                  onClick={openAddModal}
                  className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  + Add Allotted IPO
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={holdings.length === 0}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  Export CSV
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>

        {/* 2 Sub-Tabs: My Portfolio | My Watchlist */}
        <div className="flex items-center gap-1 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setSubTab("portfolio")}
            className={`relative inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium ${
              subTab === "portfolio"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Briefcase className="h-4 w-4" aria-hidden="true" />
            <span>My Portfolio</span>
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] tabular-nums text-slate-700">
              {holdings.length}
            </span>
            {subTab === "portfolio" && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab("watchlist")}
            className={`relative inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium ${
              subTab === "watchlist"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Bookmark className="h-4 w-4" aria-hidden="true" />
            <span>My Watchlist</span>
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] tabular-nums text-slate-700">
              {watchlistItems.length}
            </span>
            {subTab === "watchlist" && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900" />
            )}
          </button>
        </div>
      </header>

      {/* ============ SUB-TAB 1: MY PORTFOLIO ============ */}
      {subTab === "portfolio" && (
        <div className="space-y-6">
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Total Invested</div>
              <div className="mt-1.5 text-xl font-bold tabular-nums text-slate-900">
                {formatInr(summary.totalInvested)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Current Value</div>
              <div className="mt-1.5 text-xl font-bold tabular-nums text-slate-900">
                {formatInr(summary.currentValue)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">
                Unrealized P&amp;L (₹ / %)
              </div>
              <div
                className={`mt-1.5 text-xl font-bold tabular-nums ${gainColorClass(
                  summary.overallGainRs
                )}`}
              >
                {formatInr(summary.overallGainRs, true)}
              </div>
              <div
                className={`text-xs font-medium tabular-nums ${gainColorClass(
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
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            {holdings.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No allotted IPOs logged yet. Click &quot;+ Add Allotted IPO&quot;
                above (no PAN or Demat linking required).
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Company</th>
                      <th className="px-3 py-2 font-semibold">Allotment</th>
                      <th className="px-3 py-2 text-right font-semibold">Lots / Shares</th>
                      <th className="px-3 py-2 text-right font-semibold">Issue</th>
                      <th className="px-3 py-2 text-right font-semibold">Current</th>
                      <th className="px-3 py-2 text-right font-semibold">Invested</th>
                      <th className="px-3 py-2 text-right font-semibold">Listing Gain</th>
                      <th className="px-3 py-2 text-right font-semibold">Unrealized P&amp;L</th>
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
                                className="hover:underline"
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
                            {h.lots} lot{h.lots === 1 ? "" : "s"} ({h.quantity} sh)
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-700">
                            {formatInr(h.issue_price)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-medium text-slate-900">
                            {formatInr(h.current_price)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-700">
                            {formatInr(total.invested)}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right ${gainColorClass(
                              listing.rupeeGain
                            )}`}
                          >
                            {formatInr(listing.rupeeGain, true)}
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
                            <div className="inline-flex gap-1.5">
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
                                className="rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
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
        </div>
      )}

      {/* ============ SUB-TAB 2: MY WATCHLIST ============ */}
      {subTab === "watchlist" && (
        <section className="space-y-3">
          {watchlistItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                Your watchlist is empty.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Click the bookmark icon on any Upcoming or Live IPO to track it here.
              </p>
              <Link
                href="/"
                className="mt-4 inline-block rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Browse IPOs
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {watchlistItems.map((ipo) => (
                <div
                  key={ipo.slug}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-medium">
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700">
                        {ipo.status}
                      </span>
                      <span className="text-slate-500">{ipo.sector}</span>
                    </div>
                    <Link
                      href={`/ipo/${ipo.slug}`}
                      className="mt-1 block text-sm font-bold text-slate-900 hover:underline"
                    >
                      {ipo.company_name}
                    </Link>
                    <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                      Price Band: {ipo.issue_price_label}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <Link
                      href={`/ipo/${ipo.slug}`}
                      className="text-xs font-semibold text-slate-900 hover:text-slate-600"
                    >
                      X-Ray →
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeWatchlistItem(ipo.slug)}
                      className="text-[11px] text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <DisclaimerBanner variant="header" />

      {/* Smart Add / Edit Modal (Smart Lot Dropdown, NO PAN/Demat) */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => setModalMode(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">
              {modalMode === "edit" ? "Edit Allotted IPO" : "Add Allotted IPO"}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Pick from Allotted/Listed IPOs and choose lots allotted — no PAN
              or Demat linking.
            </p>

            <form onSubmit={handleSave} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Select Allotted / Listed IPO
                </label>
                <select
                  value={selectedSlug}
                  onChange={(e) => handleIpoSelect(e.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
                >
                  {listedIpos.slice(0, 120).map((ipo) => (
                    <option key={ipo.slug} value={ipo.slug}>
                      {ipo.company_name}
                      {ipo.lot_size ? ` (1 lot = ${ipo.lot_size} sh)` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {selectedIpo?.lot_size ? (
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Lots / Shares Allotted (Smart Lot Dropdown)
                  </label>
                  <select
                    value={lotsCount}
                    onChange={(e) => setLotsCount(Number(e.target.value))}
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums focus:border-slate-400 focus:outline-none"
                  >
                    {Array.from({ length: 15 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} lot{n === 1 ? "" : "s"} ({n * selectedIpo.lot_size!} shares)
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Lots Allotted
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={lotsCount}
                      onChange={(e) => setLotsCount(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Shares Allotted
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={manualShares}
                      onChange={(e) => setManualShares(e.target.value)}
                      placeholder="e.g., 38"
                      className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm tabular-nums"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Issue Price (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  value={issuePriceInput}
                  onChange={(e) => setIssuePriceInput(e.target.value)}
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Current Price (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  value={currentPriceInput}
                  onChange={(e) => setCurrentPriceInput(e.target.value)}
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Listing Price (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  value={listingPriceInput}
                  onChange={(e) => setListingPriceInput(e.target.value)}
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Allotment Date
                </label>
                <input
                  type="date"
                  value={allotmentDateInput}
                  onChange={(e) => setAllotmentDateInput(e.target.value)}
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm"
                />
              </div>

              {formError && (
                <div className="sm:col-span-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="mt-2 flex justify-end gap-2 sm:col-span-2">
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

      {/* Delete Confirmation */}
      {deletingHolding && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            aria-label="Cancel"
            onClick={() => setDeletingHolding(null)}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">
              Delete Allotment?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Remove{" "}
              <span className="font-semibold text-slate-900">
                {deletingHolding.company_name}
              </span>{" "}
              from your portfolio?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingHolding(null)}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setHoldings((prev) =>
                    prev.filter((i) => i.id !== deletingHolding.id)
                  );
                  setDeletingHolding(null);
                }}
                className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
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
