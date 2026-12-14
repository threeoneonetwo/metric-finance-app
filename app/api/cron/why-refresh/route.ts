// The daily "why did it move" job. A Vercel cron calls it every weekday at 21:00, 22:00 and 23:00 UTC. On the free plan a
// cron can fire any time within its hour, and one missed run used to mean a missing day, so every call between 5 PM and
// 8 PM in New York does the work. Repeat runs are cheap: each stock's explainer for a session is written once and cached,
// so a second run only rereads it. It runs on its own, so it keeps writing /why pages even while the daily brief is paused.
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
    console.log("why refresh: skipped, not between 5 and 8 PM on a weekday in New York");
    return NextResponse.json({ ok: true, skipped: "not between 5 and 8 PM on a weekday in New York" });
  }
  // Market holidays have no new session, so there is nothing new to explain.
  if (!force && !isTradingDayInNewYork()) {
    return NextResponse.json({ ok: true, skipped: "market holiday" });
  }

  const report = await refreshWhy(Date.now() + 240_000);
  // A run that writes nothing is logged as an error, so it shows up in Vercel's error view (kept for days, unlike plain logs).
  if (report.written.length === 0) console.error("why refresh: nothing written:", JSON.stringify(report));
  else console.log("why refresh:", JSON.stringify(report));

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
  return hour >= 17 && hour < 20 && weekday !== "Sat" && weekday !== "Sun";
}
