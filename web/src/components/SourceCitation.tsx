import { ExternalLink, FileText } from "lucide-react";
import { cn } from "@/lib/cn";

interface SourceCitationProps {
  label: string;
  href?: string | null;
  className?: string;
}

/**
 * Mandatory verifiable attribution badge rendered on every KPI card,
 * financial metric, risk factor, peer metric, and news card.
 */
export default function SourceCitation({
  label,
  href,
  className,
}: SourceCitationProps) {
  const baseClasses = cn(
    "inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600",
    href && "hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 transition-colors",
    className
  );

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className={baseClasses}
      >
        <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
        <span className="truncate max-w-[180px]">{label}</span>
      </a>
    );
  }

  return (
    <span className={baseClasses}>
      <FileText className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
      <span className="truncate max-w-[180px]">{label}</span>
    </span>
  );
}
