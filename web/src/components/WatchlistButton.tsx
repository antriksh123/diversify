"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import {
  ActiveSession,
  loadLocalSession,
  loadLocalWatchlist,
  saveLocalWatchlist,
} from "@/lib/auth-state";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import AuthModal from "./AuthModal";
import { cn } from "@/lib/cn";

interface WatchlistButtonProps {
  slug: string;
  companyName: string;
  compact?: boolean;
  className?: string;
}

export default function WatchlistButton({
  slug,
  companyName,
  compact = false,
  className,
}: WatchlistButtonProps) {
  const [saved, setSaved] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [session, setSession] = useState<ActiveSession | null>(null);

  useEffect(() => {
    const sync = async () => {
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
          const { data: rows } = await supabase
            .from("watchlists")
            .select("ipo_slug")
            .eq("ipo_slug", slug)
            .maybeSingle();
          setSaved(Boolean(rows));
          return;
        }
      }
      const local = loadLocalSession();
      setSession(local);
      setSaved(local ? loadLocalWatchlist().includes(slug) : false);
    };

    sync();
    window.addEventListener("diversify-auth-change", sync);
    window.addEventListener("diversify-watchlist-change", sync);
    return () => {
      window.removeEventListener("diversify-auth-change", sync);
      window.removeEventListener("diversify-watchlist-change", sync);
    };
  }, [slug]);

  async function toggleWatchlist(activeSession: ActiveSession) {
    const supabase = getSupabaseBrowserClient();
    if (supabase && activeSession.provider !== "local_preview") {
      if (saved) {
        await supabase
          .from("watchlists")
          .delete()
          .eq("user_id", activeSession.id)
          .eq("ipo_slug", slug);
        setSaved(false);
      } else {
        await supabase
          .from("watchlists")
          .upsert({ user_id: activeSession.id, ipo_slug: slug });
        setSaved(true);
      }
      return;
    }

    const current = loadLocalWatchlist();
    const next = current.includes(slug)
      ? current.filter((item) => item !== slug)
      : [...current, slug];
    saveLocalWatchlist(next);
    setSaved(next.includes(slug));
  }

  function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!session) {
      setAuthOpen(true);
      return;
    }
    void toggleWatchlist(session);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={saved ? `Remove ${companyName} from watchlist` : `Save ${companyName} to watchlist`}
        className={cn(
          "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
          saved
            ? "border-slate-900 bg-slate-900 text-white hover:bg-slate-800"
            : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900",
          className
        )}
      >
        {saved ? (
          <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {!compact && <span>{saved ? "Watching" : "Watchlist"}</span>}
      </button>

      <AuthModal
        open={authOpen}
        reason={`Sign in to save ${companyName} to your personal Watchlist.`}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={(newSession) => {
          setSession(newSession);
          void toggleWatchlist(newSession);
        }}
      />
    </>
  );
}
