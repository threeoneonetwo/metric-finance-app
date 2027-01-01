// The top of a real looking brief, shown beside the signup form so visitors see what they get before they sign up.
// It uses the sample brief's own words; the whole card opens the full sample.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SHOWCASE_LEAD, SHOWCASE_STORY_TITLE, SHOWCASE_SUBJECT, SHOWCASE_SUMMARY, SHOWCASE_WATCHLIST } from "@/lib/sample-brief-data";
import styles from "./brief-preview.module.css";

export function BriefPreview() {
  return (
    <figure className={styles.wrap} aria-label="Preview of a daily brief">
      <div className={styles.card}>
        <div className={styles.head}>
          <span>Your daily brief</span>
          <em>Sample</em>
        </div>
        <div className={styles.body}>
          <p className={styles.subject}>{SHOWCASE_SUBJECT}</p>
          <p className={styles.summary}>{SHOWCASE_SUMMARY}</p>

          <p className={styles.label}>Your watchlist</p>
          <ul className={styles.list}>
            {SHOWCASE_WATCHLIST.map((row) => (
              <li key={row.ticker}>
                <strong>{row.ticker}</strong>
                <span className={row.up ? styles.up : styles.down}>{row.change}</span>
                <span className={styles.signal}>{row.signal}</span>
              </li>
            ))}
          </ul>

          <p className={styles.label}>The one change worth understanding</p>
          <p className={styles.story}>{SHOWCASE_STORY_TITLE}</p>
          {SHOWCASE_LEAD.slice(0, 2).map(([lead, text]) => (
            <p className={styles.text} key={lead}><strong>{lead}</strong> {text}</p>
          ))}
        </div>
        <Link href="/brief" className={styles.more} aria-label="Keep reading the sample brief">Keep reading <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
      <figcaption>Example only, not real market data.</figcaption>
    </figure>
  );
}
