/**
 * Client-side auth & watchlist state helpers.
 * Bridges Supabase Auth seamlessly when NEXT_PUBLIC_SUPABASE_* env vars are set,
 * and falls back cleanly to a clearly labeled local beta preview mode otherwise.
 */

export const LOCAL_AUTH_KEY = "diversify_beta_auth_session_v1";
export const LOCAL_WATCHLIST_KEY = "diversify_watchlist_v1";
export const LOCAL_PORTFOLIO_KEY = "diversify_ipo_portfolio_v1";

export interface ActiveSession {
  id: string;
  label: string;
  provider: "phone_otp" | "google" | "magic_link" | "local_preview";
}

export function loadLocalSession(): ActiveSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTH_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveSession;
  } catch {
    return null;
  }
}

export function saveLocalSession(session: ActiveSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      window.localStorage.removeItem(LOCAL_AUTH_KEY);
    } else {
      window.localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(session));
    }
    window.dispatchEvent(new Event("diversify-auth-change"));
  } catch {
    // Ignore storage errors
  }
}

export function loadLocalWatchlist(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function saveLocalWatchlist(slugs: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_WATCHLIST_KEY, JSON.stringify(slugs));
    window.dispatchEvent(new Event("diversify-watchlist-change"));
  } catch {
    // Ignore
  }
}
