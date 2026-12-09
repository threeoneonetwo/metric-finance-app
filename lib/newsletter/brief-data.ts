import { unstable_cache } from "next/cache";
import profiles from "@/data/stock-profiles.json";
import { getTickerSnapshots } from "./market-data";
import { getTickerNews, type NewsHeadline } from "./news";
import { getFundamentals, type Fundamentals } from "./fundamentals";
import { getPeerFacts, type PeerFacts } from "./peers";

const FMP_BASE_URL = "https://financialmodelingprep.com/stable";

export type NextEarnings = {
  date: string;
  epsEstimated: number | null;
  revenueEstimated: number | null;
};

export type TickerFacts = {
  ticker: string;
  companyName: string;
  price: number | null;
  changePercent: number | null;
  sector: string | null;
  industry: string | null;
  headlines: NewsHeadline[];
  nextEarnings: NextEarnings | null;
  /** The latest quarterly report (sales, margins, cash, debt) from SEC filings, or null for funds and foreign companies. */
  fundamentals: Fundamentals | null;
  /** The biggest companies in the same industry: today's move, sales growth and margin. */
  peers: PeerFacts[];
};

export type BriefFacts = {
  asOf: string;
  marketChangePercent: number | null;
  tickers: Map<string, TickerFacts>;
};

async function fmpJson<T>(path: string): Promise<T | null> {
  const apiKey = process.env.FMP_API_KEY;
  if (!apiKey) return null;
  try {
    const response = await fetch(`${FMP_BASE_URL}/${path}${path.includes("?") ? "&" : "?"}apikey=${apiKey}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function todayInEastern() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
}

async function loadNextEarnings(ticker: string): Promise<NextEarnings | null> {
  const rows = await fmpJson<Array<{ date?: string; epsActual?: number | null; epsEstimated?: number | null; revenueEstimated?: number | null }>>(
    `earnings?symbol=${encodeURIComponent(ticker.replace(".", "-"))}&limit=4`,
  );
  const today = todayInEastern();
  const upcoming = (rows ?? [])
    .filter((row) => row.date && row.date >= today && row.epsActual == null)
    .sort((a, b) => (a.date! < b.date! ? -1 : 1))[0];
  if (!upcoming?.date) return null;
  return {
    date: upcoming.date,
    epsEstimated: upcoming.epsEstimated ?? null,
    revenueEstimated: upcoming.revenueEstimated ?? null,
  };
}

// The next earnings date only changes once a quarter, so it is cached for three days per stock. That keeps the paid
// provider to about one call per stock every three days instead of one per stock per day.
const cachedEarnings = unstable_cache(loadNextEarnings, ["next-earnings-v1"], { revalidate: 3 * 24 * 60 * 60 });

async function getNextEarnings(ticker: string): Promise<NextEarnings | null> {
  try {
    const next = await cachedEarnings(ticker).catch((error) => (String(error).includes("incrementalCache") ? loadNextEarnings(ticker) : Promise.reject(error)));
    // A cached date that has since passed is no longer "next".
    return next && next.date >= todayInEastern() ? next : null;
  } catch {
    return null;
  }
}

async function getProfile(ticker: string) {
  // The local profile list has sector and industry for every US stock, so the paid provider is only asked about gaps.
  const local = (profiles as Record<string, { sector?: string; industry?: string }>)[ticker];
  if (local?.sector && local?.industry) return { sector: local.sector, industry: local.industry };
  const rows = await fmpJson<Array<{ sector?: string; industry?: string }>>(`profile?symbol=${encodeURIComponent(ticker.replace(".", "-"))}`);
  return { sector: rows?.[0]?.sector ?? local?.sector ?? null, industry: rows?.[0]?.industry ?? local?.industry ?? null };
}

export async function gatherBriefFacts(tickers: string[]): Promise<BriefFacts> {
  const unique = Array.from(new Set(tickers.map((ticker) => ticker.trim().toUpperCase())));
  const [snapshots, market] = await Promise.all([
    getTickerSnapshots(unique),
    getTickerSnapshots(["SPY"]).then((spy) => spy.get("SPY") ?? null),
  ]);

  const entries = await Promise.all(
    unique.map(async (ticker): Promise<TickerFacts | null> => {
      const snapshot = snapshots.get(ticker);
      if (!snapshot) return null;
      const [headlines, profile, nextEarnings, fundamentals, peers] = await Promise.all([
        getTickerNews(snapshot.companyName, ticker),
        getProfile(ticker),
        getNextEarnings(ticker),
        getFundamentals(ticker),
        getPeerFacts(ticker),
      ]);
      return {
        ticker,
        companyName: snapshot.companyName,
        price: snapshot.price,
        changePercent: snapshot.dayChangePercent,
        sector: profile.sector,
        industry: profile.industry,
        headlines,
        nextEarnings,
        fundamentals,
        peers,
      };
    }),
  );

  const facts = new Map<string, TickerFacts>();
  for (const entry of entries) if (entry) facts.set(entry.ticker, entry);

  const spy = market?.dayChangePercent;
  return {
    asOf: new Date().toISOString(),
    marketChangePercent: typeof spy === "number" && Number.isFinite(spy) ? spy : null,
    tickers: facts,
  };
}
