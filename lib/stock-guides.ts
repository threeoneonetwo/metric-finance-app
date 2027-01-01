// What a company does, how it makes money and what usually moves its stock, for about 150 of the biggest stocks. Shown on
// /why/[symbol], which makes those pages worth indexing before the stock has an explainer. The text was saved from the
// Learn section (removed December 2026) and lives in data/stock-guides.json, so no page needs the database or AI for it.
import guides from "@/data/stock-guides.json";
import { findStock, slugOf, type StockEntry } from "@/lib/stock-entry";

export type StockGuide = { about: string; makesMoney: string[]; movesStock: string[] };

const GUIDES = new Map(Object.entries(guides as Record<string, StockGuide>));

export const getStockGuide = (symbol: string): StockGuide | null => GUIDES.get(symbol) ?? null;

/** Every stock that has a guide, by company name, for the /why hub and the sitemap. */
export const GUIDE_STOCKS: StockEntry[] = [...GUIDES.keys()]
  .map((symbol) => findStock(slugOf(symbol)))
  .filter((entry): entry is StockEntry => entry !== null)
  .sort((a, b) => a.name.localeCompare(b.name));
