import { MANDATORY_DISCLAIMER } from "@/lib/types";

interface DisclaimerBannerProps {
  variant?: "header" | "footer";
}

export default function DisclaimerBanner({
  variant = "header",
}: DisclaimerBannerProps) {
  if (variant === "footer") {
    return (
      <footer className="mt-16 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
            <span className="inline-flex w-fit shrink-0 items-center rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-700">
              Non-Advisory Notice
            </span>
            <p className="text-xs leading-relaxed text-slate-600">
              {MANDATORY_DISCLAIMER}
            </p>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <div
      role="note"
      aria-label="Statutory non-advisory disclaimer"
      className="rounded-lg border border-slate-200 bg-slate-100/80 px-4 py-3 text-xs leading-relaxed text-slate-700"
    >
      <span className="mr-1.5 font-semibold text-slate-900">
        Educational Notice:
      </span>
      {MANDATORY_DISCLAIMER}
    </div>
  );
}
