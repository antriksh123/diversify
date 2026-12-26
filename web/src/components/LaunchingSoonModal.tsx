"use client";

import { useEffect, useState } from "react";
import { Construction, X } from "lucide-react";

const SESSION_KEY = "diversify_launching_soon_dismissed_v1";

/**
 * Temporary entry pop-up.
 * Remove this component and its import in `src/app/layout.tsx` once launched.
 */
export default function LaunchingSoonModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const dismissed = window.sessionStorage.getItem(SESSION_KEY);
      if (!dismissed) setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function handleClose() {
    setOpen(false);
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="launching-soon-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close announcement pop-up"
        onClick={handleClose}
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px]"
      />

      {/* Modal Card */}
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-2xl">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-md border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-700">
          <Construction className="h-6 w-6" aria-hidden="true" />
        </div>

        <h2
          id="launching-soon-title"
          className="mt-4 text-2xl font-bold tracking-tight text-slate-900"
        >
          Launching Soon!
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Platform is under construction. You&apos;re viewing an early preview of{" "}
          <span className="font-semibold text-slate-900">Diversify</span> — some
          filings and features are still being finalized.
        </p>

        <button
          type="button"
          onClick={handleClose}
          className="mt-6 min-h-[44px] rounded-lg bg-brand px-6 text-xs font-semibold text-white transition-opacity hover:opacity-95"
        >
          Explore Preview
        </button>
      </div>
    </div>
  );
}
