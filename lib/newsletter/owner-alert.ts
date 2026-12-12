// Emails the owner whenever someone new signs up, so a signup never goes unnoticed. Sent to SUPPORT_EMAIL (the owner's
// inbox). Our own and test addresses never trigger it. Best effort: a failure is logged and never affects the signup.
import { SUPPORT_EMAIL } from "@/lib/sender";
import { resolveStock } from "@/lib/stock-lookup";
import { hasSesConfig, sendEmail } from "./ses";

const SOURCES: Record<string, string> = {
  home_form: "the homepage signup form",
  instant_home: "the stock search on the homepage",
  instant_why: "a /why explainer page",
};

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

export function buildSignupAlert(input: { email: string; tickers: string[]; source: string; at?: Date }) {
  const when = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(input.at ?? new Date());
  const stocks = input.tickers.map((symbol) => {
    const name = resolveStock(symbol)?.name;
    return name ? `${symbol} (${name})` : symbol;
  });
  const from = SOURCES[input.source] ?? input.source;
  const subject = `New signup on Metric Finance: ${input.email}`;
  const lines = [
    `${input.email} just signed up for Metric Finance.`,
    "",
    `When: ${when} ET`,
    `Stocks: ${stocks.join(", ")}`,
    `Came from: ${from}`,
    "",
    "They have been sent a confirmation email. They start getting the brief once they confirm.",
  ];
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111">
<p style="margin:0 0 14px"><strong>${escape(input.email)}</strong> just signed up for Metric Finance.</p>
<table style="border-collapse:collapse;font-size:14px">
<tr><td style="padding:3px 14px 3px 0;color:#666">When</td><td>${escape(when)} ET</td></tr>
<tr><td style="padding:3px 14px 3px 0;color:#666">Stocks</td><td>${escape(stocks.join(", "))}</td></tr>
<tr><td style="padding:3px 14px 3px 0;color:#666">Came from</td><td>${escape(from)}</td></tr>
</table>
<p style="margin:14px 0 0;color:#666;font-size:13px">They have been sent a confirmation email. They start getting the brief once they confirm.</p>
</div>`;
  return { subject, html, text: lines.join("\n") };
}

export async function sendSignupAlert(input: { email: string; tickers: string[]; source: string }) {
  if (!hasSesConfig()) return;
  try {
    await sendEmail({ to: SUPPORT_EMAIL, ...buildSignupAlert(input), type: "owner_alert" });
  } catch (error) {
    console.error("owner alert: could not send the signup email", error);
  }
}
