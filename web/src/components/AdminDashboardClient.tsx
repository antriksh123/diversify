"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";

interface AdminDashboardClientProps {
  totalIpos: number;
  totalNews: number;
}

export default function AdminDashboardClient({
  totalIpos,
  totalNews,
}: AdminDashboardClientProps) {
  const [status, setStatus] = useState<"checking" | "authorized" | "denied">(
    "checking"
  );

  useEffect(() => {
    const checkAdmin = async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setStatus("denied");
        return;
      }
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (!userId) {
        setStatus("denied");
        return;
      }
      const { data: adminRow } = await supabase
        .from("app_admins")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle();
      setStatus(adminRow ? "authorized" : "denied");
    };
    void checkAdmin();
  }, []);

  if (status === "checking") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-32 animate-pulse rounded-xl bg-slate-200/70" />
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-700">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            CIH Admin Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            The Central Intelligence Hub (<code>/admin</code>) is strictly
            locked to allowlisted admin UIDs enforced by Supabase Auth and
            PostgreSQL RLS (<code>app_admins</code>).
          </p>
          {!isSupabaseConfigured() && (
            <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Configure <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
              <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and apply{" "}
              <code>supabase/migrations/20261226_v1_schema.sql</code> to enable
              admin review and draft→published workflows.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            CIH Admin Verified
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Central Intelligence Hub (CIH)
          </h1>
          <p className="text-sm text-slate-600">
            Review draft extractions, confirm source attribution, and publish to
            Supabase for Website V1 and future channels.
          </p>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            Catalog IPO Records
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
            {totalIpos}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            Synced IPO News Briefs
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
            {totalNews}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            Runtime LLM Calls (Public)
          </div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
            0
          </div>
        </div>
      </div>
    </div>
  );
}
