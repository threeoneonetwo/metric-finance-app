// The parts of a Learn stock page that change every day: the one month price chart, the newest "why it moved" pages
// and recent headlines. The page itself is cached for a week, and the browser loads these from here instead.
// Vercel's CDN keeps each answer for 3 hours (Cache-Control below), which is free, so this never adds to the ISR
// write allowance the way rebuilding thousands of crawled pages did.
import { findStock } from "@/lib/learn/stocks";
import { loadPriceHistory } from "@/lib/prices";
import { latestHeadlines } from "@/lib/learn/news";
import { listWhyPagesForSymbol } from "@/db/why";
import { whyHref } from "@/lib/why";

export const dynamic = "force-dynamic";

export type StockLive = {
  history: { date: string; close: number }[];
  marks: [string, string][];
  latestWhy: { href: string; label: string } | null;
  headlines: { title: string; source: string | null }[];
};

export async function GET(_request: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const entry = findStock((await params).symbol);
  if (!entry) return Response.json({ error: "unknown_stock" }, { status: 404 });
  const { stock, name } = entry;
  const [history, whyPages, headlines] = await Promise.all([
    loadPriceHistory(stock.symbol, 30),
    listWhyPagesForSymbol(stock.symbol),
    latestHeadlines(`"${name}" OR ${stock.symbol} stock`, 5, { uncached: true }),
  ]);
  const newest = whyPages[0];
  const body: StockLive = {
    history,
    marks: whyPages.map((page) => [page.sessionDate, whyHref(page)]),
    latestWhy: newest ? { href: whyHref(newest), label: newest.explainer.sessionLabel } : null,
    headlines,
  };
  return Response.json(body, {
    headers: {
      "Cache-Control": "public, max-age=600, s-maxage=10800, stale-while-revalidate=86400",
      "CDN-Cache-Control": "public, s-maxage=10800, stale-while-revalidate=86400",
    },
  });
}
