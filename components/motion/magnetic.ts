"use client";

// Magnetic button: when a mouse comes near, the button leans toward it a little, and settles back when it leaves.
// Uses the separate `translate` property so it adds to whatever `transform` the button already has on hover.
import { useEffect, type RefObject } from "react";
import { motionOk } from "./use-motion-ok";

export function useMagnetic<T extends HTMLElement>(ref: RefObject<T | null>, { strength = 0.3, reach = 48 } = {}) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !motionOk(true)) return;
    let frame = 0;
    let pulled = false;
    // Keep the element's own transitions (hover lift, colours) and add one for the pull.
    const own = getComputedStyle(el).transition;
    const pull = "translate 320ms cubic-bezier(.2, .9, .25, 1.15)";
    el.style.transition = own && !/^all 0s/.test(own) ? `${own}, ${pull}` : pull;
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = el.getBoundingClientRect();
        const near =
          event.clientX > box.left - reach && event.clientX < box.right + reach &&
          event.clientY > box.top - reach && event.clientY < box.bottom + reach;
        if (near && !(el as unknown as HTMLButtonElement).disabled) {
          const dx = event.clientX - (box.left + box.width / 2);
          const dy = event.clientY - (box.top + box.height / 2);
          // Cap the pull so wide buttons don't wander.
          const x = Math.max(-10, Math.min(10, dx * strength));
          const y = Math.max(-7, Math.min(7, dy * strength));
          el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
          pulled = true;
        } else if (pulled) {
          el.style.translate = "";
          pulled = false;
        }
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      el.style.translate = "";
      el.style.transition = "";
    };
  }, [ref, strength, reach]);
}
