"use client";

// Liquid heart: a "Was this helpful?" heart under an explainer. Tapping it fills the heart from the bottom with a
// sloshing liquid; tapping again drains it. Remembered on this device, and counted in PostHog.
import { useId, useState, useSyncExternalStore } from "react";
import { trackPostHogEvent } from "@/lib/posthog";
import styles from "./motion.module.css";

const HEART = "M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4l1 1.5 1-1.5c.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.8 4.3 7.3C19.5 16.4 12 21 12 21z";

const subscribeStorage = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};
const readStored = (key: string) => {
  try { return localStorage.getItem(key) === "1"; } catch { return false; }
};

export function HelpfulHeart({ symbol, date, from }: { symbol: string; date: string; from: string }) {
  const clip = useId().replace(/:/g, "");
  const key = `mf_helpful_${symbol}_${date}`;
  // What this device remembered, then whatever they tap here.
  const stored = useSyncExternalStore(subscribeStorage, () => readStored(key), () => false);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [touched, setTouched] = useState(false);
  const liked = choice ?? stored;
  const setLiked = setChoice;

  const toggle = () => {
    const next = !liked;
    setLiked(next);
    setTouched(true);
    try { if (next) localStorage.setItem(key, "1"); else localStorage.removeItem(key); } catch { /* storage blocked */ }
    trackPostHogEvent("why_helpful_clicked", { symbol, date, from, helpful: next });
  };

  return (
    <div className={styles.helpful}>
      <button type="button" className={styles.heart} data-liked={liked} data-touched={touched} aria-pressed={liked} onClick={toggle}>
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
          <defs>
            <clipPath id={clip}><path d={HEART} /></clipPath>
          </defs>
          <g clipPath={`url(#${clip})`}>
            <g className={styles.liquid}>
              {/* Two waves, drifting at different speeds, on top of a solid body. */}
              <path className={styles.waveBack} d="M-24 6 q6 -3 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 V30 H-24z" />
              <path className={styles.waveFront} d="M-24 7 q6 3 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 V30 H-24z" />
            </g>
          </g>
          <path d={HEART} className={styles.heartLine} />
        </svg>
        <span>{liked ? "Glad it helped" : "Was this helpful?"}</span>
      </button>
    </div>
  );
}
