"use client";

// Tap pill glide: one highlight pill slides between a row of chips as you hover, focus or tap them, instead of each chip
// lighting up on its own. Children are the chips (buttons); the pill sits behind them.
import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./motion.module.css";

export function PillGlide({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number; on: boolean } | null>(null);

  useEffect(() => {
    const wrap = ref.current;
    if (!wrap) return;
    const moveTo = (target: EventTarget | null) => {
      const chip = target instanceof Element ? target.closest("button") : null;
      if (!chip || !wrap.contains(chip) || (chip as HTMLButtonElement).disabled) return;
      const el = chip as HTMLElement;
      setPill({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, on: true });
    };
    const over = (event: Event) => moveTo(event.target);
    const leave = () => setPill((last) => (last ? { ...last, on: false } : last));
    const focusOut = (event: FocusEvent) => { if (!wrap.contains(event.relatedTarget as Node)) leave(); };
    wrap.addEventListener("pointerover", over);
    wrap.addEventListener("focusin", over);
    wrap.addEventListener("pointerleave", leave);
    wrap.addEventListener("focusout", focusOut);
    return () => {
      wrap.removeEventListener("pointerover", over);
      wrap.removeEventListener("focusin", over);
      wrap.removeEventListener("pointerleave", leave);
      wrap.removeEventListener("focusout", focusOut);
    };
  }, []);

  return (
    <div ref={ref} className={`${className} ${styles.glide}`}>
      {pill && (
        <span
          className={styles.glidePill}
          data-on={pill.on}
          aria-hidden="true"
          style={{ width: pill.w, height: pill.h, transform: `translate(${pill.x}px, ${pill.y}px)` }}
        />
      )}
      {children}
    </div>
  );
}
