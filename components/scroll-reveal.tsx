"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Entrance motion for every heading and every section of the site: the first time a block scrolls onto the screen it fades in and rises
// a little, once, and from then on it stays sharp and still. Nothing is ever blurred, and nothing fades out while it can still be read.
//
// Blocks are found automatically, so new pages get the effect without markup changes:
//  - every heading (h1 to h6) moves on its own, also inside a card, which gives a little cascade (card first, then its title),
//  - every other piece of text, image, icon, chart and form control is grown to the card or row around it (anything with its own
//    background, border or shadow, or a list item, link block, figure, table or details) while that stays under 75% of the screen tall,
//    so a card moves as one; a sideways scrolling row moves as one too.
// data-reveal-off keeps an element and everything inside it still.
//
// Whatever is already on the screen (or above it) when the page loads is never touched. Pinned (fixed or sticky) things, looping
// animations, dialogs, menus and live regions are left alone, nothing hides without JavaScript, and nothing moves for readers who ask
// their device for reduced motion.

const LEAVES = "img, svg, video, canvas, picture, iframe, input, select, textarea, button, hr";
const HEADINGS = "H1 H2 H3 H4 H5 H6".split(" ");
const BLOCKS = new Set(["LI", "ARTICLE", "A", "FIGURE", "TABLE", "DETAILS", "BLOCKQUOTE", "BUTTON", "DL", "PRE", "ASIDE"]);
const SKIP_INSIDE = "dialog, [role='dialog'], [role='listbox'], [role='menu'], [aria-live], [data-reveal-off], script, style, noscript, template";
const MAX_UNITS = 900;

// How far a block rises and how long its entrance takes.
const TRAVEL_PX = 16;
const DURATION_MS = 450;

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

    // Every block found so far, and the ones still waiting below the screen for their entrance.
    const units = new Set<HTMLElement>();
    const waiting = new Set<HTMLElement>();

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

    const show = (element: HTMLElement, animate: boolean) => {
      if (!waiting.delete(element)) return;
      entrances.unobserve(element);
      element.style.removeProperty("opacity");
      element.style.removeProperty("translate");
      if (animate) element.animate([{ opacity: 0, translate: `0 ${TRAVEL_PX}px` }, {}], { duration: DURATION_MS, easing: "cubic-bezier(.16, 1, .3, 1)" });
    };

    // The area above the screen counts as seen, so a jump down the page (a link to a section, the End key) never leaves hidden blocks behind it.
    const entrances = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) show(entry.target as HTMLElement, entry.boundingClientRect.bottom > 0);
      },
      { rootMargin: "1000000px 0px 0px 0px" },
    );

    const add = (element: HTMLElement, kind: "heading" | "block") => {
      if (units.has(element) || units.size >= MAX_UNITS) return;
      units.add(element);
      element.dataset.reveal = kind;
      // Only blocks still below the screen get an entrance. What the reader can already see stays as it is.
      if (element.getBoundingClientRect().top < window.innerHeight) return;
      waiting.add(element);
      element.style.setProperty("opacity", "0");
      element.style.setProperty("translate", `0 ${TRAVEL_PX}px`);
      entrances.observe(element);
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

    scan([document.body]);
    // Titles that were still playing their own entrance (starting see through) are picked up once that has finished.
    const settle = window.setTimeout(() => scan([document.body]), 1400);
    // A printed page shows everything.
    const showAll = () => [...waiting].forEach((element) => show(element, false));
    window.addEventListener("beforeprint", showAll);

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
      }, 250);
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(settle);
      window.removeEventListener("beforeprint", showAll);
      mutations.disconnect();
      showAll();
      entrances.disconnect();
      for (const element of units) delete element.dataset.reveal;
    };
  }, [pathname]);

  return null;
}
