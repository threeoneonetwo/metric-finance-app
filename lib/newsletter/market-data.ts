import profiles from "@/data/stock-profiles.json";
import { resolveStock } from "@/lib/stock-lookup";
import { yahooDays } from "@/lib/yahoo";

const FMP_BASE_URL = "https://financialmodelingprep.com/stable";
const NASDAQ_BASE_URL = "https://api.nasdaq.com/api/quote";

export type TickerSnapshot = {
  ticker: string;
  companyName: string;
  price: number | null;
  dayChangePercent: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  volume: number | null;
  marketCap: number | null;
};

type FmpQuote = {
  symbol?: string;
  name?: string;
  price?: number | null;
  changePercentage?: number | null;
  dayLow?: number | null;
  dayHigh?: number | null;
  volume?: number | null;
  marketCap?: number | null;
};

const toNumber = (value: unknown) => {
  const parsed = Number(String(value ?? "").replace(/[$,%+\s]/g, "").replace(/,/g, ""));
  return String(value ?? "").trim() !== "" && Number.isFinite(parsed) ? parsed : null;
};

/**
 * A free quote: Yahoo first, then Nasdaq. Neither needs a key or has a small daily limit, so the brief can grow without
 * hitting the paid provider's allowance.
 */
export async function freeSnapshot(ticker: string): Promise<TickerSnapshot | null> {
  return (await yahooSnapshot(ticker)) ?? (await nasdaqSnapshot(ticker));
}

// The newest trading day against the one before it. After 4 PM ET the newest day's close is the official close.
async function yahooSnapshot(ticker: string): Promise<TickerSnapshot | null> {
  const answer = await yahooDays(ticker, 14);
  const [before, last] = answer?.days.slice(-2) ?? [];
  if (!before || !last) return null;
  return {
    ticker,
    companyName: resolveStock(ticker)?.name || answer?.name || ticker,
    price: last.close,
    dayChangePercent: ((last.close - before.close) / before.close) * 100,
    dayHigh: last.high,
    dayLow: last.low,
    volume: last.volume,
    marketCap: (profiles as Record<string, { cap?: number }>)[ticker]?.cap ?? null,
  };
}

// Funds are tried as "etf" when the stock lookup has nothing.
async function nasdaqSnapshot(ticker: string): Promise<TickerSnapshot | null> {
  return (await nasdaqQuote(ticker, "stocks")) ?? (await nasdaqQuote(ticker, "etf"));
}

async function nasdaqQuote(ticker: string, assetclass: "stocks" | "etf"): Promise<TickerSnapshot | null> {
  const headers = { Accept: "application/json", "User-Agent": "Mozilla/5.0" }; // Nasdaq stalls unfamiliar user agents
  const symbol = encodeURIComponent(ticker); // Nasdaq takes share classes with a dot (BRK.B)
  try {
    const [info, summary] = await Promise.all([
      fetch(`${NASDAQ_BASE_URL}/${symbol}/info?assetclass=${assetclass}`, { cache: "no-store", headers, signal: AbortSignal.timeout(8000) }).then((r) => r.json()),
      fetch(`${NASDAQ_BASE_URL}/${symbol}/summary?assetclass=${assetclass}`, { cache: "no-store", headers, signal: AbortSignal.timeout(8000) })
        .then((r) => r.json())
        .catch(() => null),
    ]);
    // After the close Nasdaq puts the after hours trade in primaryData and the 4 PM close ("Closed at ...") in
    // secondaryData. The brief is about the regular session, so the closing quote wins whenever there is one.
    const quotes = [info?.data?.secondaryData, info?.data?.primaryData];
    const primary = quotes.find((quote) => /closed/i.test(String(quote?.lastTradeTimestamp ?? ""))) ?? info?.data?.primaryData;
    const price = toNumber(primary?.lastSalePrice);
    if (price === null) return null;
    const [low, high] = String(summary?.data?.summaryData?.TodayHighLow?.value ?? "").split("/").map(toNumber);
    const listed = resolveStock(ticker);
    const cleaned = String(info?.data?.companyName ?? "").replace(/\s+(Class [A-Z]\s+)?(Common|Ordinary)\s+(Stock|Shares).*$/i, "").trim();
    return {
      ticker,
      companyName: listed?.name || cleaned || ticker,
      price,
      dayChangePercent: toNumber(primary?.percentageChange),
      dayHigh: high ?? null,
      dayLow: low ?? null,
      volume: toNumber(summary?.data?.summaryData?.ShareVolume?.value),
      marketCap: toNumber(summary?.data?.summaryData?.MarketCap?.value) ?? (profiles as Record<string, { cap?: number }>)[ticker]?.cap ?? null,
    };
  } catch {
    return null;
  }
}

/** Today's quote for each stock: the free sources first, the paid provider only for anything they can't answer. */
export async function getTickerSnapshots(tickers: string[]): Promise<Map<string, TickerSnapshot>> {
  const snapshots = new Map<string, TickerSnapshot>();
  const unique = Array.from(new Set(tickers.map((ticker) => ticker.trim().toUpperCase())));
  const results = await Promise.all(unique.map(async (ticker) => (await freeSnapshot(ticker)) ?? (await fmpSnapshot(ticker))));
  for (const snapshot of results) {
    if (snapshot) snapshots.set(snapshot.ticker, snapshot);
  }
  return snapshots;
}

async function fmpSnapshot(ticker: string): Promise<TickerSnapshot | null> {
  const apiKey = process.env.FMP_API_KEY;
  if (!apiKey) return null;
  try {
    const response = await fetch(`${FMP_BASE_URL}/quote?symbol=${encodeURIComponent(ticker.replace(".", "-"))}&apikey=${apiKey}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    // Plan restrictions come back as plain text, not JSON.
    const text = await response.text();
    let quote: FmpQuote | undefined;
    try {
      quote = (JSON.parse(text) as FmpQuote[])?.[0];
    } catch {
      quote = undefined;
    }
    if (!response.ok || !quote?.symbol) return null;
    return {
      ticker,
      companyName: quote.name ?? ticker,
      price: numberOrNull(quote.price),
      dayChangePercent: numberOrNull(quote.changePercentage),
      dayHigh: numberOrNull(quote.dayHigh),
      dayLow: numberOrNull(quote.dayLow),
      volume: numberOrNull(quote.volume),
      marketCap: numberOrNull(quote.marketCap),
    };
  } catch {
    return null;
  }
}

function numberOrNull(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
