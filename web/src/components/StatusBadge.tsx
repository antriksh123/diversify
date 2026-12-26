import { BenchmarkStatus } from "@/lib/types";

interface StatusBadgeProps {
  status: BenchmarkStatus;
}

const STYLE_MAP: Record<string, string> = {
  Healthy: "bg-positive-bg text-positive border-emerald-200/80",
  Watch: "bg-amber-50 text-amber-800 border-amber-200/80",
  "Red Flag": "bg-negative-bg text-negative border-red-200/80",
  "N/A": "bg-neutral-badge-bg text-neutral-badge border-hairline",
};

const DOT_MAP: Record<string, string> = {
  Healthy: "bg-positive",
  Watch: "bg-amber-600",
  "Red Flag": "bg-negative",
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
