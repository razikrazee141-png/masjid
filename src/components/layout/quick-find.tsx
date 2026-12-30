"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface QuickFindItem {
  label: string;
  href: string;
  keywords?: string;
}

/** Jump to any section by name. Ctrl/Cmd + K focuses it. */
export function QuickFind({ items }: { items: QuickFindItem[] }) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const listId = React.useId();

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const matches = items.filter((i) =>
    `${i.label} ${i.keywords ?? ""}`.toLowerCase().includes(q)
  );

  function go(item: QuickFindItem | undefined) {
    if (!item) return;
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
    router.push(item.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" && matches.length > 0) {
      e.preventDefault();
      setActive((a) => (a + 1) % matches.length);
    } else if (e.key === "ArrowUp" && matches.length > 0) {
      e.preventDefault();
      setActive((a) => (a - 1 + matches.length) % matches.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(matches[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  return (
    <div className="relative hidden md:block">
      <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label="Go to a section"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={
          open && matches[active] ? `${listId}-${active}` : undefined
        }
        placeholder="Go to…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => {
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="h-10 w-44 rounded-md border border-slate-300 bg-white pl-9 pr-14 text-sm placeholder:text-slate-500 focus-visible:border-gold-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500 xl:w-64"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-2.5 font-sans text-xs leading-5 text-slate-500">
        Ctrl K
      </kbd>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Sections"
          className="absolute right-0 top-12 z-50 max-h-80 w-64 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
        >
          {matches.length === 0 && (
            <li className="px-3 py-2 text-sm text-slate-600">No section by that name.</li>
          )}
          {matches.map((item, i) => (
            <li
              key={item.href}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                go(item);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "cursor-pointer rounded px-3 py-2 text-sm",
                i === active ? "bg-brand-50 text-brand-900" : "text-slate-700"
              )}
            >
              {item.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
