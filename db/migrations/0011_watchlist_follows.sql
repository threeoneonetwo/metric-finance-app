-- When each reader started following each stock, for the dashboard's "since you followed" figures. One row per reader per
-- stock; removing a stock deletes its row, so following it again starts a fresh date. Existing watchlists are backfilled
-- with the date the reader confirmed their email (the closest date we have).
CREATE TABLE IF NOT EXISTS "watchlist_follows" (
  "subscriber_id" uuid NOT NULL REFERENCES "subscribers" ("id") ON DELETE CASCADE,
  "symbol" text NOT NULL,
  "followed_at" timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY ("subscriber_id", "symbol")
);

INSERT INTO "watchlist_follows" ("subscriber_id", "symbol", "followed_at")
SELECT "id", jsonb_array_elements_text("tickers"), COALESCE("verified_at", "created_at")
FROM "subscribers"
WHERE "active" = true
ON CONFLICT DO NOTHING;
