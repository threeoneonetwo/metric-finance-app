"use client";

// Search expand: a search icon in the header that opens into a stock search box, growing out of the icon. Picking a
// stock opens its "why it moved" page. Escape, a click outside or an empty blur folds it back into the icon.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { whyStockHref } from "@/lib/why";
import styles from "./motion.module.css";

type Result = { symbol: string; name: string };

export function HeaderSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);

  const close = (focusButton = false) => {
    setOpen(false);
    setQuery("");
    setResults([]);
    if (focusButton) button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const focus = window.setTimeout(() => input.current?.focus(), 30);
    const onDown = (event: PointerEvent) => { if (!wrap.current?.contains(event.target as Node)) close(); };
    document.addEventListener("pointerdown", onDown);
    return () => { window.clearTimeout(focus); document.removeEventListener("pointerdown", onDown); };
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/stocks/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const data = (await response.json()) as { results?: Result[] };
        setResults((data.results ?? []).slice(0, 6));
        setActive(0);
      } catch {
        // Aborted or offline.
      }
    }, 140);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query]);

  // Opens as wide as it can without running past the left edge of the header, so on phones it covers the logo.
  const openSearch = () => {
    const el = wrap.current;
    const row = el?.closest("header")?.firstElementChild;
    if (el && row) {
      // A few px past the row edge so the logo underneath never peeks round the rounded corner.
      const room = el.getBoundingClientRect().right - row.getBoundingClientRect().left + 4;
      el.style.setProperty("--hs-open-w", `${Math.round(Math.min(360, room))}px`);
    }
    setOpen(true);
  };

  const go = (symbol: string) => {
    close();
    router.push(whyStockHref(symbol));
  };

  const shown = query.trim() ? results : [];

  return (
    <div ref={wrap} className={styles.hsearch} data-open={open} data-reveal-off>
      <div className={styles.hsearchBox}>
        <button
          ref={button}
          type="button"
          className={styles.hsearchIcon}
          aria-label={open ? "Close stock search" : "Search for a stock"}
          aria-expanded={open}
          onClick={() => (open ? close(true) : openSearch())}
        >
          <Search size={17} strokeWidth={2.25} />
        </button>
        <input
          ref={input}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") close(true);
            else if (event.key === "ArrowDown") { event.preventDefault(); setActive((i) => Math.min(i + 1, shown.length - 1)); }
            else if (event.key === "ArrowUp") { event.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
            else if (event.key === "Enter" && shown[active]) go(shown[active].symbol);
          }}
          placeholder="Why did my stock move?"
          aria-label="Search for a stock"
          role="combobox"
          aria-expanded={shown.length > 0}
          aria-controls="header-search-results"
          aria-activedescendant={shown[active] ? `hs-${shown[active].symbol}` : undefined}
          tabIndex={open ? 0 : -1}
          autoComplete="off"
          spellCheck={false}
        />
        {open && (
          <button type="button" className={styles.hsearchClear} aria-label="Close stock search" onClick={() => close(true)}>
            <X size={15} />
          </button>
        )}
      </div>
      {open && shown.length > 0 && (
        <ul id="header-search-results" role="listbox" className={styles.hsearchResults}>
          {shown.map((stock, index) => (
            <li key={stock.symbol} id={`hs-${stock.symbol}`} role="option" aria-selected={index === active}>
              <button type="button" onPointerEnter={() => setActive(index)} onClick={() => go(stock.symbol)} data-active={index === active}>
                <strong>{stock.symbol}</strong><span>{stock.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
