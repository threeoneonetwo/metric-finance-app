"use client";

import { useCallback, useState, type SyntheticEvent } from "react";
import { logoUrl, toneFromPixels, type LogoTone } from "@/lib/logo";

// One answer per stock for the whole visit, so lists and repeat renders never measure a logo twice.
const tones = new Map<string, LogoTone | "failed">();

/** Measures a loaded logo on a small canvas. The logo host allows cross origin reads, so the canvas is never tainted. */
function measure(image: HTMLImageElement): LogoTone {
  try {
    const size = 32;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return "light";
    context.drawImage(image, 0, 0, size, size);
    return toneFromPixels(context.getImageData(0, 0, size, size).data);
  } catch {
    return "light";
  }
}

/**
 * A stock's logo: its address, whether to show the letter tile instead, and whether it needs a dark tile
 * (white artwork such as BlackRock's or Visa's disappears on the usual white one).
 */
export function useLogo(symbol: string) {
  const src = logoUrl(symbol);
  const [, rerender] = useState(0);
  const known = tones.get(symbol);

  const settle = useCallback(
    (image: HTMLImageElement) => {
      let tone = tones.get(symbol);
      if (!tone) {
        const measured = measure(image);
        tone = measured === "empty" ? "failed" : measured;
        tones.set(symbol, tone);
      }
      if (tone !== "light") rerender((n) => n + 1);
    },
    [symbol],
  );
  // A logo already in the browser cache can finish loading before React hydrates and never fire onLoad, so check on mount too.
  const ref = useCallback(
    (image: HTMLImageElement | null) => {
      if (image?.complete && image.naturalWidth > 0) settle(image);
    },
    [settle],
  );
  const onLoad = useCallback((event: SyntheticEvent<HTMLImageElement>) => settle(event.currentTarget), [settle]);
  const onError = useCallback(() => {
    tones.set(symbol, "failed");
    rerender((n) => n + 1);
  }, [symbol]);

  return { src, failed: !src || known === "failed", dark: known === "dark", attach: ref, onLoad, onError };
}
