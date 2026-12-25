import { yahooDays } from "@/lib/yahoo";

// Nasdaq's free price history adds the day's row hours after the close (it still ended at the previous session at 5:40 PM
// ET on December 14 2026), so anything that wants "the last close" right after 4 PM ET reads today's closing price from
// the live quote instead. The 4 PM price sits in the quote marked "Closed at <date>"; the other one is the after hours trade.

const toNumber = (value: unknown) => {
  const parsed = Number(String(value ?? "").replace(/[$,\s]/g, ""));
  return String(value ?? "").trim() !== "" && Number.isFinite(parsed) ? parsed : null;
};

/** Today's date in New York (YYYY-MM-DD) and whether a weekday's regular session is over (4 PM ET or later). */
export function newYorkAfterClose(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  const minutes = (Number(parts.hour) % 24) * 60 + Number(parts.minute);
  const weekend = parts.weekday === "Sat" || parts.weekday === "Sun";
  return { date: `${parts.year}-${parts.month}-${parts.day}`, afterClose: !weekend && minutes >= 960 };
}

/** Today's regular session close for a stock or fund, or null when there is no close from that date. Yahoo first, then Nasdaq. */
export async function todaysClose(symbol: string, assetclass: "stocks" | "etf", date: string): Promise<number | null> {
  const yahoo = await yahooDays(symbol, 14);
  if (yahoo && yahoo.days.length > 0) return yahoo.days.find((day) => day.date === date)?.close ?? null;
  try {
    const response = await fetch(`https://api.nasdaq.com/api/quote/${encodeURIComponent(symbol)}/info?assetclass=${assetclass}`, {
      cache: "no-store",
      headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" }, // Nasdaq stalls unfamiliar user agents
      signal: AbortSignal.timeout(8000),
    });
    const info = (await response.json()) as { data?: Record<string, { lastSalePrice?: string; lastTradeTimestamp?: string } | null> | null };
    for (const quote of [info.data?.secondaryData, info.data?.primaryData]) {
      const stamp = /closed at\s+([A-Za-z]{3}\s+\d{1,2},\s+\d{4})/i.exec(String(quote?.lastTradeTimestamp ?? ""))?.[1];
      const parsed = stamp ? new Date(`${stamp} 12:00 UTC`) : null;
      if (parsed && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date) return toNumber(quote?.lastSalePrice);
    }
  } catch {
    // The caller keeps the history alone.
  }
  return null;
}
