"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Scroll motion for every heading and every section of the site, tied to the scroll position itself so it follows the reader's finger:
// a block fades, rises and sharpens into place as it comes in from the bottom of the screen, and fades, lifts and softens away as it
// leaves through the top. Scrolling back up plays the same thing in reverse (in from the top, out through the bottom), every time.
//
// Blocks are found automatically, so new pages get the effect without markup changes:
//  - every heading (h1 to h6) moves on its own, also inside a card, which gives a little cascade (card first, then its title),
//  - every other piece of text, image, icon, chart and form control is grown to the card or row around it (anything with its own
//    background, border or shadow, or a list item, link block, figure, table or details) while that stays under 75% of the screen tall,
//    so a card moves as one; a sideways scrolling row moves as one too.
// data-reveal-off keeps an element and everything inside it still.
//
// Nothing is faded when the page loads or at the very end of the page: the fade zones shrink near the top and bottom of the page, so
// whatever can't scroll further is always fully shown. Pinned (fixed or sticky) things, looping animations, dialogs, menus and live regions
// are left alone, nothing hides without JavaScript, and nothing moves for readers who ask their device for reduced motion.

const LEAVES = "img, svg, video, canvas, picture, iframe, input, select, textarea, button, hr";
const HEADINGS = "H1 H2 H3 H4 H5 H6".split(" ");
const BLOCKS = new Set(["LI", "ARTICLE", "A", "FIGURE", "TABLE", "DETAILS", "BLOCKQUOTE", "BUTTON", "DL", "PRE", "ASIDE"]);
const SKIP_INSIDE = "dialog, [role='dialog'], [role='listbox'], [role='menu'], [aria-live], [data-reveal-off], script, style, noscript, template";
const MAX_UNITS = 900;

// How far a block travels and how blurred it is at the very edge of the screen, and how deep the fade zone at each edge is.
const TRAVEL_PX = 40;
const BLUR_PX = 5;
const ZONE_SHARE = 0.2;
const ZONE_MAX_PX = 200;

// offset is the translate currently written (px), so positions can be read back without it; base is the element's own opacity.
type Unit = { element: HTMLElement; kind: "heading" | "block"; shown: number; offset: number; base: number; parent?: Unit | null };

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const styles = new Map<Element, CSSStyleDeclaration>();
    const styleOf = (element: Element) => {
      let style = styles.get(element);
      if (!style) {
        style = getComputedStyle(element);
        styles.set(element, style);
      }
      return style;
    };
    const hasBox = (style: CSSStyleDeclaration) =>
      (style.backgroundColor !== "rgba(0, 0, 0, 0)" && style.backgroundColor !== "transparent") ||
      style.backgroundImage !== "none" ||
      style.boxShadow !== "none" ||
      ["top", "right", "bottom", "left"].some((side) => style.getPropertyValue(`border-${side}-style`) !== "none" && parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0);

    const units = new Map<HTMLElement, Unit>();
    const active = new Set<Unit>();

    // Walks up from a leaf: returns null when it sits inside something pinned, else the block that should move.
    const unitFor = (leaf: HTMLElement): HTMLElement | null => {
      if (leaf.closest(SKIP_INSIDE)) return null;
      const limit = window.innerHeight * 0.75;
      let unit: HTMLElement | null = null;
      let scroller: HTMLElement | null = null;
      for (let node: HTMLElement | null = leaf; node && node !== document.body && node.tagName !== "MAIN"; node = node.parentElement) {
        const style = styleOf(node);
        if (style.position === "fixed" || style.position === "sticky") return null;
        if (style.display === "contents") continue;
        const tall = node.getBoundingClientRect().height > limit;
        if (style.overflowX === "auto" || style.overflowX === "scroll") {
          if (tall) break;
          scroller = node;
          unit = node;
          continue;
        }
        if (tall) break;
        if (!unit && style.display !== "inline") unit = node;
        if (node !== leaf && (hasBox(style) || BLOCKS.has(node.tagName)) && style.display !== "inline") unit = node;
      }
      return scroller && unit && !scroller.contains(unit) ? unit : (scroller ?? unit);
    };

    const pinned = (element: HTMLElement) => {
      for (let node: HTMLElement | null = element; node && node !== document.body; node = node.parentElement) {
        const position = styleOf(node).position;
        if (position === "fixed" || position === "sticky") return true;
      }
      return false;
    };

    const usable = (element: HTMLElement) => {
      if (!element.offsetWidth && !element.offsetHeight) return false;
      // Things that are see through on purpose until something happens (tooltips, toasts) are left alone.
      if (parseFloat(styleOf(element).opacity) === 0) return false;
      // Looping animations (tickers, loaders, pulses) keep running untouched.
      return !styleOf(element).animationIterationCount.split(",").some((count) => count.trim() === "infinite");
    };

    // Only blocks near the screen are updated on each frame.
    const nearby = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const unit = units.get(entry.target as HTMLElement);
          if (!unit) continue;
          if (entry.isIntersecting) active.add(unit);
          else {
            active.delete(unit);
            // Off screen: park it in its hidden pose so it never flashes on the way back in.
            write(unit, 0, entry.boundingClientRect.top < 0 ? -1 : 1);
          }
        }
        schedule();
      },
      { rootMargin: "25% 0px 25% 0px" },
    );

    const add = (element: HTMLElement, kind: Unit["kind"]) => {
      if (units.has(element) || units.size >= MAX_UNITS) return;
      const unit: Unit = { element, kind, shown: 1, offset: 0, base: parseFloat(styleOf(element).opacity) || 1 };
      units.set(element, unit);
      element.dataset.reveal = kind;
      nearby.observe(element);
    };

    const scan = (roots: Element[]) => {
      styles.clear();
      for (const node of roots.flatMap((root) => [root, ...root.querySelectorAll("*")])) {
        if (units.size >= MAX_UNITS) break;
        // Icons and charts are SVG: the whole drawing counts as one leaf, held by the HTML element around it.
        if (node instanceof SVGElement && !(node instanceof SVGSVGElement)) continue;
        if (node instanceof HTMLElement && HEADINGS.includes(node.tagName)) {
          if (!node.closest(SKIP_INSIDE) && !pinned(node) && usable(node)) add(node, "heading");
          continue;
        }
        const isLeaf = node.matches(LEAVES) || [...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim());
        if (!isLeaf) continue;
        // Text inside a heading moves with the heading.
        if (node.closest("h1, h2, h3, h4, h5, h6")) continue;
        const leaf = node instanceof HTMLElement ? node : node.parentElement;
        if (!leaf) continue;
        const element = unitFor(leaf);
        if (!element || units.has(element) || !usable(element)) continue;
        // One block motion per card: skip blocks inside or around one that already moves (headings may still move inside a card).
        if (element.parentElement?.closest('[data-reveal="block"]') || element.querySelector('[data-reveal="block"]')) continue;
        add(element, "block");
      }
    };

    // shown: 1 is fully in place, 0 is fully hidden; side: 1 below the screen, -1 above it.
    function write(unit: Unit, shown: number, side: number) {
      const rounded = Math.round(shown * 1000) / 1000;
      if (rounded === unit.shown) return;
      unit.shown = rounded;
      const style = unit.element.style;
      if (rounded >= 1) {
        unit.offset = 0;
        style.removeProperty("opacity");
        style.removeProperty("translate");
        style.removeProperty("filter");
        style.removeProperty("will-change");
        return;
      }
      const hidden = 1 - smooth(rounded);
      const travel = unit.kind === "heading" ? TRAVEL_PX * 0.7 : TRAVEL_PX;
      unit.offset = Math.round(side * travel * hidden * 100) / 100;
      style.setProperty("opacity", String(unit.base * smooth(rounded)));
      style.setProperty("translate", `0 ${unit.offset}px`);
      style.setProperty("filter", hidden > 0.02 ? `blur(${(BLUR_PX * hidden).toFixed(2)}px)` : "none");
      style.setProperty("will-change", "opacity, translate, filter");
    }

    let frame = 0;
    const update = () => {
      frame = 0;
      const height = window.innerHeight;
      const scrollY = window.scrollY;
      const pageHeight = document.documentElement.scrollHeight;
      const zone = Math.min(height * ZONE_SHARE, ZONE_MAX_PX);
      // Read every position first, then write, so the browser lays the page out once per frame.
      const reads: [Unit, number, number][] = [];
      for (const unit of active) {
        if (!unit.element.isConnected) {
          active.delete(unit);
          continue;
        }
        // A heading inside a moving card also moves with the card: find that card once.
        if (unit.kind === "heading" && unit.parent === undefined) {
          const card = unit.element.parentElement?.closest<HTMLElement>('[data-reveal="block"]');
          unit.parent = card ? units.get(card) ?? null : null;
        }
        const box = unit.element.getBoundingClientRect();
        // The box on screen includes the shift written last frame; take it back out to get where the block really sits.
        const shift = unit.offset + (unit.parent?.offset ?? 0);
        reads.push([unit, box.top - shift, box.bottom - shift]);
      }
      for (const [unit, top, bottom] of reads) {
        // Near the top or bottom of the page the zone shrinks to what can still scroll, so nothing is ever left faded there.
        const zoneIn = Math.max(1, Math.min(zone, pageHeight - (top + scrollY)));
        const zoneOut = Math.max(1, Math.min(zone, bottom + scrollY));
        const fromBottom = clamp((height - top) / zoneIn);
        const fromTop = clamp(bottom / zoneOut);
        if (fromBottom <= fromTop) write(unit, fromBottom, 1);
        else write(unit, fromTop, -1);
      }
    };
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    scan([document.body]);
    schedule();
    // Titles that were still playing their own entrance (starting see through) are picked up once that has finished.
    const settle = window.setTimeout(() => {
      scan([document.body]);
      schedule();
    }, 1400);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    // Pick up blocks that appear later (expanded answers, search results, streamed sections). Only the new parts are scanned.
    let timer = 0;
    let added: Element[] = [];
    const mutations = new MutationObserver((records) => {
      for (const record of records) for (const node of record.addedNodes) if (node instanceof Element) added.push(node);
      if (!added.length) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const roots = added.filter((node) => node.isConnected);
        added = [];
        scan(roots);
        schedule();
      }, 250);
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(settle);
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      mutations.disconnect();
      nearby.disconnect();
      for (const unit of units.values()) {
        delete unit.element.dataset.reveal;
        unit.shown = 0;
        write(unit, 1, 1);
      }
    };
  }, [pathname]);

  return null;
}
