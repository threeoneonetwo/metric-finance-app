import { NextResponse } from "next/server";
import { listActiveSubscribers, markSubscribersSent } from "@/db/subscribers";
import { isSameBriefDay } from "@/lib/newsletter/brief-day";
import { gatherBriefFacts } from "@/lib/newsletter/brief-data";
import { trackServerNow } from "@/lib/analytics-server";
import { hasSesConfig } from "@/lib/newsletter/ses";
import { sendDigestToSubscriber, type BriefCache } from "@/lib/newsletter/send-digest";
import { hasBriefWriterConfig } from "@/lib/newsletter/write-brief";
import { briefsPaused } from "@/lib/newsletter/paused";
import { isTradingDayInNewYork } from "@/lib/market-calendar";

export const maxDuration = 300;
// Writing stops here, leaving time to email the last brief and record the run.
const WRITING_BUDGET_MS = 270_000;

export async function GET(request: Request) {
  const deadline = Date.now() + WRITING_BUDGET_MS;
  const authHeader = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Two UTC schedules cover daylight saving; only the one that lands on 5 PM in New York sends.
  if (!isSendHourInNewYork(new Date())) {
    return NextResponse.json({ ok: true, skipped: "not 5 PM in New York" });
  }

  // No brief when the market was closed today (a holiday): there is no new close to explain.
  if (!isTradingDayInNewYork()) {
    return NextResponse.json({ ok: true, skipped: "market holiday" });
  }

  if (await briefsPaused()) {
    return NextResponse.json({ ok: true, skipped: "briefs paused until a new reader signs up" });
  }

  if (!hasBriefWriterConfig() || !hasSesConfig()) {
    return NextResponse.json({ error: "Daily send is not fully configured" }, { status: 503 });
  }

  const now = new Date();
  const allActive = await listActiveSubscribers();
  // Someone who verified since the last run (e.g. after 5pm ET) already got an
  // immediate first briefing for this brief day — skip them here to avoid a duplicate.
  const subscribers = allActive.filter(
    (subscriber) => !subscriber.lastSentAt || !isSameBriefDay(subscriber.lastSentAt, now),
  );
  if (subscribers.length === 0) {
    return NextResponse.json({ ok: true, sent: 0, subscribers: allActive.length });
  }

  const allTickers = Array.from(new Set(subscribers.flatMap((subscriber) => subscriber.tickers)));
  const facts = await gatherBriefFacts(allTickers);
  // A stock without a price is left out of its readers' briefs, so say so loudly instead of dropping it in silence.
  const missingPrices = allTickers.filter((ticker) => !facts.tickers.has(ticker));
  if (missingPrices.length > 0) console.error(`send-daily: no price for ${missingPrices.join(", ")}`);
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://metricfinance.app";
  const cache: BriefCache = new Map();

  const sentIds: string[] = [];
  let noBrief = 0;
  let noData = 0;

  // A few at a time keeps the run inside the time limit without hammering the APIs.
  const queue = [...subscribers];
  const worker = async () => {
    for (let subscriber = queue.shift(); subscriber; subscriber = queue.shift()) {
      try {
        const result = await sendDigestToSubscriber({ subscriber, facts, baseUrl, cache, deadline });
        if (result.sent) sentIds.push(subscriber.id);
        else if (result.reason === "no-brief") noBrief += 1;
        else if (result.reason === "no-data") noData += 1;
      } catch (error) {
        console.error("send-daily: failed for one subscriber", error);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));

  // No email to the owner here any more (they asked to stop the alerts). Failures still show in the Vercel logs and in PostHog as no_brief on daily_send_run.
  if (noBrief > 0) console.error(`send-daily: ${noBrief} of ${subscribers.length} briefs could not be written`);
  if (noData > 0) console.error(`send-daily: ${noData} of ${subscribers.length} readers got no brief because none of their stocks had a price`);

  await markSubscribersSent(sentIds);

  await trackServerNow({
    event: "daily_send_run",
    distinctId: "system",
    properties: {
      $process_person_profile: false,
      internal: false,
      subscribers: subscribers.length,
      sent: sentIds.length,
      failed: subscribers.length - sentIds.length,
      no_brief: noBrief,
      no_data: noData,
      missing_prices: missingPrices.length,
    },
  });

  return NextResponse.json({ ok: true, sent: sentIds.length, subscribers: allActive.length });
}

function isSendHourInNewYork(date: Date) {
  const hour = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hour12: false }).format(date);
  return Number(hour) % 24 === 17;
}
