"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { IpoListItem } from "@/lib/types";
import { cn } from "@/lib/cn";

interface IpoComboboxProps {
  items: IpoListItem[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
  placeholder?: string;
}

/**
 * Searchable combobox allowing users to manually type a company name or ticker
 * and pick from matching allotted/listed IPOs.
 */
export default function IpoCombobox({
  items,
  selectedSlug,
  onSelect,
  placeholder = "Type company name or symbol...",
}: IpoComboboxProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = useMemo(
    () => items.find((i) => i.slug === selectedSlug) ?? null,
    [items, selectedSlug]
  );

  const [query, setQuery] = useState(selected?.company_name ?? "");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(selected?.company_name ?? "");
  }, [selected?.slug, selected?.company_name]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setQuery(selected?.company_name ?? "");
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [selected?.company_name]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Show top items when input matches the currently selected name or is empty
    const list =
      !q || (selected && q === selected.company_name.toLowerCase())
        ? items
        : items.filter(
            (i) =>
              i.company_name.toLowerCase().includes(q) ||
              (i.ticker ?? "").toLowerCase().includes(q) ||
              i.sector.toLowerCase().includes(q)
          );
    return list.slice(0, 40);
  }, [items, query, selected]);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-label="Search and select allotted IPO"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="min-h-[44px] w-full rounded-lg border border-hairline bg-surface pl-9 pr-16 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
        />
        <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
          {query && (
            <button
              type="button"
              aria-label="Clear IPO search"
              onClick={() => {
                setQuery("");
                setOpen(true);
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-neutral-badge-bg hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            aria-label="Toggle IPO list"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-neutral-badge-bg hover:text-ink"
          >
            <ChevronDown
              className={cn(
                "h-4 w-4 transition-transform",
                open && "rotate-180"
              )}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {open && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-hairline bg-surface py-1 shadow-lg"
        >
          {matches.length === 0 ? (
            <li className="px-3 py-3 text-center text-xs text-muted">
              No matching IPOs for &ldquo;{query}&rdquo;.
            </li>
          ) : (
            matches.map((ipo) => {
              const isSelected = ipo.slug === selectedSlug;
              return (
                <li key={ipo.slug} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(ipo.slug);
                      setQuery(ipo.company_name);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors",
                      isSelected
                        ? "bg-brand-soft text-brand"
                        : "text-ink hover:bg-canvas"
                    )}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">
                        {ipo.company_name}
                      </div>
                      <div className="truncate font-mono text-[10px] text-muted">
                        {ipo.ticker ?? ipo.sector}
                        {ipo.lot_size ? ` · 1 lot = ${ipo.lot_size} sh` : ""}
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
