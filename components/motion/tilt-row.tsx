"use client";

// Velocity tilt: the movers cards lean with how fast you scroll (the page up and down, or the row sideways on phones)
// and spring back upright when you stop. Only runs while the row is on screen.
import { useEffect, useRef, type ReactNode } from "react";
import { motionOk } from "./use-motion-ok";

export function TiltRow({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    const row = ref.current;
    if (!row || !motionOk()) return;
    let visible = false;
    let frame = 0;
    let lastY = window.scrollY;
    let lastX = row.scrollLeft;
    let lastT = performance.now();
    // Target lean from the latest scroll speed, and the current lean easing toward it.
    let targetY = 0, targetX = 0, skewY = 0, skewX = 0;

    const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
    const tick = () => {
      const now = performance.now();
      const dt = Math.max(16, now - lastT);
      const vy = (window.scrollY - lastY) / dt; // px per ms
      const vx = (row.scrollLeft - lastX) / dt;
      lastY = window.scrollY; lastX = row.scrollLeft; lastT = now;
      targetY = clamp(vy * 2.2, 4);
      targetX = clamp(vx * -3, 6);
      skewY += (targetY - skewY) * 0.16;
      skewX += (targetX - skewX) * 0.16;
      row.style.setProperty("--tilt-y", `${skewY.toFixed(2)}deg`);
      row.style.setProperty("--tilt-x", `${skewX.toFixed(2)}deg`);
      const settled = Math.abs(skewY) < 0.02 && Math.abs(skewX) < 0.02 && targetY === 0 && targetX === 0;
      frame = visible && !settled ? requestAnimationFrame(tick) : 0;
      if (settled) { row.style.setProperty("--tilt-y", "0deg"); row.style.setProperty("--tilt-x", "0deg"); }
    };
    const wake = () => {
      if (!visible || frame) return;
      lastT = performance.now() - 16;
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) { lastY = window.scrollY; lastX = row.scrollLeft; return; }
      // Off screen: stand the cards straight so they come back upright.
      skewX = skewY = targetX = targetY = 0;
      row.style.setProperty("--tilt-y", "0deg");
      row.style.setProperty("--tilt-x", "0deg");
    });
    observer.observe(row);
    window.addEventListener("scroll", wake, { passive: true });
    row.addEventListener("scroll", wake, { passive: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", wake);
      row.removeEventListener("scroll", wake);
    };
  }, []);

  return <ul ref={ref} className={className}>{children}</ul>;
}
