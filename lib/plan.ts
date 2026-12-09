// How many stocks and daily follow up questions a reader gets. Every reader gets the same allowance (the Indiana
// University student plan was removed in December 2026). Kept as a function of the email so a paid plan can slot in
// here later. Safe to import on the client.
export type ReaderLimits = { stocks: number; questions: number };

export const READER_LIMITS: ReaderLimits = { stocks: 5, questions: 5 };

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function limitsFor(email?: string | null): ReaderLimits {
  return READER_LIMITS;
}

/** "five", for copy. */
export function stocksInWords(count: number) {
  return count === 5 ? "five" : String(count);
}
