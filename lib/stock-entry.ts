import { US_STOCKS } from "@/lib/stock-lookup";
import type { Stock } from "@/lib/stocks";

// Looks up any Nasdaq or NYSE stock by its address slug (BRK.B is brk-b) for the /why pages. No network calls.
export type StockEntry = { stock: Stock; name: string; slug: string };

/** "Apple Inc." becomes "Apple" and "Bank of America Corp /De/" (the SEC adds the state) becomes "Bank of America". We never
 * show dashes, so any in the name become spaces. */
export function shortName(name: string) {
  return name
    .replace(/\s+\/\s?[a-z]{2,4}\s?\/?$/i, "")
    .replace(/,? (Inc\.?|Corporation|Incorporated|Corp\.?|& Co\.?|Co\.?)$/i, "")
    .replace(/^The /, "")
    .replace(/\s*[-–—]\s*/g, " ");
}

export const slugOf = (symbol: string) => symbol.toLowerCase().replace(/\./g, "-");

const BY_SLUG = new Map(US_STOCKS.map((stock) => [slugOf(stock.symbol), { stock, name: shortName(stock.name), slug: slugOf(stock.symbol) }]));

export const findStock = (slug: string): StockEntry | null => BY_SLUG.get(slug.toLowerCase()) ?? null;
