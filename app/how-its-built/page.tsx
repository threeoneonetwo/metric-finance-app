// "How it's built": the product, the daily pipeline, the decisions behind it and live numbers from the database.
// Rebuilt at most once an hour (and when new /why pages are written), so it stays cheap on the free hosting plan.
import type { Metadata } from "next";
import Link from "next/link";
import { getWhyStats } from "@/db/why";
import { PageShell } from "@/components/page-shell";
import styles from "@/components/page.module.css";
import how from "@/components/how-its-built.module.css";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "How Metric Finance Is Built | Metric Finance",
  description: "The pipeline, data sources, guardrails and product decisions behind Metric Finance, a free daily brief that explains your stocks in plain English.",
  alternates: { canonical: "/how-its-built" },
};

const STEPS = [
  {
    title: "A scheduled job wakes up after the close",
    body: "Every weekday at 5 PM ET a Vercel cron starts the run. It checks a market calendar worked out from the exchange rules, so holidays are skipped without anyone updating a list.",
    tags: ["Vercel cron", "Market calendar"],
  },
  {
    title: "It gathers the facts for each stock",
    body: "Closing prices and the S&P 500 come from Yahoo Finance, the latest quarterly sales, margins, cash and debt from SEC filings, plus each company's closest rivals, recent headlines and the next earnings date.",
    tags: ["Yahoo Finance", "SEC EDGAR", "News headlines"],
  },
  {
    title: "Claude writes the brief to a strict format",
    body: "The model must answer through a single tool call with a fixed schema: a headline, each stock's move and why, and a plain words line for the numbers. Anything that doesn't fit the schema is rejected instead of published.",
    tags: ["Claude API", "Structured output"],
  },
  {
    title: "The brief is published on the site",
    body: "Each brief is saved to Postgres and lives behind a private signed link. The email is only a short preview, sent through Amazon SES, that brings the reader back to the full brief and the question box.",
    tags: ["Neon Postgres", "Amazon SES", "Signed links"],
  },
  {
    title: "The biggest movers get public pages",
    body: "The same evening, the day's biggest gainers and losers plus the most popular stocks get their own explainer page under /why, and search engines are told about them straight away through IndexNow.",
    tags: ["/why pages", "IndexNow"],
  },
  {
    title: "Every step reports back",
    body: "Signups, confirmations, brief opens, shares and each job run are recorded in PostHog, so the funnel and the health of the pipeline can be checked in one dashboard.",
    tags: ["PostHog"],
  },
];

const DECISIONS = [
  {
    title: "The brief lives on the site, not in the inbox",
    body: "A short email lands better with spam filters, and keeping the full brief on the site lets readers ask follow up questions and lets us measure real reading instead of email opens.",
  },
  {
    title: "Free data first",
    body: "Prices come from Yahoo Finance and company numbers from SEC filings, with Nasdaq and a paid provider only as fallbacks. Adding a reader or a stock adds no data cost, so the free product can grow.",
  },
  {
    title: "Guardrails run before the model",
    body: "Questions about a brief first pass a rule based check that declines buy or sell advice and stocks outside the reader's watchlist without spending a model call. The model then has to classify each question before it may answer.",
  },
  {
    title: "Every AI write is paid for once",
    body: "Each stock gets one explainer per trading day, cached and reused by everyone who asks, with daily caps on fresh writes. A 7,000 page section was removed after crawlers caused 376,000 cache rebuilds in a month.",
  },
  {
    title: "Privacy by design",
    body: "Readers are tracked by a random id, never their email. The text of questions and answers is never stored or sent to analytics, and our own test accounts are flagged so they never skew the numbers.",
  },
  {
    title: "Measured as a funnel, not a vanity number",
    body: "Each stage from first visit to a returning reader is its own event, tagged with where the signup came from, so it is clear which pages and stocks actually turn visitors into readers.",
  },
];

const FUNNEL = ["Visit", "Stock search or /why page", "Signup", "Email confirmed", "First brief", "Returning reader"];

const STACK: Array<[string, string]> = [
  ["App", "Next.js 16, React 19, TypeScript"],
  ["Design", "Tailwind and CSS Modules"],
  ["Database", "Postgres on Neon with Drizzle ORM"],
  ["AI", "Claude API with structured tool calls"],
  ["Email", "Amazon SES with SNS delivery events"],
  ["Hosting", "Vercel with cron jobs and cached pages"],
  ["Data", "Yahoo Finance, SEC EDGAR, news headlines"],
  ["Analytics", "PostHog and Google Analytics"],
  ["Search", "Sitemap, structured data, IndexNow"],
];

const MIN_PAGES_TO_SHOW = 100;

const monthYear = (day: string) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${day}T12:00:00Z`));
const count = (value: number) => new Intl.NumberFormat("en-US").format(value);

export default async function HowItsBuilt() {
  const stats = await getWhyStats();

  return (
    <PageShell crumbs={[{ name: "How it's built", href: "/how-its-built" }]}>
      <div className={styles.hero}>
        <span className={styles.eyebrow}>Behind the product</span>
        <h1 className={styles.h1}>How Metric Finance is built</h1>
        <p className={styles.lead}>
          Metric Finance explains your stocks in plain English. Pick up to five and every trading day after the close you get a short brief on what moved and why. Here is the system behind it and the decisions that shaped it.
        </p>
      </div>

      {/* Hidden until the numbers say something: the nightly /why job adds about 24 pages each trading day. */}
      {stats.pages >= MIN_PAGES_TO_SHOW && (
        <section aria-label="Live numbers">
          <div className={how.stats}>
            <div className={how.stat}><strong>{count(stats.pages)}</strong><span>explainer pages published</span></div>
            <div className={how.stat}><strong>{count(stats.stocks)}</strong><span>different stocks explained</span></div>
            <div className={how.stat}><strong>{count(stats.days)}</strong><span>trading days covered</span></div>
            <div className={how.stat}><strong>$0</strong><span>cost to readers</span></div>
          </div>
          <p className={how.statsNote}>Live from the database{stats.firstDay ? `, counting since ${monthYear(stats.firstDay)}` : ""}. Updated hourly.</p>
        </section>
      )}

      <section>
        <h2 className={styles.groupTitle}>What happens every trading day</h2>
        <ol className={how.flow}>
          {STEPS.map((step) => (
            <li key={step.title}>
              <div className={how.flowBody}>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <div className={how.tags}>{step.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className={styles.groupTitle}>Decisions that shaped it</h2>
        <ul className={how.decisions}>
          {DECISIONS.map((decision) => (
            <li key={decision.title}>
              <h3>{decision.title}</h3>
              <p>{decision.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={styles.groupTitle}>What we measure</h2>
        <ol className={how.funnel}>
          {FUNNEL.map((stage) => <li key={stage}>{stage}</li>)}
        </ol>
      </section>

      <section>
        <h2 className={styles.groupTitle}>Stack</h2>
        <ul className={how.stack}>
          {STACK.map(([area, tools]) => <li key={area}><b>{area}</b> {tools}</li>)}
        </ul>
      </section>

      <div className={styles.cta}>
        <h2>See it for yourself</h2>
        <p>Search any US stock on the homepage for an instant explainer, or pick five and get the brief every trading day. Free.</p>
        <Link className={styles.button} href="/#signup">Start my free brief</Link>
      </div>
      <p className={styles.related}>
        <Link href="/why">Why stocks moved</Link> · <Link href="/brief">See a sample brief</Link>
      </p>
    </PageShell>
  );
}
