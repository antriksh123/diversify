import { BenchmarkStatus } from "@/lib/types";

interface StatusBadgeProps {
  status: BenchmarkStatus;
}

const STYLE_MAP: Record<string, string> = {
  Healthy:
    "bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-600/10",
  Watch: "bg-amber-50 text-amber-800 border-amber-200 ring-amber-600/10",
  "Red Flag": "bg-rose-50 text-rose-700 border-rose-200 ring-rose-600/10",
  "N/A": "bg-slate-100 text-slate-600 border-slate-200 ring-slate-500/10",
};

const DOT_MAP: Record<string, string> = {
  Healthy: "bg-emerald-500",
  Watch: "bg-amber-500",
  "Red Flag": "bg-rose-500",
  "N/A": "bg-slate-400",
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  const label = status ?? "N/A";
  const classes = STYLE_MAP[label] ?? STYLE_MAP["N/A"];
  const dot = DOT_MAP[label] ?? DOT_MAP["N/A"];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}
