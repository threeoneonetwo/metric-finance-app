"use client";

// True when the visitor hasn't asked for reduced motion (and, with fine: true, uses a mouse or trackpad).
// Read once per call, in effects only, so server and first client render match.
export function motionOk(fine = false) {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return fine ? window.matchMedia("(hover: hover) and (pointer: fine)").matches : true;
}
