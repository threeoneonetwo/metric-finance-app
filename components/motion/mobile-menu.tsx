"use client";

// Origin aware menu: the phone and tablet menu grows out of the button that opened it, not from the middle of nowhere,
// and shrinks back into it on close. The menu icon squashes as it swaps between the bars and the cross.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { isCurrent, useNavLinks } from "../site-nav";
import styles from "./motion.module.css";

export function MobileMenu({ faqHref }: { faqHref: string }) {
  const pathname = usePathname();
  const links = useNavLinks(faqHref);
  const [open, setOpen] = useState(false);
  const [toggled, setToggled] = useState(0);
  const [origin, setOrigin] = useState("calc(100% - 18px) -8px");
  const wrap = useRef<HTMLDivElement | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLElement | null>(null);

  // Where the button's centre sits relative to the panel, so the panel scales from that exact point. Layout offsets,
  // not screen rects, because the closed panel is scaled down.
  const placeOrigin = () => {
    const t = trigger.current, p = panel.current;
    if (!t || !p) return;
    const x = t.offsetLeft + t.offsetWidth / 2 - p.offsetLeft;
    const y = t.offsetTop + t.offsetHeight / 2 - p.offsetTop;
    setOrigin(`${Math.round(x)}px ${Math.round(y)}px`);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => { if (!wrap.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={wrap} className="relative lg:hidden" data-reveal-off>
      <button
        ref={trigger}
        type="button"
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => { placeOrigin(); setOpen((value) => !value); setToggled((count) => count + 1); }}
        className={`${styles.press} flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-(--mf-line-strong) bg-(--mf-line) text-(--mf-white) transition hover:bg-(--mf-line-strong)`}
      >
        <span key={toggled} className={toggled ? styles.squash : ""}>
          {open ? <X size={18} strokeWidth={2.25} /> : <Menu size={18} strokeWidth={2.25} />}
        </span>
      </button>
      <nav
        ref={panel}
        id="mobile-nav"
        aria-label="Mobile navigation"
        data-open={open}
        inert={!open}
        style={{ transformOrigin: origin }}
        className={`${styles.menuPanel} absolute right-0 top-11 w-56 overflow-hidden rounded-2xl border border-(--mf-line-strong) bg-(--mf-raised) p-2 shadow-2xl shadow-black/60`}
      >
        {links.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={isCurrent(pathname, href) ? "page" : undefined}
            onClick={() => setOpen(false)}
            className={`block rounded-xl px-4 py-3.5 text-base font-semibold text-white transition hover:bg-(--mf-line) ${isCurrent(pathname, href) ? "bg-(--mf-line)" : ""}`}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
