import type { BriefFacts } from "./brief-data";
import type { Brief } from "./brief-schema";
import { symbols } from "@/lib/symbols";

export const esc = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const FONT = "Arial,Helvetica,sans-serif";
export const MONO = "ui-monospace,Menlo,Consolas,monospace";

function move(changePercent: number | null) {
  if (changePercent === null) return { label: "n/a", color: "#8798b4" };
  const sign = changePercent >= 0 ? "+" : "";
  return { label: `${sign}${changePercent.toFixed(1)}%`, color: changePercent >= 0 ? "#3fae64" : "#c74b4b" };
}

/** Money in short form, like "$96.2B" or "$850M". */
export function money(value: number) {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(0)}M`;
  return `${sign}$${abs.toFixed(0)}`;
}

// A growth figure like "+56%", "-3%" or "0%".
const percent = (value: number) => {
  const rounded = Math.round(value) || 0;
  return `${rounded > 0 ? "+" : ""}${rounded}%`;
};

// A margin like "62%", rounded, never "-0%".
const wholePercent = (value: number) => `${Math.round(value) || 0}%`;

// A report date like "Jul 26, 2026".
const shortDate = (day: string) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).format(new Date(`${day}T00:00:00Z`));

function dateLine(asOf: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", month: "short", day: "numeric" }).format(new Date(asOf));
}

export const label = (text: string) =>
  `<p style="margin:0 0 12px;font-family:${MONO};font-size:11px;line-height:16px;font-weight:bold;letter-spacing:1.6px;text-transform:uppercase;color:#6fe0dd;">${esc(text)}</p>`;

export const section = (inner: string) =>
  `<tr><td style="padding:24px 0;border-bottom:1px solid #161f35;">${inner}</td></tr>`;

// ---- Number tables. Real tables with fixed column widths, so the columns line up from one stock to the next.

type Cell = { text: string; color?: string };
type Row = { cells: Cell[]; strong?: boolean };

// Small screens get slightly smaller figures, so six columns fit on a phone. Below about 360px the table scrolls
// sideways on its own; the fixed layout stops it from stretching the whole brief.
const TABLE_CSS = `<style>body>table,table[style*="max-width:560px"]{table-layout:fixed}@media (max-width:460px){.mf-num,.mf-head{font-size:12px !important;letter-spacing:0 !important}.mf-num:not(:first-child),.mf-head:not(:first-child){padding-left:4px !important}}</style>`;

// The first column names the stock; every other column is a right aligned number. Text must already be escaped.
// Widths are percentages, one per column.
function numberTable(head: string[], rows: Row[], widths: number[]) {
  const columns = widths.map((width) => `<col style="width:${width}%;">`).join("");
  const titles = head
    .map((name, index) => `<th scope="col" class="mf-head" style="padding:0 0 8px ${index === 0 ? 0 : 8}px;border-bottom:1px solid #26314f;vertical-align:bottom;text-align:${index === 0 ? "left" : "right"};font-family:${MONO};font-size:12px;line-height:16px;font-weight:normal;letter-spacing:.4px;text-transform:uppercase;color:#9aa6c0;">${name}</th>`)
    .join("");
  const body = rows
    .map((row) => {
      const weight = row.strong ? "bold" : "normal";
      const cells = row.cells.map((cell, index) => {
        const color = cell.color ?? (row.strong || index === 0 ? "#ffffff" : "#b6b8be");
        const font = `font-family:${MONO};font-size:13px;line-height:18px;font-weight:${weight};color:${color};`;
        return index === 0
          ? `<th scope="row" class="mf-num" style="padding:9px 0;border-bottom:1px solid #161f35;text-align:left;${font}">${cell.text}</th>`
          : `<td class="mf-num" style="padding:9px 0 9px 8px;border-bottom:1px solid #161f35;text-align:right;white-space:nowrap;${font}">${cell.text}</td>`;
      });
      return `<tr>${cells.join("")}</tr>`;
    })
    .join("");
  return `<div style="overflow-x:auto;"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;min-width:300px;table-layout:fixed;border-collapse:collapse;"><colgroup>${columns}</colgroup><thead><tr>${titles}</tr></thead><tbody>${body}</tbody></table></div>`;
}

// One table for every stock's latest report, then the plain words reading of each. Text must already be escaped.
// `single` is for a block about one stock, where naming it again above the reading would only repeat the heading.
export function businessBlock(rows: Array<{ ticker: string; period: string; stats: string[]; note: string }>, { single = false } = {}) {
  const table = numberTable(
    ["Stock", "Sales", "vs a year ago", "Profit margin", "Cash", "Debt"],
    rows.map((row) => ({ strong: true, cells: [row.ticker, ...row.stats].map((text) => ({ text })) })),
    [13, 19, 14, 16, 19, 19], // Money needs more room than percentages.
  );
  const notes = rows
    .map((row) => `<div style="padding:14px 0 0;">
        ${single ? "" : `<span style="font-family:${MONO};font-size:14px;font-weight:bold;color:#ffffff;">${row.ticker}</span>`}
        <span style="font-family:${FONT};font-size:12px;color:#9aa6c0;padding-left:${single ? 0 : 8}px;">${row.period}</span>
        <p style="margin:4px 0 0;font-family:${FONT};font-size:14px;line-height:22px;color:#b6b8be;">${row.note}</p>
      </div>`)
    .join("");
  return `${table}${notes}`;
}

const rivalsTable = (rows: Row[]) => numberTable(["Stock", "Today", "Sales growth", "Margin"], rows, [25, 25, 25, 25]);

// ---- Briefs saved before January 2027 keep their old HTML in the database, so they are tidied when they are opened.

const OLD_BUSINESS = /(?:<div style="padding:14px 0;border-top:1px solid #10182b;">\s*<span[^>]*>[^<]*<\/span>\s*<span[^>]*>[^<]*<\/span>\s*<div style="margin-top:2px;">(?:<div style="display:inline-block;[^"]*"><div[^>]*>[^<]*<\/div><div[^>]*>[^<]*<\/div><\/div>){5}<\/div>\s*<p[^>]*>[^<]*<\/p>\s*<\/div>)+/g;
const OLD_STOCK = /<span[^>]*>([^<]*)<\/span>\s*<span[^>]*>([^<]*)<\/span>\s*<div style="margin-top:2px;">([\s\S]*?)<\/div>\s*<p[^>]*>([^<]*)<\/p>/g;
const OLD_STAT = /<div style="display:inline-block;[^"]*"><div[^>]*>[^<]*<\/div><div[^>]*>([^<]*)<\/div><\/div>/g;
const OLD_RIVALS = /<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:0 10px 6px 0;[\s\S]*?<\/table>/g;

/** A saved brief ready to show: no old share block, amounts as symbols, and its numbers in proper tables. */
export function forDisplay(html: string) {
  const rebuilt = withoutShareBlock(html)
    .replace(OLD_BUSINESS, (block) =>
      businessBlock(
        [...block.matchAll(OLD_STOCK)].map(([, ticker, period, stats, note]) => ({
          ticker,
          period,
          stats: [...stats.matchAll(OLD_STAT)].map((stat) => stat[1]),
          note: symbols(note, { onlyMoney: true }),
        })),
      ),
    )
    .replace(OLD_RIVALS, (table) =>
      rivalsTable(
        [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].slice(1).map(([, row], index) => ({
          strong: index === 0,
          cells: [...row.matchAll(/<td style="[^"]*?;color:([^;"]+);">([^<]*)<\/td>/g)].map(([, color, text], column) => ({ text, color: column === 1 ? color : undefined })),
        })),
      ),
    )
    // Only the text between tags, never styles or links.
    .replace(/>([^<]+)</g, (_, text: string) => `>${symbols(text)}<`);
  return rebuilt.includes(TABLE_CSS) ? rebuilt : rebuilt.replace("</head>", () => `${TABLE_CSS}</head>`);
}

/** Removes the "share today's idea" block from a brief saved before it was taken out (the page has its own share card). */
export function withoutShareBlock(html: string) {
  return html.replace(/<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border:1px dashed #2b3a66;[\s\S]*?<\/td><\/tr><\/table>/, "");
}

export function renderBriefEmail(input: {
  brief: Brief;
  facts: BriefFacts;
  tickers: string[];
  baseUrl: string;
  manageUrl: string;
  unsubscribeUrl: string;
}) {
  const { brief, facts } = input;
  const tickers = input.tickers.filter((ticker) => facts.tickers.has(ticker));
  const date = dateLine(facts.asOf);
  const pull = (ticker: string) => move(facts.tickers.get(ticker)?.changePercent ?? null);

  const glance = brief.glance
    .map((row) => {
      const m = pull(row.ticker);
      return `<tr>
        <td width="56" style="padding:9px 0;border-top:1px solid #10182b;font-family:${MONO};font-size:14px;font-weight:bold;color:#ffffff;">${esc(row.ticker)}</td>
        <td width="66" style="padding:9px 0;border-top:1px solid #10182b;font-family:${MONO};font-size:13px;font-weight:bold;color:${m.color};">${m.label}</td>
        <td style="padding:9px 0;border-top:1px solid #10182b;font-family:${FONT};font-size:14px;line-height:20px;color:#b6b8be;">${esc(row.signal)}</td>
      </tr>`;
    })
    .join("");

  const leadParts: Array<[string, string]> = [
    ["What happened.", brief.lead.whatHappened],
    ["Why it matters.", brief.lead.whyItMatters],
    ["What it changes.", brief.lead.whatItChanges],
    ["What it doesn't prove.", brief.lead.whatItDoesntProve],
    ["Next checkpoint.", brief.lead.nextCheckpoint],
  ];
  const lead = leadParts
    .map(([head, text]) => `<p style="margin:0 0 10px;font-family:${FONT};font-size:14px;line-height:23px;color:#b6b8be;"><strong style="color:#ffffff;">${esc(head)}</strong> ${esc(text)}</p>`)
    .join("");

  const rest = brief.rest
    .map((row) => {
      const m = pull(row.ticker);
      return `<div style="padding:12px 0;border-top:1px solid #10182b;">
        <span style="font-family:${MONO};font-size:14px;font-weight:bold;color:#ffffff;">${esc(row.ticker)}</span>
        <span style="font-family:${MONO};font-size:13px;font-weight:bold;color:${m.color};padding-left:10px;">${m.label}</span>
        <p style="margin:6px 0 0;font-family:${FONT};font-size:14px;line-height:22px;color:#b6b8be;">${esc(row.text)}</p>
      </div>`;
    })
    .join("");

  // The business behind each stock: the latest report's numbers, then the plain words reading of them.
  const notes = new Map((brief.numbers ?? []).map((row) => [row.ticker, row]));
  const businessRows = tickers.flatMap((ticker) => {
    const report = facts.tickers.get(ticker)?.fundamentals;
    const note = notes.get(ticker)?.business;
    if (!report || !note) return [];
    const stats = [
      money(report.revenue),
      report.revenueGrowthPercent === null ? "n/a" : percent(report.revenueGrowthPercent),
      report.netMarginPercent === null ? "n/a" : wholePercent(report.netMarginPercent),
      report.cash === null ? "n/a" : money(report.cash),
      report.debt === null ? "n/a" : money(report.debt),
    ];
    return [{ ticker: esc(ticker), period: `Quarter ended ${esc(shortDate(report.periodEnd))}`, stats: stats.map(esc), note: esc(note) }];
  });
  const business = businessRows.length > 0 ? businessBlock(businessRows) : "";

  // How each stock compares with the biggest companies in its industry: today's move, sales growth and margin side by side.
  const rivals = tickers
    .flatMap((ticker) => {
      const item = facts.tickers.get(ticker);
      const note = notes.get(ticker)?.rivals;
      if (!item || !note || !item.peers?.length) return [];
      const rows = [
        { ticker, change: item.changePercent, growth: item.fundamentals?.revenueGrowthPercent ?? null, margin: item.fundamentals?.netMarginPercent ?? null, self: true },
        ...item.peers.map((peer) => ({ ticker: peer.ticker, change: peer.changePercent, growth: peer.revenueGrowthPercent, margin: peer.netMarginPercent, self: false })),
      ];
      const table = rivalsTable(
        rows.map((row) => {
          const m = move(row.change);
          return {
            strong: row.self,
            cells: [
              { text: esc(row.ticker) },
              { text: m.label, color: m.color },
              { text: row.growth === null ? "n/a" : percent(row.growth) },
              { text: row.margin === null ? "n/a" : wholePercent(row.margin) },
            ],
          };
        }),
      );
      return [`<div style="padding:14px 0 6px;">
        ${table}
        <p style="margin:8px 0 0;font-family:${FONT};font-size:14px;line-height:22px;color:#b6b8be;">${esc(note)}</p>
      </div>`];
    })
    .join("");

  const watch = brief.watchNext
    .map((row) => `<li style="margin:0 0 10px;font-family:${FONT};font-size:14px;line-height:22px;color:#b6b8be;"><strong style="color:#ffffff;">${esc(row.label)}</strong> ${esc(row.text)}</li>`)
    .join("");

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>${esc(brief.subject)}</title><meta name="mf-hook" content="${esc(brief.hook ?? "")}">${TABLE_CSS}</head>
<body style="margin:0;padding:0;background:#05070d;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#05070d;">${esc(brief.todayInOneSentence.slice(0, 110))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#05070d;"><tr><td align="center" style="padding:28px 16px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
  <tr><td style="padding-bottom:6px;font-family:${MONO};font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#7d879f;">Metric Finance &middot; ${esc(date)}</td></tr>
  ${section(`${label("Today in one sentence")}<p style="margin:0;font-family:${FONT};font-size:18px;line-height:27px;font-weight:bold;letter-spacing:-0.2px;color:#f2f5fa;">${esc(brief.todayInOneSentence)}</p>`)}
  ${section(`${label("Your watchlist")}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${glance}</table>`)}
  ${section(`${label("The one change worth understanding")}<h2 style="margin:0 0 12px;font-family:${FONT};font-size:19px;line-height:25px;font-weight:bold;letter-spacing:-0.3px;color:#ffffff;">${esc(brief.lead.title)}</h2>${lead}`)}
  ${section(`${label("The rest of your stocks")}${rest}`)}
  ${business ? section(`${label("The business behind your stocks")}${business}<p style="margin:10px 0 0;font-family:${FONT};font-size:12px;line-height:18px;color:#56668a;">From each company's latest quarterly report filed with the SEC. Profit margin is profit as a share of sales.</p>`) : ""}
  ${rivals ? section(`${label("How they stack up against rivals")}${rivals}<p style="margin:10px 0 0;font-family:${FONT};font-size:12px;line-height:18px;color:#56668a;">Rivals are the biggest listed companies in the same industry. Sales growth compares the latest quarter with a year earlier.</p>`) : ""}
  <tr><td style="padding:24px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#08141a;border:1px solid #1d2f3a;border-radius:14px;padding:20px;">
    ${label("One idea you can use")}
    <h2 style="margin:0 0 8px;font-family:${FONT};font-size:22px;line-height:28px;font-weight:bold;letter-spacing:-0.5px;color:#ffffff;">${esc(brief.idea.term)}</h2>
    <p style="margin:0;font-family:${FONT};font-size:14px;line-height:23px;color:#c4ccd8;">${esc(brief.idea.explanation)}</p>
  </td></tr></table></td></tr>
  ${section(`${label("What to watch next")}<ul style="margin:0;padding-left:18px;">${watch}</ul>`)}
  <tr><td style="padding:24px 0 8px;">
    <p style="margin:0;font-family:${FONT};font-size:15px;line-height:22px;font-weight:bold;color:#dfe3ee;">That's the brief. See you tomorrow at 5.</p>
  </td></tr>
  <tr><td style="padding-top:22px;font-family:${FONT};font-size:12px;line-height:18px;color:#56668a;">
    <a href="${input.manageUrl}" style="color:#6fe0dd;text-decoration:none;">Manage your watchlist</a><br><br>
    Not financial advice. Market data may be delayed. <a href="${input.unsubscribeUrl}" style="color:#7d879f;">Unsubscribe</a>
  </td></tr>
</table></td></tr></table>
</body></html>`;

  const text = [
    `Metric Finance, ${date}`,
    "",
    "TODAY IN ONE SENTENCE",
    brief.todayInOneSentence,
    "",
    "YOUR WATCHLIST",
    ...brief.glance.map((row) => `${row.ticker} ${pull(row.ticker).label}  ${row.signal}`),
    "",
    "THE ONE CHANGE WORTH UNDERSTANDING",
    brief.lead.title,
    ...leadParts.map(([head, body]) => `${head} ${body}`),
    "",
    "THE REST OF YOUR STOCKS",
    ...brief.rest.map((row) => `${row.ticker} ${pull(row.ticker).label}: ${row.text}`),
    "",
    ...(business ? ["THE BUSINESS BEHIND YOUR STOCKS", ...tickers.flatMap((ticker) => (notes.get(ticker)?.business && facts.tickers.get(ticker)?.fundamentals ? [`${ticker}: ${notes.get(ticker)!.business}`] : [])), ""] : []),
    ...(rivals ? ["HOW THEY STACK UP AGAINST RIVALS", ...tickers.flatMap((ticker) => (notes.get(ticker)?.rivals && facts.tickers.get(ticker)?.peers?.length ? [`${ticker} vs ${facts.tickers.get(ticker)!.peers.map((peer) => peer.ticker).join(", ")}: ${notes.get(ticker)!.rivals}`] : [])), ""] : []),
    `ONE IDEA YOU CAN USE: ${brief.idea.term}`,
    brief.idea.explanation,
    "",
    "WHAT TO WATCH NEXT",
    ...brief.watchNext.map((row) => `- ${row.label} ${row.text}`),
    "",
    "That's the brief. See you tomorrow at 5.",
    "",
    `Manage your watchlist: ${input.manageUrl}`,
    `Not financial advice. Unsubscribe: ${input.unsubscribeUrl}`,
  ].join("\n");

  return { subject: brief.subject, html, text, tickers };
}
