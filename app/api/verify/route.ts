import { after, NextResponse } from "next/server";
import { isInternalEmail, trackServer } from "@/lib/analytics-server";
import { manageLinkParams } from "@/lib/manage-link";
import { markSubscribersSent, verifySubscriberByToken } from "@/db/subscribers";
import { syncFollows } from "@/db/follows";
import { gatherBriefFacts } from "@/lib/newsletter/brief-data";
import { hasSesConfig } from "@/lib/newsletter/ses";
import { sendDigestToSubscriber } from "@/lib/newsletter/send-digest";
import { briefsPaused } from "@/lib/newsletter/paused";
import { hasBriefWriterConfig } from "@/lib/newsletter/write-brief";

// The first brief is written after the redirect, so confirming is instant; the writing itself can take a minute, or three with a retry.
export const maxDuration = 300;

// Email security scanners prefetch links, so GET only shows a confirm button page; the POST does the work.
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  const destination = new URL("/verify", request.url);
  if (token && /^[a-f0-9]{48}$/.test(token)) destination.searchParams.set("token", token);
  else destination.searchParams.set("error", "invalid");
  return NextResponse.redirect(destination, 307);
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const token = form?.get("token");
  if (typeof token !== "string" || !token) {
    return NextResponse.redirect(new URL("/verify?error=invalid", request.url), 303);
  }

  const subscriber = await verifySubscriberByToken(token);
  if (!subscriber) {
    return NextResponse.redirect(new URL("/verify?error=invalid", request.url), 303);
  }

  await syncFollows(subscriber.id, subscriber.tickers);

  const internal = isInternalEmail(subscriber.email);
  await trackServer({
    event: "email_confirmed",
    distinctId: subscriber.id,
    properties: {
      internal,
      tickers_count: subscriber.tickers.length,
      minutes_to_confirm: Math.round((Date.now() - subscriber.createdAt.getTime()) / 60000),
    },
  });
  for (const ticker of subscriber.tickers) {
    await trackServer({ event: "ticker_followed", distinctId: subscriber.id, properties: { internal, ticker } });
  }

  after(() => sendFirstBriefing(subscriber));

  return NextResponse.redirect(
    new URL(`/manage?${manageLinkParams(subscriber.unsubscribeToken)}&welcome=1`, request.url),
    303,
  );
}

async function sendFirstBriefing(subscriber: { id: string; email: string; tickers: string[]; unsubscribeToken: string }) {
  if (subscriber.tickers.length === 0 || (await briefsPaused())) return;
  if (!hasSesConfig()) {
    console.error("verify: SES is not configured");
    return;
  }

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://metricfinance.app";

  // Send first briefing if fully configured
  if (!hasBriefWriterConfig()) {
    console.info("verify: skipping first briefing (missing Anthropic config)");
    return;
  }

  try {
    const facts = await gatherBriefFacts(subscriber.tickers);
    const result = await sendDigestToSubscriber({ subscriber, facts, baseUrl });
    if (result.sent) {
      await markSubscribersSent([subscriber.id]);
    }
  } catch (error) {
    console.error("verify: failed to send first briefing", error);
  }
}
