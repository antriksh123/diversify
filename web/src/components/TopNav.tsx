"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase, Layers, Newspaper } from "lucide-react";

const NAV_TABS = [
  {
    label: "IPO",
    href: "/",
    icon: Layers,
    match: (p: string) => p === "/" || p.startsWith("/ipo"),
  },
  {
    label: "IPO News",
    href: "/news",
    icon: Newspaper,
    match: (p: string) => p.startsWith("/news"),
  },
  {
    label: "IPO Portfolio",
    href: "/portfolio",
    icon: Briefcase,
    match: (p: string) => p.startsWith("/portfolio"),
  },
];

export default function TopNav() {
  const pathname = usePathname() || "/";

  return (
    <nav
      aria-label="Primary navigation"
      className="sticky top-0 z-40 border-b border-hairline bg-surface/95 backdrop-blur"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex min-h-[44px] shrink-0 items-center gap-2 text-sm font-bold tracking-tight text-ink"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Diversify logo"
            className="h-8 w-8 rounded-md object-contain"
          />
          <span className="text-base font-bold tracking-tight text-ink">
            Diversify
          </span>
          <span className="hidden rounded border border-hairline bg-neutral-badge-bg px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-neutral-badge sm:inline">
            V1
          </span>
        </Link>

        <div className="flex items-center gap-1" role="tablist">
          {NAV_TABS.map((tab) => {
            const active = tab.match(pathname);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                role="tab"
                aria-selected={active}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors sm:px-3.5 sm:text-sm ${
                  active
                    ? "bg-brand text-white"
                    : "text-muted hover:bg-neutral-badge-bg hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
