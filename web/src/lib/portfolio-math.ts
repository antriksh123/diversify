import { PortfolioHolding } from "./types";
import {
  calculateListingGain,
  calculateTotalGain,
  calculateXIRR,
  formatInr,
  formatPct,
  type DatedCashflow,
  type ListingGainResult,
  type TotalGainResult,
} from "../../lib/portfolioMath";

export {
  calculateListingGain,
  calculateTotalGain,
  calculateXIRR,
  formatInr,
  formatPct,
};
export type { DatedCashflow, ListingGainResult, TotalGainResult };

export interface PortfolioSummary {
  totalInvested: number;
  totalListingValue: number;
  currentValue: number;
  listingGainRs: number;
  listingGainPct: number | null;
  overallGainRs: number;
  overallGainPct: number | null;
  xirrPct: number | null;
}

export function computePortfolioSummary(
  holdings: PortfolioHolding[],
  valuationDate: Date = new Date()
): PortfolioSummary {
  let totalInvested = 0;
  let totalListingValue = 0;
  let currentValue = 0;
  const cashflows: DatedCashflow[] = [];

  for (const h of holdings) {
    const listing = calculateListingGain(h.issue_price, h.listing_price, h.quantity);
    const total = calculateTotalGain(h.issue_price, h.current_price, h.quantity);
    totalInvested += total.invested;
    totalListingValue += total.invested + listing.rupeeGain;
    currentValue += total.currentValue;
    if (total.invested > 0 && h.allotment_date) {
      cashflows.push({ amount: -total.invested, date: h.allotment_date });
    }
  }

  if (currentValue > 0) {
    cashflows.push({ amount: currentValue, date: valuationDate });
  }

  const listingGainRs = Math.round((totalListingValue - totalInvested) * 100) / 100;
  const overallGainRs = Math.round((currentValue - totalInvested) * 100) / 100;

  return {
    totalInvested: Math.round(totalInvested * 100) / 100,
    totalListingValue: Math.round(totalListingValue * 100) / 100,
    currentValue: Math.round(currentValue * 100) / 100,
    listingGainRs,
    listingGainPct:
      totalInvested > 0 ? Math.round((listingGainRs / totalInvested) * 10000) / 100 : null,
    overallGainRs,
    overallGainPct:
      totalInvested > 0 ? Math.round((overallGainRs / totalInvested) * 10000) / 100 : null,
    xirrPct: calculateXIRR(cashflows),
  };
}
