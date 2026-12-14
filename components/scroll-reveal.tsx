"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Blocks that rise and fade in as they scroll into view. Picked automatically so every page gets the effect without markup changes;
// add data-reveal to opt an element in, or data-reveal-off to keep an element and everything inside it still.
const TARGETS = "h2, h3, p, li, article, figure, table, blockquote, details, a, [data-reveal]";
const SKIP_INSIDE = "header, footer, nav, form, dialog, [role='dialog'], [role='listbox'], [aria-live], [data-reveal-off]";
const MAX_ELEMENTS = 600;
const STAGGER_MS = 70;
const MAX_DELAY_MS = 350;

// Runs on every page (mounted once in the root layout) and again after each client side navigation.
// Only elements below the fold are touched: anything visible when the page loads stays exactly as the server rendered it,
// and nothing is hidden without JavaScript or when the reader prefers reduced motion.
export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const fold = window.innerHeight;
    const pending: HTMLElement[] = [];

    for (const element of document.body.querySelectorAll<HTMLElement>(TARGETS)) {
      if (pending.length >= MAX_ELEMENTS) break;
      if (element.closest(SKIP_INSIDE)) continue;
      // One animation per block: a list item reveals as a whole rather than its paragraph rising inside it.
      if (element.parentElement?.closest("[data-reveal]")) continue;
      if (!element.offsetWidth && !element.offsetHeight) continue;
      const box = element.getBoundingClientRect();
      // Visible already, or tucked sideways in a swipeable row (those come in as the reader swipes, which would look odd).
      if (box.top < fold || box.left >= window.innerWidth || box.right <= 0) continue;
      const style = getComputedStyle(element);
      // Inline links ride along with their paragraph; elements that already animate keep their own motion.
      if (style.display === "inline" || style.animationName !== "none") continue;
      element.dataset.reveal = "pending";
      pending.push(element);
    }
    if (!pending.length) return;

    const finish = (event: AnimationEvent) => {
      const element = event.currentTarget as HTMLElement;
      if (event.target !== element) return;
      element.removeEventListener("animationend", finish);
      delete element.dataset.reveal;
      element.style.removeProperty("--reveal-delay");
    };

    const observer = new IntersectionObserver(
      (entries) => {
        // Everything that enters in the same frame comes in one after another, top to bottom.
        const entering = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => entry.target as HTMLElement)
          .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);
        entering.forEach((element, index) => {
          observer.unobserve(element);
          element.style.setProperty("--reveal-delay", `${Math.min(index * STAGGER_MS, MAX_DELAY_MS)}ms`);
          element.addEventListener("animationend", finish);
          element.dataset.reveal = "shown";
        });
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.01 },
    );
    pending.forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      // Leave nothing hidden if the page changes before an element was reached.
      for (const element of pending) {
        if (element.dataset.reveal) delete element.dataset.reveal;
        element.style.removeProperty("--reveal-delay");
      }
    };
  }, [pathname]);

  return null;
}
