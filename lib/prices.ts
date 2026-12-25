// Daily closing prices from Yahoo's free chart service (Nasdaq's price history as a fallback), used for the price charts and the homepage
// "biggest moves" strip. Each stock's history is cached for a few hours, so pages and crawlers don't refetch it.
import { unstable_cache } from "next/cache";
import { newYorkAfterClose, todaysClose } from "@/lib/nasdaq-close";
import { yahooDays } from "@/lib/yahoo";

/** One trading day's close. */
export type DailyClose = { date: string; close: number };

const toNumber = (value: unknown) => {
  const parsed = Number(String(value ?? "").replace(/[$,\s]/g, ""));
  return String(value ?? "").trim() !== "" && Number.isFinite(parsed) ? parsed : null;
};

// Today in New York (YYYY-MM-DD) and whether the market is open right now, so a half finished day is never charted.
function newYorkNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(new Date())
      .map((part) => [part.type, part.value]),
  );
  const minutes = (Number(parts.hour) % 24) * 60 + Number(parts.minute);
  const weekend = parts.weekday === "Sat" || parts.weekday === "Sun";
  return { date: `${parts.year}-${parts.month}-${parts.day}`, trading: !weekend && minutes >= 570 && minutes < 960 };
}

async function fetchHistory(symbol: string, assetclass: "stocks" | "etf", days: number): Promise<DailyClose[]> {
  const from = new Date(Date.now() - (days + 10) * 86400000).toISOString().slice(0, 10);
  const response = await fetch(
    `https://api.nasdaq.com/api/quote/${encodeURIComponent(symbol)}/historical?assetclass=${assetclass}&fromdate=${from}&limit=${days + 10}`,
    { cache: "no-store", headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8000) },
  );
  if (!response.ok) throw new Error(`nasdaq history ${response.status}`);
  const data = (await response.json()) as { data?: { tradesTable?: { rows?: Record<string, string>[] } } | null };
  const now = newYorkNow();
  return (data.data?.tradesTable?.rows ?? [])
    .map((row) => {
      const [month, day, year] = String(row.date ?? "").split("/");
      return { date: `${year}-${month}-${day}`, close: toNumber(row.close) };
    })
    .filter((row): row is DailyClose => row.close !== null && /^\d{4}-\d{2}-\d{2}$/.test(row.date) && !(now.trading && row.date === now.date))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(-days);
}

// Yahoo first (it answers for stocks and funds alike), then Nasdaq: stocks, then funds (SPY, QQQ). An empty answer means
// the symbol has no prices; a network failure throws so it isn't cached.
async function load(symbol: string, days: number): Promise<DailyClose[]> {
  const yahoo = await yahooDays(symbol, days + 10);
  if (yahoo) {
    const now = newYorkNow();
    return yahoo.days.filter((day) => !(now.trading && day.date === now.date)).map(({ date, close }) => ({ date, close })).slice(-days);
  }
  const stocks = await fetchHistory(symbol, "stocks", days);
  if (stocks.length >= 2) return stocks;
  const funds = await fetchHistory(symbol, "etf", days).catch(() => []);
  return funds.length >= 2 ? funds : stocks;
}

const cached = unstable_cache(load, ["price-history-v1"], { revalidate: 3 * 60 * 60 });
// The /why pages chart a fixed window in the past, so a day old copy is plenty. A longer cache keeps those pages from
// being rebuilt every few hours, which counts against Vercel's free plan.
const cachedDaily = unstable_cache(load, ["price-history-daily-v1"], { revalidate: 24 * 60 * 60 });

/** About `days` trading days of closes, oldest first. Empty when no source can answer. */
export async function getPriceHistory(symbol: string, days = 30, options: { daily?: boolean } = {}): Promise<DailyClose[]> {
  try {
    return await (options.daily ? cachedDaily : cached)(symbol.toUpperCase(), days);
  } catch {
    return [];
  }
}

/** The same closes without Next's data cache, for API routes that are cached by the CDN instead. */
export async function loadPriceHistory(symbol: string, days = 30): Promise<DailyClose[]> {
  try {
    return await load(symbol.toUpperCase(), days);
  } catch {
    return [];
  }
}

// Today's close for one stock, cached for half an hour so the homepage asks Nasdaq at most twice an hour per stock.
const cachedTodaysClose = unstable_cache(
  async (symbol: string, date: string) => (await todaysClose(symbol, "stocks", date)) ?? (await todaysClose(symbol, "etf", date)),
  ["todays-close-v1"],
  { revalidate: 30 * 60 },
);

/**
 * The history with today's close added when the session is over but Nasdaq's history doesn't have the day yet (it adds
 * it hours after the close), so "the last close" right after 4 PM ET is today rather than the day before.
 */
async function withTodaysClose(symbol: string, history: DailyClose[]): Promise<DailyClose[]> {
  const now = newYorkAfterClose();
  const last = history.at(-1);
  if (!now.afterClose || !last || last.date >= now.date) return history;
  const close = await cachedTodaysClose(symbol.toUpperCase(), now.date).catch(() => null);
  return close === null ? history : [...history.slice(1), { date: now.date, close }];
}

/** How each stock did on its last finished trading day, biggest moves first. Stocks without data are left out. */
export async function getLastMoves(symbols: string[]) {
  const rows = await Promise.all(
    symbols.map(async (symbol) => {
      const history = await withTodaysClose(symbol, await getPriceHistory(symbol, 30));
      const [before, last] = history.slice(-2);
      if (!before || !last) return null;
      return { symbol, date: last.date, close: last.close, changePercent: ((last.close - before.close) / before.close) * 100, history };
    }),
  );
  return rows.filter((row) => row !== null).sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
}

/**
 * How a stock has done since a reader started following it: from the last close before they followed (or that day's
 * close, when they followed after 4 PM ET) to the latest close. Null when they followed since the last close or the
 * history doesn't reach back that far.
 */
export async function getMoveSince(symbol: string, followedAt: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false })
      .formatToParts(followedAt)
      .map((part) => [part.type, part.value]),
  );
  const followDay = `${parts.year}-${parts.month}-${parts.day}`;
  const afterClose = Number(parts.hour) % 24 >= 16;
  const calendarDays = Math.ceil((Date.now() - followedAt.getTime()) / 86400000);
  // Rounded up to a week so every reader's dashboard shares a few cached histories instead of one per day count.
  const days = Math.min(400, Math.ceil((calendarDays + 5) / 7) * 7);
  const history = await getPriceHistory(symbol, Math.max(30, days));
  const base = [...history].reverse().find((day) => (afterClose ? day.date <= followDay : day.date < followDay));
  const last = history.at(-1);
  if (!base || !last || last.date <= base.date) return null;
  return { since: base.date, changePercent: ((last.close - base.close) / base.close) * 100 };
}
