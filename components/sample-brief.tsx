import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SampleAsk } from "./sample-ask";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { SpotGlow } from "./spot-glow";
import styles from "./sample-brief.module.css";
import { resolveStock } from "@/lib/stock-lookup";
import { SHOWCASE_LEAD, SHOWCASE_STORY_TITLE, SHOWCASE_SUBJECT, SHOWCASE_SUMMARY, SHOWCASE_WATCHLIST } from "@/lib/sample-brief-data";

const SHOWCASE_REST = [
  { ticker: "TSLA", change: "-2.4%", up: false, text: "Tesla slipped after delivering fewer cars than analysts hoped. One quarter is a snapshot, not the whole story, but it puts pressure on the next report to show a rebound." },
  { ticker: "AAPL", change: "+1.2%", up: true, text: "Apple edged up as its subscription business keeps growing. Subscriptions bring in steady, repeat money, which investors like more than one big gadget sale. Nothing here changes the bigger picture." },
  { ticker: "JPM", change: "-0.6%", up: false, text: "JPMorgan dipped while investors waited on interest rate news. Rates change how much banks earn on loans, so bank stocks tend to wobble before big announcements. Just waiting, nothing broke." },
  { ticker: "MSFT", change: "+0.4%", up: true, text: "Quiet day. Nothing material." },
] as const;

// The business behind each stock: numbers from the latest quarterly report, read in plain words.
const SHOWCASE_BUSINESS = [
  { ticker: "NVDA", period: "Quarter ended Jul 26", stats: [["Sales", "$96.2B"], ["vs a year ago", "+56%"], ["Profit margin", "62%"], ["Cash", "$22.4B"], ["Debt", "$33.4B"]], text: "Nvidia sold $96.2B of stuff in its latest quarter, 56% more than a year ago, and kept about 62¢ of every $1 as profit. That is unusually high for any company." },
  { ticker: "TSLA", period: "Quarter ended Sep 30", stats: [["Sales", "$28.0B"], ["vs a year ago", "0%"], ["Profit margin", "3%"], ["Cash", "$17.9B"], ["Debt", "$8.0B"]], text: "Tesla's sales were flat against a year ago and it kept about 3¢ of every $1 as profit. Thin, but it holds more than twice as much cash as debt." },
  { ticker: "AAPL", period: "Quarter ended Sep 26", stats: [["Sales", "$114.5B"], ["vs a year ago", "+12%"], ["Profit margin", "27%"], ["Cash", "$36.3B"], ["Debt", "$78.1B"]], text: "Apple grew sales 12% and kept 27¢ of every $1. It carries more debt than cash, which big steady earners often do on purpose because borrowing is cheap for them." },
] as const;

// How each stock compares with the biggest companies in its industry.
const SHOWCASE_RIVALS = [
  {
    ticker: "NVDA",
    rows: [["NVDA", "+3.1%", true, "+56%", "62%"], ["AVGO", "+1.4%", true, "+22%", "35%"], ["AMD", "+0.9%", true, "+32%", "12%"], ["MU", "+2.2%", true, "+46%", "28%"]],
    text: "The whole chip group rose, but Nvidia rose the most. It is also growing faster and keeping more of each $1 than its biggest rivals, which is why the AI spending news hit it hardest.",
  },
  {
    ticker: "TSLA",
    rows: [["TSLA", "-2.4%", false, "0%", "3%"], ["GM", "+0.3%", true, "+4%", "5%"], ["F", "+0.1%", true, "+2%", "3%"]],
    text: "Tesla fell while other carmakers barely moved, so this was a Tesla story, not an industry one. Its margin now looks a lot like the old carmakers it used to beat easily.",
  },
] as const;

export function SampleBrief() {
  return (
    <div className={styles.page}>
      <SiteHeader signIn />
      <SpotGlow>
      <main className={styles.main}>
        <div className={styles.intro}>
          <span className={styles.kicker}>Sample brief</span>
          <h1>This is what lands every trading day</h1>
          <p>One short brief, posted at 5 PM ET right after the market closes. What moved, why, the business behind each stock and how it stacks up against rivals, in words anyone can follow. Still curious? Ask a question right inside the brief. We email you the moment it&apos;s up.</p>
        </div>

        <figure className={styles.mailFrame} aria-label="Example of a Metric Finance daily brief">
          <div className={styles.mailBar} aria-hidden="true">
            <span /><span /><span />
            <em>metricfinance.app/brief</em>
          </div>
          <div className={styles.mailMeta}>
            <div className={styles.mailFrom}><strong>Today&apos;s brief</strong><span>Posted at 5:00 PM ET</span></div>
            <h2 className={styles.mailSubject}>{SHOWCASE_SUBJECT}</h2>
          </div>
          <div className={styles.mailBody}>
            <div className={styles.mailSection}>
              <div className={styles.mailLabel}>Today in one sentence</div>
              <p className={styles.mailLead}>{SHOWCASE_SUMMARY}</p>
            </div>

            <div className={styles.mailSection}>
              <div className={styles.mailLabel}>Your watchlist</div>
              {SHOWCASE_WATCHLIST.map((row) => (
                <div className={styles.mailGlance} key={row.ticker}>
                  <span className={styles.mailTicker}>{row.ticker}</span>
                  <span className={row.up ? styles.mailUp : styles.mailDown}>{row.change}</span>
                  <span className={styles.mailSignal}>{row.signal}</span>
                </div>
              ))}
            </div>

            {/* Everything about one stock sits together, biggest story first, the same as the real brief (lib/newsletter/by-stock.ts). */}
            {SHOWCASE_WATCHLIST.map(({ ticker, change, up }) => {
              const text = SHOWCASE_REST.find((row) => row.ticker === ticker)?.text;
              const business = SHOWCASE_BUSINESS.find((row) => row.ticker === ticker);
              const rivals = SHOWCASE_RIVALS.find((row) => row.ticker === ticker);
              return (
                <section className={styles.mailSection} key={ticker} aria-label={ticker}>
                  <div className={styles.mailStock}>
                    <h3>{ticker}</h3>
                    <span className={styles.mailCompany}>{resolveStock(ticker)?.name}</span>
                    <span className={up ? styles.mailUp : styles.mailDown}>{change}</span>
                  </div>
                  {text ? <p className={styles.mailStory}>{text}</p> : (
                    <>
                      <div className={styles.mailLabel}>The one change worth understanding</div>
                      <h4 className={styles.mailStoryTitle}>{SHOWCASE_STORY_TITLE}</h4>
                      {SHOWCASE_LEAD.map(([lead, words]) => (
                        <p className={styles.mailStory} key={lead}><strong>{lead}</strong> {words}</p>
                      ))}
                    </>
                  )}

                  {business && (
                    <div className={styles.mailPart}>
                      <h4>The business</h4>
                      <div className={styles.mailTableWrap}>
                        <table className={styles.mailTable}>
                          <colgroup>{[13, 19, 14, 16, 19, 19].map((width, index) => <col key={index} style={{ width: `${width}%` }} />)}</colgroup>
                          <thead><tr><th scope="col">Stock</th>{business.stats.map(([name]) => <th scope="col" key={name}>{name}</th>)}</tr></thead>
                          <tbody>
                            <tr className={styles.mailSelf}>
                              <th scope="row">{ticker}</th>
                              {business.stats.map(([name, value]) => <td key={name}>{value}</td>)}
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <span className={styles.mailPeriod}>{business.period}</span>
                      <p>{business.text}</p>
                    </div>
                  )}

                  {rivals && (
                    <div className={styles.mailPart}>
                      <h4>Against its rivals</h4>
                      <table className={styles.mailTable}>
                        <colgroup><col style={{ width: "25%" }} /></colgroup>
                        <thead><tr><th scope="col">Stock</th><th scope="col">Today</th><th scope="col">Sales growth</th><th scope="col">Margin</th></tr></thead>
                        <tbody>
                          {rivals.rows.map(([rival, move, rose, growth, margin]) => (
                            <tr key={rival} className={rival === ticker ? styles.mailSelf : undefined}>
                              <th scope="row">{rival}</th>
                              <td className={rose ? styles.mailUp : styles.mailDown}>{move}</td>
                              <td>{growth}</td>
                              <td>{margin}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p>{rivals.text}</p>
                    </div>
                  )}
                </section>
              );
            })}

            <div className={styles.mailSection}>
              <p className={styles.mailNote}>Company numbers are from each company&apos;s latest quarterly report filed with the SEC. Profit margin is profit as a share of sales. Rivals are the biggest listed companies in the same industry.</p>
            </div>

            <div className={`${styles.mailSection} ${styles.mailIdea}`}>
              <div className={styles.mailLabel}>One idea you can use</div>
              <h3>Capex</h3>
              <p>Capex is short for capital expenditure: money a company spends on big lasting things like data centers, factories, and chips, instead of everyday costs like salaries. When a company raises its capex, it is betting demand will grow. And whoever sells the equipment gets that money as sales.</p>
            </div>

            <div className={styles.mailSection}>
              <div className={styles.mailLabel}>What to watch next</div>
              <ul className={styles.mailWatch}>
                <li><strong>Nvidia earnings.</strong> The number to look for is data center revenue growth. If it keeps climbing, the AI spending story holds up.</li>
                <li><strong>Tesla&apos;s next delivery report.</strong> Look for deliveries beating what analysts expect.</li>
              </ul>
            </div>

            <div className={styles.mailSection}>
              <SampleAsk />
            </div>

            <div className={styles.mailSignoff}>
              <p>That&apos;s the brief. See you tomorrow at 5.</p>
            </div>

            <div className={styles.mailFoot}>
              <span>Manage your watchlist</span>
              <span>Not financial advice. Unsubscribe</span>
            </div>
          </div>
          <figcaption>Example only. Illustrative content, not real market data or advice.</figcaption>
        </figure>

        <div className={styles.ctaWrap}>
          <Link href="/#signup" className={styles.cta}>Build my watchlist <ArrowRight size={16} /></Link>
          <span>Free. No credit card. Unsubscribe in one click.</span>
        </div>
      </main>
      </SpotGlow>
      <SiteFooter />
    </div>
  );
}
