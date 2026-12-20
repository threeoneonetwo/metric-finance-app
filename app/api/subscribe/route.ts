import { after, NextResponse } from "next/server";
import { limitsFor } from "@/lib/plan";
import { allResolvable } from "@/lib/stock-lookup";
import { isRateLimited } from "@/db/rate-limit";
import { upsertSubscriber } from "@/db/subscribers";
import { isInternalEmail, trackServer } from "@/lib/analytics-server";
import { manageUrl } from "@/lib/manage-link";
import { hasSesConfig, sendReturningEmail, sendVerificationEmail } from "@/lib/newsletter/ses";
import { sendSignupAlert } from "@/lib/newsletter/owner-alert";
import { checkEmail } from "@/lib/email-check";
import { emailProblemMessage, suggestEmail } from "@/lib/email-rules";

const TICKER_PATTERN = /^[A-Z0-9.]{1,10}$/;

export async function POST(request: Request) {
  const clientIp =
    request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!isSubscribeBody(body)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const email = body.email.trim().toLowerCase();
  // Only addresses that can really get mail: right shape, no misspelled provider, no throwaway inbox, a real mail
  // server. Our own test addresses skip it. Checked before the rate limit so a typo doesn't use up an attempt.
  const problem = isInternalEmail(email) ? null : await checkEmail(email);
  if (problem) {
    return NextResponse.json(
      { error: emailProblemMessage(problem, email), code: `email_${problem}`, suggestion: problem === "typo" ? suggestEmail(email) : null },
      { status: 400 },
    );
  }

  const tickers = [...new Set(body.tickers.map((ticker) => ticker.trim().toUpperCase()))].slice(0, limitsFor(email).stocks);
  if (tickers.length === 0 || !tickers.every((ticker) => TICKER_PATTERN.test(ticker))) {
    return NextResponse.json({ error: "Invalid tickers" }, { status: 400 });
  }
  if (!allResolvable(tickers)) {
    return NextResponse.json({ error: "One of those stocks is not a US listed stock we can follow." }, { status: 400 });
  }

  if (await tooManyRequests(clientIp, email)) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : undefined;

  const subscriber = await upsertSubscriber({ email, tickers, name });
  if (!subscriber) {
    return NextResponse.json({ error: "Subscriptions are not available right now" }, { status: 503 });
  }

  if (!hasSesConfig()) {
    console.error("subscribe: SES is not configured, skipping email");
  } else {
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://metricfinance.app";
    try {
      if (!subscriber.active && subscriber.verificationToken) {
        await sendVerificationEmail({
          to: subscriber.email,
          verifyUrl: `${baseUrl}/api/verify?token=${subscriber.verificationToken}`,
        });
      } else if (subscriber.active) {
        // They already have an account: send their dashboard link, then tell the visitor below.
        await sendReturningEmail({
          to: subscriber.email,
          dashboardUrl: manageUrl(baseUrl, subscriber.unsubscribeToken),
          unsubscribeUrl: `${baseUrl}/api/unsubscribe?token=${subscriber.unsubscribeToken}`,
        });
      }
    } catch (error) {
      console.error("subscribe: failed to send email", error);
    }
  }

  // The visitor's anonymous PostHog id links this signup to the visit that led to it.
  const visitorId = body.visitorId && body.visitorId.length <= 100 ? body.visitorId : undefined;
  // Where the signup came from (the homepage form, an instant explainer, a /why page), so we can see which one works.
  const source = body.source && /^[a-z_]{1,30}$/.test(body.source) ? body.source : "home_form";
  const internal = isInternalEmail(subscriber.email);
  if (subscriber.active) {
    await trackServer({
      event: "signup_already_subscribed",
      distinctId: visitorId ?? subscriber.id,
      properties: { internal, tickers_count: tickers.length, source },
    });
  } else {
    await trackServer({
      event: "signup_submitted",
      distinctId: visitorId ?? subscriber.id,
      properties: { internal, tickers_count: tickers.length, source },
    });
    if (visitorId) {
      await trackServer({ event: "$identify", distinctId: subscriber.id, anonymousId: visitorId, properties: { internal } });
    }
    // Tell the owner about every new person. Only for a row created just now, so someone resubmitting the form
    // before confirming doesn't send a second alert. Sent after the response so it never slows the signup.
    const isNew = Date.now() - subscriber.createdAt.getTime() < 2 * 60 * 1000;
    if (isNew && !internal) {
      after(() => sendSignupAlert({ email: subscriber.email, tickers, source }));
    }
  }

  // One signup per email: say so plainly. (This deliberately reveals that the address is subscribed.)
  if (subscriber.active) {
    return NextResponse.json(
      { error: "You've already signed up with this email.", code: "already_subscribed" },
      { status: 409 },
    );
  }

  return NextResponse.json({ ok: true, needsVerification: true });
}

function isSubscribeBody(value: unknown): value is { email: string; tickers: string[]; name?: string; visitorId?: string; source?: string } {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  return (
    typeof body.email === "string" &&
    Array.isArray(body.tickers) &&
    body.tickers.every((ticker) => typeof ticker === "string") &&
    (body.name === undefined || typeof body.name === "string") &&
    (body.visitorId === undefined || typeof body.visitorId === "string") &&
    (body.source === undefined || typeof body.source === "string")
  );
}

async function tooManyRequests(ip: string, email: string) {
  try {
    // Per-email cap stops someone using the form to flood a victim's inbox.
    const [ipLimited, emailLimited] = await Promise.all([
      isRateLimited(`subscribe:ip:${ip}`, 5, 60),
      isRateLimited(`subscribe:email:${email}`, 3, 60 * 60),
    ]);
    return ipLimited || emailLimited;
  } catch (error) {
    // Fail open so a rate-limit table outage can't block all signups.
    console.error("subscribe: rate limit check failed", error);
    return false;
  }
}
