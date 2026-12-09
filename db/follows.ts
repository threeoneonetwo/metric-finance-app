// When each reader started following each stock (table watchlist_follows, migration 0011). Every call is best effort:
// until the migration is run, or if the database hiccups, reads return nothing and the dashboard falls back to the
// date the reader confirmed their email. Nothing here can block a signup or a watchlist save.
import { and, eq, notInArray } from "drizzle-orm";
import { getDb } from "./client";
import { watchlistFollows } from "./schema";

/** Records today as the follow date for stocks new to this reader and forgets stocks they removed. */
export async function syncFollows(subscriberId: string, tickers: string[]) {
  const db = getDb();
  if (!db) return;
  try {
    const symbols = [...new Set(tickers.map((ticker) => ticker.trim().toUpperCase()))];
    await db
      .delete(watchlistFollows)
      .where(symbols.length > 0 ? and(eq(watchlistFollows.subscriberId, subscriberId), notInArray(watchlistFollows.symbol, symbols)) : eq(watchlistFollows.subscriberId, subscriberId));
    if (symbols.length > 0) {
      await db
        .insert(watchlistFollows)
        .values(symbols.map((symbol) => ({ subscriberId, symbol })))
        .onConflictDoNothing();
    }
  } catch (error) {
    console.error("follows: could not save follow dates", error);
  }
}

/** Follow date per stock for one reader. Empty when unknown. */
export async function listFollows(subscriberId: string): Promise<Map<string, Date>> {
  const db = getDb();
  if (!db) return new Map();
  try {
    const rows = await db.select().from(watchlistFollows).where(eq(watchlistFollows.subscriberId, subscriberId));
    return new Map(rows.map((row) => [row.symbol, row.followedAt]));
  } catch {
    return new Map();
  }
}
