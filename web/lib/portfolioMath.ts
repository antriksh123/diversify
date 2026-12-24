/**
 * Pure, deterministic portfolio math utilities for allotted IPO holdings.
 * Framework-agnostic TypeScript — safe to import in Server/Client Components,
 * API routes, or standalone unit tests.
 */

export interface ListingGainResult {
  rupeeGain: number;
  percentGain: number | null;
}

export interface TotalGainResult {
  invested: number;
  currentValue: number;
  rupeeGain: number;
  percentGain: number | null;
}

export interface DatedCashflow {
  /** Negative for outflows (e.g., -invested on allotment date), positive for inflows (e.g., +currentValue today). */
  amount: number;
  /** ISO date string (YYYY-MM-DD or full ISO timestamp) or Date object. */
  date: string | Date;
}

const MS_PER_DAY = 86_400_000;

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function toTimestampMs(date: string | Date): number | null {
  const parsed =
    date instanceof Date
      ? date
      : new Date(date.length === 10 ? `${date}T00:00:00` : date);
  const ms = parsed.getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Computes listing-day gain from issue price to listing price.
 * Returns `{ rupeeGain, percentGain }` where `percentGain` is `null` if invested amount is <= 0.
 */
export function calculateListingGain(
  issuePrice: number,
  listingPrice: number,
  quantity: number
): ListingGainResult {
  if (
    !Number.isFinite(issuePrice) ||
    !Number.isFinite(listingPrice) ||
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    return { rupeeGain: 0, percentGain: null };
  }

  const invested = issuePrice * quantity;
  const listingValue = listingPrice * quantity;
  const rupeeGain = listingValue - invested;
  const percentGain = invested > 0 ? (rupeeGain / invested) * 100 : null;

  return {
    rupeeGain: round2(rupeeGain),
    percentGain: percentGain !== null ? round2(percentGain) : null,
  };
}

/**
 * Computes overall holding value and gain from issue price to current price.
 * Returns `{ invested, currentValue, rupeeGain, percentGain }`.
 */
export function calculateTotalGain(
  issuePrice: number,
  currentPrice: number,
  quantity: number
): TotalGainResult {
  if (
    !Number.isFinite(issuePrice) ||
    !Number.isFinite(currentPrice) ||
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    return { invested: 0, currentValue: 0, rupeeGain: 0, percentGain: null };
  }

  const invested = issuePrice * quantity;
  const currentValue = currentPrice * quantity;
  const rupeeGain = currentValue - invested;
  const percentGain = invested > 0 ? (rupeeGain / invested) * 100 : null;

  return {
    invested: round2(invested),
    currentValue: round2(currentValue),
    rupeeGain: round2(rupeeGain),
    percentGain: percentGain !== null ? round2(percentGain) : null,
  };
}

/**
 * Implements Newton-Raphson XIRR (ACT/365) with a bisection fallback.
 *
 * Accepts dated cashflows (e.g., `-invested` on allotment date and `+currentValue` today).
 * Returns annualized percentage rounded to 2 decimals (e.g., `18.42` for 18.42% p.a.),
 * or `null` when:
 *   - Fewer than 2 valid cashflows exist
 *   - Cashflows do not contain both positive and negative amounts
 *   - Total elapsed holding window is < 1 day (same-day allotment guard)
 *   - Solver does not converge cleanly
 */
export function calculateXIRR(cashflows: DatedCashflow[]): number | null {
  if (!Array.isArray(cashflows) || cashflows.length < 2) {
    return null;
  }

  const normalized: { amount: number; ms: number }[] = [];
  let hasPositive = false;
  let hasNegative = false;

  for (const cf of cashflows) {
    if (!Number.isFinite(cf.amount) || cf.amount === 0) continue;
    const ms = toTimestampMs(cf.date);
    if (ms === null) continue;
    if (cf.amount > 0) hasPositive = true;
    if (cf.amount < 0) hasNegative = true;
    normalized.push({ amount: cf.amount, ms });
  }

  if (normalized.length < 2 || !hasPositive || !hasNegative) {
    return null;
  }

  const minMs = Math.min(...normalized.map((c) => c.ms));
  const maxMs = Math.max(...normalized.map((c) => c.ms));

  // Same-day / sub-day allotment guard (< 1 day held)
  if (maxMs - minMs < MS_PER_DAY) {
    return null;
  }

  const npv = (rate: number): number => {
    let sum = 0;
    for (const cf of normalized) {
      const years = (cf.ms - minMs) / (365 * MS_PER_DAY);
      sum += cf.amount / Math.pow(1 + rate, years);
    }
    return sum;
  };

  const dNpv = (rate: number): number => {
    let sum = 0;
    for (const cf of normalized) {
      const years = (cf.ms - minMs) / (365 * MS_PER_DAY);
      if (years === 0) continue;
      sum -= (years * cf.amount) / Math.pow(1 + rate, years + 1);
    }
    return sum;
  };

  // Primary: Newton-Raphson from a neutral 10% initial guess
  let rate = 0.1;
  for (let i = 0; i < 80; i++) {
    const f = npv(rate);
    if (!Number.isFinite(f)) break;
    if (Math.abs(f) < 1e-6) {
      return Number.isFinite(rate) ? round2(rate * 100) : null;
    }
    const df = dNpv(rate);
    if (!Number.isFinite(df) || Math.abs(df) < 1e-10) break;

    const next = rate - f / df;
    if (!Number.isFinite(next) || next <= -0.999 || next > 1000) break;
    if (Math.abs(next - rate) < 1e-7) {
      return round2(next * 100);
    }
    rate = next;
  }

  // Fallback: Bisection over [-95%, +5000%]
  let low = -0.95;
  let high = 50.0;
  let fLow = npv(low);
  const fHigh = npv(high);

  if (!Number.isFinite(fLow) || !Number.isFinite(fHigh) || fLow * fHigh > 0) {
    return null;
  }

  for (let i = 0; i < 120; i++) {
    const mid = (low + high) / 2;
    const fMid = npv(mid);
    if (!Number.isFinite(fMid)) return null;
    if (Math.abs(fMid) < 1e-6 || high - low < 1e-7) {
      return round2(mid * 100);
    }
    if (fLow * fMid <= 0) {
      high = mid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }

  return null;
}

export function formatInr(amount: number, showSign = false): string {
  const abs = Math.abs(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  if (amount < 0) return `-₹${abs}`;
  if (showSign && amount > 0) return `+₹${abs}`;
  return `₹${abs}`;
}

export function formatPct(value: number | null, showSign = false): string {
  if (value === null || !Number.isFinite(value)) return "N/A";
  const sign = showSign && value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}
