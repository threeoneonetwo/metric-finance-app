// Database helpers for the "why did this stock move" pages (/why/[symbol]/[date]).
// Every reader is kept in Next's data cache, so crawlers visiting these pages don't wake the Neon database.
// A page is rebuilt whenever a tag it reads is cleared, so the tags are narrow: one per stock, one per trading day, and
// WHY_TAG only for the lists and totals that cover every stock. saveWhyPage clears just the ones a new explainer changes.
// Never read a WHY_TAG list on /why/[symbol] or /why/[symbol]/[date]: every save would then rebuild thousands of pages.
import { and, desc, eq, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { getDb } from "./client";
import { whyPages } from "./schema";
import type { InstantExplainer } from "@/lib/instant/explain";

/** Lists and totals across all stocks: the homepage, /why, the sitemap and the "How it's built" page. */
export const WHY_TAG = "why-pages";
const symbolTag = (symbol: string) => `why-symbol:${symbol}`;
const dayTag = (sessionDate: string) => `why-day:${sessionDate}`;
const WEEK = 60 * 60 * 24 * 7;

/** One saved page: the explainer plus its stock and trading day. */
export type WhyPage = { symbol: string; sessionDate: string; explainer: InstantExplainer };

// Empty results instead of errors, so a missing table or a database hiccup never breaks a page that lists every stock.
// The per stock and per day readers below don't use it: nothing clears their tags for weeks, so an empty answer from a
// hiccup would stick. They throw instead: errors are never cached, so the next visit simply tries again.
async function safe<T>(fallback: T, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error("why db:", error instanceof Error ? error.message : error);
    return fallback;
  }
}

const toPage = (row: typeof whyPages.$inferSelect): WhyPage => ({ symbol: row.symbol, sessionDate: String(row.sessionDate).slice(0, 10), explainer: row.content as unknown as InstantExplainer });

// Explainers written before January 2027 had to guess the year, so "the last day of 2024" can sit on a 2026 page. Corrected
// after the cache, so the saved answers stay valid and nothing is read from the database again for it.
const LAST_DAY = /\b(last (?:trading )?(?:day|session) of )20\d\d\b/gi;
function withRightYear(page: WhyPage): WhyPage {
  const explainer = { ...page.explainer };
  for (const key of ["headline", "oneLiner", "whatHappened", "whyItMatters", "whatItDoesntProve"] as const) {
    explainer[key] = explainer[key]?.replace(LAST_DAY, `$1${page.sessionDate.slice(0, 4)}`);
  }
  return { ...page, explainer };
}

/** Saves an explainer (the first one for a stock and session wins) and refreshes that stock, that day and the shared lists. */
export async function saveWhyPage(explainer: InstantExplainer) {
  const db = getDb();
  if (!db) return false;
  const inserted = await db
    .insert(whyPages)
    .values({ symbol: explainer.symbol, sessionDate: explainer.sessionDate, content: explainer as unknown as Record<string, unknown> })
    .onConflictDoNothing()
    .returning({ symbol: whyPages.symbol });
  if (inserted.length > 0) {
    try {
      for (const tag of [symbolTag(explainer.symbol), dayTag(explainer.sessionDate), WHY_TAG]) revalidateTag(tag, { expire: 0 });
      const slug = explainer.symbol.toLowerCase().replace(/\./g, "-");
      for (const path of [`/why/${slug}/${explainer.sessionDate}`, `/why/${slug}`, "/why"]) revalidatePath(path);
    } catch {
      // Outside a request (a script): the cache refreshes on its own within a week.
    }
  }
  return inserted.length > 0;
}

/** One page, or null. */
export async function getWhyPage(symbol: string, sessionDate: string) {
  const page = await unstable_cache(
    async (): Promise<WhyPage | null> => {
      const db = getDb();
      if (!db) return null;
      const [row] = await db.select().from(whyPages).where(and(eq(whyPages.symbol, symbol), eq(whyPages.sessionDate, sessionDate))).limit(1);
      return row ? toPage(row) : null;
    },
    ["why-page-v2", symbol, sessionDate],
    { tags: [symbolTag(symbol)], revalidate: WEEK },
  )();
  return page && withRightYear(page);
}

/** Every page for one stock, newest first. */
export async function listWhyPagesForSymbol(symbol: string) {
  const pages = await unstable_cache(
    async (): Promise<WhyPage[]> => {
      const db = getDb();
      if (!db) return [];
      return (await db.select().from(whyPages).where(eq(whyPages.symbol, symbol)).orderBy(desc(whyPages.sessionDate)).limit(400)).map(toPage);
    },
    ["why-pages-symbol-v2", symbol],
    { tags: [symbolTag(symbol)], revalidate: WEEK },
  )();
  return pages.map(withRightYear);
}

/** The newest pages for one trading day, across all stocks. */
export async function listWhyPagesForDay(sessionDate: string, limit: number) {
  const pages = await unstable_cache(
    async (): Promise<WhyPage[]> => {
      const db = getDb();
      if (!db) return [];
      return (await db.select().from(whyPages).where(eq(whyPages.sessionDate, sessionDate)).orderBy(desc(whyPages.createdAt)).limit(limit)).map(toPage);
    },
    ["why-pages-day", sessionDate, String(limit)],
    { tags: [dayTag(sessionDate)], revalidate: WEEK },
  )();
  return pages.map(withRightYear);
}

const recentWhyPages = unstable_cache(
  (limit: number) =>
    safe([] as WhyPage[], async () => {
      const db = getDb();
      if (!db) return [];
      return (await db.select().from(whyPages).orderBy(desc(whyPages.sessionDate), desc(whyPages.createdAt)).limit(limit)).map(toPage);
    }),
  ["why-pages-recent"],
  { tags: [WHY_TAG], revalidate: WEEK },
);

/** The newest pages across all stocks, newest session first. */
export const listRecentWhyPages = async (limit: number) => (await recentWhyPages(limit)).map(withRightYear);

export type WhyStats = { pages: number; stocks: number; days: number; firstDay: string | null };

/** Totals for the "How it's built" page: explainer pages, stocks and trading days covered, and the first day. */
export const getWhyStats = unstable_cache(
  () =>
    safe({ pages: 0, stocks: 0, days: 0, firstDay: null } as WhyStats, async () => {
      const db = getDb();
      if (!db) return { pages: 0, stocks: 0, days: 0, firstDay: null };
      const [row] = await db
        .select({
          pages: sql<number>`count(*)::int`,
          stocks: sql<number>`count(distinct ${whyPages.symbol})::int`,
          days: sql<number>`count(distinct ${whyPages.sessionDate})::int`,
          firstDay: sql<string | null>`min(${whyPages.sessionDate})`,
        })
        .from(whyPages);
      return { pages: row?.pages ?? 0, stocks: row?.stocks ?? 0, days: row?.days ?? 0, firstDay: row?.firstDay ? String(row.firstDay).slice(0, 10) : null };
    }),
  ["why-stats"],
  { tags: [WHY_TAG], revalidate: 60 * 60 * 24 },
);
