// The day's biggest gainers and losers from the market data provider, used to pick which stocks get a /why page
// after the close. The provider has a small daily call limit, so a "limit reached" answer comes back as an error.
const BASE = "https://financialmodelingprep.com/stable";

export type Move = { symbol: string; name: string; changePercent: number; price: number };

const str = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

async function movers(path: string): Promise<Move[]> {
  const key = process.env.FMP_API_KEY;
  if (!key) throw new Error("No FMP key");
  const response = await fetch(`${BASE}/${path}?apikey=${key}`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  // Plan restrictions come back as plain text ("Premium Query Parameter..."), not JSON, so read the text first.
  const text = await response.text();
  if (/limit/i.test(text) && !text.trim().startsWith("[")) throw new Error(text.slice(0, 120));
  let rows: unknown;
  try {
    rows = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(rows)) return [];
  return (rows as Record<string, unknown>[]).flatMap((row) => {
    const symbol = str(row.symbol);
    const changePercent = num(row.changesPercentage) ?? num(row.changePercentage);
    const price = num(row.price);
    return symbol && changePercent !== null && price !== null ? [{ symbol, name: str(row.name) ?? symbol, changePercent, price }] : [];
  });
}

export const fetchGainers = () => movers("biggest-gainers");
export const fetchLosers = () => movers("biggest-losers");
