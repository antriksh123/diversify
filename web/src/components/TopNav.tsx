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
      className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur"
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 text-sm font-bold tracking-tight text-slate-900"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
            D
          </span>
          <span>Diversify</span>
          <span className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500 sm:inline">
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
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3.5 sm:text-sm ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
