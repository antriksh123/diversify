import { MANDATORY_DISCLAIMER } from "@/lib/types";

/**
 * Single global footer disclaimer rendered ONLY once in `src/app/layout.tsx`.
 */
export default function DisclaimerBanner() {
  return (
    <footer className="mt-16 border-t border-hairline bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <p className="text-xs leading-relaxed text-muted">
          {MANDATORY_DISCLAIMER}
        </p>
      </div>
    </footer>
  );
}
