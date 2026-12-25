// Daily prices from Yahoo Finance's public chart service (no key). It is the first source for every price on the site
// since December 2026, when Nasdaq's free service began timing out on every request from Vercel. Nasdaq and the paid
// provider are still behind it as fallbacks. Yahoo's service is unofficial, so callers must cope with it going away.

/** One trading day, oldest first in a list. The newest row can be a day that is still trading. */
export type YahooDay = { date: string; close: number; high: number | null; low: number | null; volume: number | null };

type Chart = {
  chart?: {
    result?: {
      meta?: { longName?: string; shortName?: string };
      timestamp?: number[];
      indicators?: { quote?: Partial<Record<"close" | "high" | "low" | "volume", (number | null)[]>>[] };
    }[] | null;
  };
};

const newYorkDate = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
const finite = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

/**
 * Daily rows for a stock or fund over the last `calendarDays` days. An empty list means Yahoo doesn't know the symbol;
 * null means it could not answer, so the caller should try another source.
 */
export async function yahooDays(symbol: string, calendarDays: number): Promise<{ name: string | null; days: YahooDay[] } | null> {
  const now = Math.floor(Date.now() / 1000);
  const ticker = encodeURIComponent(symbol.toUpperCase().replace(".", "-")); // Yahoo writes BRK.B as BRK-B
  try {
    const response = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?period1=${now - calendarDays * 86400}&period2=${now}&interval=1d`,
      { cache: "no-store", headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(6000) },
    );
    if (response.status === 404) return { name: null, days: [] };
    if (!response.ok) {
      console.error(`yahoo: ${response.status} for ${symbol}`);
      return null;
    }
    const result = ((await response.json()) as Chart).chart?.result?.[0];
    if (!result) return null;
    const quote = result.indicators?.quote?.[0] ?? {};
    const byDate = new Map<string, YahooDay>();
    (result.timestamp ?? []).forEach((time, index) => {
      const close = finite(quote.close?.[index]);
      if (close === null) return;
      const date = newYorkDate.format(new Date(time * 1000));
      byDate.set(date, { date, close: Number(close.toFixed(4)), high: finite(quote.high?.[index]), low: finite(quote.low?.[index]), volume: finite(quote.volume?.[index]) });
    });
    return { name: result.meta?.longName ?? result.meta?.shortName ?? null, days: [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1)) };
  } catch (error) {
    console.error(`yahoo: no answer for ${symbol}`, error instanceof Error ? error.message : error);
    return null;
  }
}
