"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Every block on the page rises (or drops) and fades in whenever it scrolls into view, in both directions, every time.
// Blocks are found automatically, so new pages get the effect without markup changes:
//  - start from every piece of text, image, icon, chart and form control,
//  - grow each one to the card or row around it (anything with its own background, border or shadow, or a list item, link block,
//    figure, table or details), as long as that block is no taller than most of the screen, so a card moves as one,
//  - a sideways scrolling row moves as one too.
// data-reveal-off on an element keeps it and everything inside it still (the homepage sections that run their own reveal use it).
// Nothing visible when the page loads is touched until it has left the screen once, nothing hides without JavaScript,
// and nothing moves for readers who ask their device for reduced motion.

const LEAVES = "img, svg, video, canvas, picture, iframe, input, select, textarea, button, hr";
const BLOCKS = new Set(["LI", "ARTICLE", "A", "FIGURE", "TABLE", "DETAILS", "BLOCKQUOTE", "BUTTON", "DL", "PRE", "ASIDE"]);
const SKIP_INSIDE = "dialog, [role='dialog'], [role='listbox'], [role='menu'], [aria-live], [data-reveal-off], script, style, noscript, template";
const MAX_UNITS = 900;
const STAGGER_MS = 60;
const MAX_DELAY_MS = 300;

type State = "idle" | "below" | "above" | "in-below" | "in-above";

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
      ["Top", "Right", "Bottom", "Left"].some((side) => style.getPropertyValue(`border-${side.toLowerCase()}-style`) !== "none" && parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0);

    const units = new Set<HTMLElement>();
    const tracked: HTMLElement[] = [];

    // Pick the block that should move for one leaf, or null when it should stay still.
    const unitFor = (leaf: HTMLElement): HTMLElement | null => {
      if (leaf.closest(SKIP_INSIDE)) return null;
      const limit = window.innerHeight * 0.75;
      let unit: HTMLElement | null = null;
      let scroller: HTMLElement | null = null;
      for (let node: HTMLElement | null = leaf; node && node !== document.body && node.tagName !== "MAIN"; node = node.parentElement) {
        const style = styleOf(node);
        // Pinned things never really leave the screen; leave them and what is inside them alone.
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
      unit = scroller && unit && !scroller.contains(unit) ? unit : (scroller ?? unit);
      if (!unit || (!unit.offsetWidth && !unit.offsetHeight)) return null;
      const style = styleOf(unit);
      // Looping animations (tickers, loaders, pulses) keep running untouched.
      if (style.animationIterationCount.split(",").some((count) => count.trim() === "infinite")) return null;
      return unit;
    };

    const setState = (element: HTMLElement, state: State) => {
      element.dataset.reveal = state;
    };

    // Shows blocks that come into view: from below when scrolling down, from above when scrolling back up.
    const showObserver = new IntersectionObserver(
      (entries) => {
        const entering = entries
          .filter((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.1)
          .map((entry) => entry.target as HTMLElement)
          .filter((element) => element.dataset.reveal === "below" || element.dataset.reveal === "above");
        // Stagger outward from the edge they come in at.
        const fromBelow = entering.filter((element) => element.dataset.reveal === "below").sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);
        const fromAbove = entering.filter((element) => element.dataset.reveal === "above").sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);
        for (const [list, state] of [[fromBelow, "in-below"], [fromAbove, "in-above"]] as const) {
          list.forEach((element, index) => {
            element.style.setProperty("--reveal-delay", `${Math.min(index * STAGGER_MS, MAX_DELAY_MS)}ms`);
            setState(element, state);
          });
        }
      },
      { threshold: [0.12] },
    );

    // Hides blocks once they are fully off screen, remembering which side they left by, so they come back from that side.
    const hideObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) continue;
          const element = entry.target as HTMLElement;
          // Never hide what the reader is typing in.
          if (document.activeElement && element.contains(document.activeElement) && document.activeElement !== document.body) continue;
          const root = entry.rootBounds;
          const above = root ? entry.boundingClientRect.bottom <= root.top : entry.boundingClientRect.top < 0;
          setState(element, above ? "above" : "below");
        }
      },
      { rootMargin: "0px", threshold: 0 },
    );

    const scan = (roots: Element[]) => {
      styles.clear();
      const nodes = roots.flatMap((root) => [root, ...root.querySelectorAll("*")]);
      for (const node of nodes) {
        if (units.size >= MAX_UNITS) break;
        // Icons and charts are SVG: the whole drawing counts as one leaf, held by the HTML element around it.
        if (node instanceof SVGElement && !(node instanceof SVGSVGElement)) continue;
        const isLeaf = node.matches(LEAVES) || [...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim());
        if (!isLeaf) continue;
        const leaf = node instanceof HTMLElement ? node : node.parentElement;
        if (!leaf) continue;
        const unit = unitFor(leaf);
        if (!unit || units.has(unit)) continue;
        // One motion per block: skip blocks inside or around one that already moves.
        if (unit.parentElement?.closest("[data-reveal]") || unit.querySelector("[data-reveal]")) continue;
        units.add(unit);
        tracked.push(unit);
        setState(unit, "idle");
        hideObserver.observe(unit);
        showObserver.observe(unit);
      }
    };

    scan([document.body]);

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
      mutations.disconnect();
      showObserver.disconnect();
      hideObserver.disconnect();
      for (const element of tracked) {
        delete element.dataset.reveal;
        element.style.removeProperty("--reveal-delay");
      }
    };
  }, [pathname]);

  return null;
}
