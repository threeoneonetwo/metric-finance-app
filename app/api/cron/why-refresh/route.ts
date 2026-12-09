// The daily "why did it move" job. A Vercel cron calls it every weekday (two UTC schedules in vercel.json cover daylight
// saving; only the run that lands at 5 PM in New York, an hour after the close, does any work). It runs on its own, so
// it keeps writing /why pages even while the daily brief is paused.
// Manual run at any time: GET /api/cron/why-refresh?force=1   with   Authorization: Bearer $CRON_SECRET
import { NextResponse } from "next/server";
import { refreshWhy } from "@/lib/instant/refresh-why";
import { trackServerNow } from "@/lib/analytics-server";
import { isTradingDayInNewYork } from "@/lib/market-calendar";

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const force = new URL(request.url).searchParams.get("force") === "1";
  if (!force && !isRefreshHourInNewYork(new Date())) {
    return NextResponse.json({ ok: true, skipped: "not 5 PM on a weekday in New York" });
  }
  // Market holidays have no new session, so there is nothing new to explain.
  if (!force && !isTradingDayInNewYork()) {
    return NextResponse.json({ ok: true, skipped: "market holiday" });
  }

  const report = await refreshWhy(Date.now() + 240_000);
  console.log("why refresh:", JSON.stringify(report));

  await trackServerNow({
    event: "why_refresh_run",
    distinctId: "system",
    properties: {
      $process_person_profile: false,
      internal: false,
      written: report.written.length,
      failed: report.failed.length,
      note: report.note,
      index_now: report.indexNow,
      forced: force,
    },
  });

  return NextResponse.json(report);
}

function isRefreshHourInNewYork(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hour12: false, weekday: "short" }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value) % 24;
  const weekday = parts.find((part) => part.type === "weekday")?.value;
  return hour === 17 && weekday !== "Sat" && weekday !== "Sun";
}
