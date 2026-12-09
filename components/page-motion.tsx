"use client";

import { useEffect, useRef } from "react";
import styles from "@/components/page.module.css";

// Cursor spotlight: sets --mx and --my on whatever link or card the pointer is over, so CSS can draw a soft glow under it.
export function SpotlightLayer({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={styles.main}
      onPointerMove={(event) => {
        const target = (event.target as HTMLElement).closest<HTMLElement>("a, details, section, dl > div, aside > div, [data-spot]");
        if (!target) return;
        const box = target.getBoundingClientRect();
        target.style.setProperty("--mx", `${event.clientX - box.left}px`);
        target.style.setProperty("--my", `${event.clientY - box.top}px`);
      }}
    >
      {children}
    </div>
  );
}

// Thin gradient bar at the top of the window that fills as you read an article.
export function ReadingProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, []);
  return <div className={styles.progress} aria-hidden="true"><div ref={bar} className={styles.progressBar} /></div>;
}
