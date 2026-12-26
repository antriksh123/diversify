"use client";

import { FormEvent, useEffect, useState } from "react";
import { Lock, Mail, Phone, ShieldCheck, X } from "lucide-react";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase";
import { ActiveSession, saveLocalSession } from "@/lib/auth-state";

interface AuthModalProps {
  open: boolean;
  reason?: string;
  onClose: () => void;
  onAuthenticated: (session: ActiveSession) => void;
}

export default function AuthModal({
  open,
  reason = "Sign in to save your IPO portfolio or watchlist.",
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const supabaseReady = isSupabaseConfigured();
  const [method, setMethod] = useState<"phone" | "email">("phone");
  const [phone, setPhone] = useState("+91");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [email, setEmail] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handlePhoneSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase SMS Auth is not yet configured in environment variables. Use Local Beta Preview below to test immediately."
      );
      return;
    }

    setLoading(true);
    try {
      if (!otpSent) {
        const { error } = await supabase.auth.signInWithOtp({ phone: phone.trim() });
        if (error) throw error;
        setOtpSent(true);
        setStatusMsg("OTP sent to your phone number.");
      } else {
        const { data, error } = await supabase.auth.verifyOtp({
          phone: phone.trim(),
          token: otp.trim(),
          type: "sms",
        });
        if (error) throw error;
        if (data.user) {
          onAuthenticated({
            id: data.user.id,
            label: data.user.phone || phone.trim(),
            provider: "phone_otp",
          });
          onClose();
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleMagicLinkSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg(
        "Supabase Auth is not yet configured. Use Local Beta Preview below to test immediately."
      );
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo:
            typeof window !== "undefined" ? `${window.location.origin}/portfolio` : undefined,
        },
      });
      if (error) throw error;
      setStatusMsg("Magic sign-in link sent. Check your inbox.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not send link.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setErrorMsg(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg(
        "Google OAuth requires Supabase credentials. Use Local Beta Preview below for testing."
      );
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo:
          typeof window !== "undefined" ? `${window.location.origin}/portfolio` : undefined,
      },
    });
    if (error) setErrorMsg(error.message);
  }

  function handleLocalPreviewSignIn() {
    const demoSession: ActiveSession = {
      id: "local-beta-user",
      label: "Local Beta Preview",
      provider: "local_preview",
    };
    saveLocalSession(demoSession);
    onAuthenticated(demoSession);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <button
        type="button"
        aria-label="Close sign in modal"
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
      />

      <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Supabase Auth
            </div>
            <h2
              id="auth-modal-title"
              className="mt-2 text-lg font-bold tracking-tight text-slate-900"
            >
              Sign in to Diversify
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {reason}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Method Tabs */}
        <div className="mt-4 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMethod("phone");
              setErrorMsg(null);
              setStatusMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 transition-colors ${
              method === "phone"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            Phone OTP
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod("email");
              setErrorMsg(null);
              setStatusMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 transition-colors ${
              method === "email"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            Email Link
          </button>
        </div>

        {method === "phone" ? (
          <form onSubmit={handlePhoneSubmit} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Mobile Number (Primary)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 9876543210"
                disabled={otpSent}
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            {otpSent && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  6-Digit OTP
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] w-full rounded-lg bg-brand text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              {loading ? "Please wait..." : otpSent ? "Verify OTP" : "Send OTP"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleMagicLinkSubmit} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Email Address (Low-Cost Beta Fallback)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] w-full rounded-lg bg-brand text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
            >
              {loading ? "Sending..." : "Send Magic Sign-In Link"}
            </button>
          </form>
        )}

        <div className="my-4 flex items-center gap-3 text-[11px] text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>or</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          className="w-full rounded-md border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          Continue with Google (Beta Fallback)
        </button>

        {!supabaseReady && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <p className="font-medium text-slate-800">
              Beta Preview Mode Available
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed">
              Supabase env keys aren&apos;t connected yet on this deployment.
              Continue locally using browser storage without SMS/OAuth charges.
            </p>
            <button
              type="button"
              onClick={handleLocalPreviewSignIn}
              className="mt-2 w-full rounded-md border border-slate-300 bg-white py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100"
            >
              Continue in Local Beta Preview
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}

        <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          No PAN, Aadhaar, bank, or Demat linking ever requested.
        </p>
      </div>
    </div>
  );
}
