// Groups a brief by stock for the brief page: everything about one company sits together (the move, the story, its numbers and
// its rivals) instead of being spread over four sections. The saved HTML stays as it was written, so this works for every past
// brief too. If any part doesn't look as expected, the brief is returned unchanged, so nothing a reader was sent can go missing.
import { resolveStock } from "@/lib/stock-lookup";
import { businessBlock, esc, FONT, label, MONO, section } from "./render-brief";

const SECTION_START = '<tr><td style="padding:24px 0;border-bottom:1px solid #161f35;">';
const IDEA_START = '<tr><td style="padding:24px 0;"><table';
const DATE_LINE = /<tr><td style="padding-bottom:6px;[^"]*">Metric Finance &middot; [^<]*<\/td><\/tr>/;

const GLANCE_ROW = /<tr>\s*<td width="56"[^>]*>([^<]+)<\/td>\s*<td width="66"[^>]*color:(#[0-9a-f]{6});">([^<]*)<\/td>/g;
const STORY = /(<h2[^>]*>[^<]*<\/h2>)([\s\S]*?)<\/td><\/tr>\s*$/;
const REST_ROW = /<div style="padding:12px 0;border-top:1px solid #10182b;">\s*<span[^>]*>([^<]*)<\/span>\s*<span[^>]*>[^<]*<\/span>\s*<p[^>]*>([^<]*)<\/p>\s*<\/div>/g;
const BUSINESS_ROW = /<tr><th scope="row"[^>]*>([^<]*)<\/th>((?:<td[^>]*>[^<]*<\/td>){5})<\/tr>/g;
const BUSINESS_NOTE = /<div style="padding:14px 0 0;">\s*<span[^>]*>([^<]*)<\/span>\s*<span[^>]*>([^<]*)<\/span>\s*<p[^>]*>([^<]*)<\/p>\s*<\/div>/g;
// The box around each rivals table was styled differently before January 2027, so its style is not matched.
const RIVALS = /<div style="padding:14px 0[^"]*">\s*(<div style="overflow-x:auto;">[\s\S]*?<\/table><\/div>)\s*<p[^>]*>([^<]*)<\/p>\s*<\/div>/g;

const count = (html: string, part: string) => html.split(part).length - 1;
const paragraph = (text: string) => `<p style="margin:0;font-family:${FONT};font-size:14px;line-height:23px;color:#b6b8be;">${text}</p>`;
const part = (title: string, inner: string) =>
  `<div style="padding-top:22px;"><h3 style="margin:0 0 10px;font-family:${FONT};font-size:14px;line-height:20px;font-weight:bold;color:#ffffff;">${title}</h3>${inner}</div>`;

/** A brief ready for the page, grouped by stock. Pass it through `forDisplay` first. */
export function byStock(html: string): string {
  const start = html.indexOf(`${SECTION_START}${label("The one change worth understanding")}`);
  const end = html.indexOf(IDEA_START, start);
  if (start === -1 || end === -1) return html;

  const sections = html.slice(start, end).split(SECTION_START).slice(1);
  const find = (title: string) => sections.find((inner) => inner.startsWith(label(title))) ?? "";
  const story = find("The one change worth understanding");
  const rest = find("The rest of your stocks");
  const business = find("The business behind your stocks");
  const rivals = find("How they stack up against rivals");
  if (sections.length !== [story, rest, business, rivals].filter(Boolean).length) return html;

  const stocks = [...html.slice(0, start).matchAll(GLANCE_ROW)].map(([, ticker, color, move]) => ({ ticker, color, move }));
  const texts = new Map([...rest.matchAll(REST_ROW)].map(([, ticker, text]) => [ticker, text]));
  const rows = new Map([...business.matchAll(BUSINESS_ROW)].map(([, ticker, cells]) => [ticker, [...cells.matchAll(/>([^<]*)<\/td>/g)].map((cell) => cell[1])]));
  const notes = new Map([...business.matchAll(BUSINESS_NOTE)].map(([, ticker, period, note]) => [ticker, { period, note }]));
  const groups = new Map([...rivals.matchAll(RIVALS)].map(([, table, note]) => [/<th scope="row"[^>]*>([^<]*)</.exec(table)?.[1] ?? "", { table, note }]));
  const [, title, body] = STORY.exec(story) ?? [];

  // Every piece must have been picked up, belong to a stock in this brief, and leave exactly one stock for the main story.
  // Each section also has its title, and the two number sections a line on sources, which are written again below.
  const known = (tickers: Iterable<string>) => [...tickers].every((ticker) => stocks.some((stock) => stock.ticker === ticker));
  const leads = stocks.filter((stock) => !texts.has(stock.ticker));
  const complete =
    title && leads.length === 1 &&
    texts.size === Math.max(count(rest, "<p") - 1, 0) &&
    notes.size === Math.max(count(business, "<p") - 2, 0) && rows.size === notes.size && [...rows.keys()].every((ticker) => notes.has(ticker)) &&
    groups.size === Math.max(count(rivals, "<p") - 2, 0) && groups.size === count(rivals, "<table") &&
    [texts, rows, groups].every((map) => known(map.keys()));
  if (!complete) return html;

  const grouped = [leads[0], ...stocks.filter((stock) => stock !== leads[0])]
    .map(({ ticker, color, move }) => {
      const name = resolveStock(ticker)?.name;
      const note = notes.get(ticker);
      const group = groups.get(ticker);
      return section(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;"><tr>
        <td style="vertical-align:baseline;"><h2 style="display:inline;margin:0;font-family:${MONO};font-size:20px;line-height:26px;font-weight:bold;color:#ffffff;">${ticker}</h2>${name ? ` <span style="padding-left:8px;font-family:${FONT};font-size:14px;line-height:20px;color:#9aa6c0;">${esc(name)}</span>` : ""}</td>
        <td align="right" style="padding-left:12px;vertical-align:baseline;white-space:nowrap;font-family:${MONO};font-size:18px;line-height:26px;font-weight:bold;color:${color};">${move}</td>
      </tr></table>
      ${texts.has(ticker) ? paragraph(texts.get(ticker)!) : `${label("The one change worth understanding")}${title.replace("<h2", "<h3").replace("</h2>", "</h3>")}${body}`}
      ${note ? part("The business", businessBlock([{ ticker, period: note.period, stats: rows.get(ticker)!, note: note.note }], { single: true })) : ""}
      ${group ? part("Against its rivals", `${group.table}<div style="padding-top:10px;">${paragraph(group.note)}</div>`) : ""}`);
    })
    .join("");

  const sources = [
    ...(business ? ["Company numbers are from each company's latest quarterly report filed with the SEC. Profit margin is profit as a share of sales."] : []),
    ...(rivals ? ["Rivals are the biggest listed companies in the same industry. Sales growth compares the latest quarter with a year earlier."] : []),
  ];
  const footnote = sources.length > 0 ? section(`<p style="margin:0;font-family:${FONT};font-size:12px;line-height:18px;color:#8b98b8;">${sources.join(" ")}</p>`) : "";

  // The page shows the date and headline above the brief, so the brief's own date line would only repeat them.
  return `${html.slice(0, start)}${grouped}${footnote}${html.slice(end)}`.replace(DATE_LINE, "");
}
