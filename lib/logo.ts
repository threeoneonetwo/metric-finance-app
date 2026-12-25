// Company logos come from the market data provider's free image host.

/** Logos the provider still serves from before a rename or merger. These show the letter tile instead of the wrong brand. */
const STALE_LOGOS = new Set([
  "CHRD", // Chord Energy, still the old Oasis Petroleum logo
]);

/** The logo address for a stock, or null when the provider's logo is known to be wrong. */
export function logoUrl(symbol: string): string | null {
  const upper = symbol.toUpperCase();
  if (STALE_LOGOS.has(upper)) return null;
  return `https://images.financialmodelingprep.com/symbol/${upper.replace(".", "-")}.png`;
}

export type LogoTone = "light" | "dark" | "empty";

/**
 * How a logo should sit on its tile, from its RGBA pixels. Some logos are white artwork on a see through background
 * (BlackRock, Lockheed Martin) and vanish on the white tile, so those get a dark tile. A logo with nothing visible is "empty".
 */
export function toneFromPixels(rgba: ArrayLike<number>): LogoTone {
  let visible = 0;
  let pale = 0;
  let clear = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 64) {
      clear += 1;
      continue;
    }
    visible += 1;
    // Perceived brightness; near white pixels are the ones a white tile would swallow.
    if (0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2] > 225) pale += 1;
  }
  if (visible === 0) return "empty";
  // A logo with its own solid white background (Apple, Visa) already reads well on white. Only white artwork on a see through
  // background needs the dark tile.
  if (clear / (clear + visible) < 0.05) return "light";
  return pale / visible > 0.85 ? "dark" : "light";
}
