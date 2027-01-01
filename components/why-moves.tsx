// The cards that list stock moves on the /why pages: logo, company, the move in green or red, then the headline.
import Link from "next/link";
import type { WhyPage } from "@/db/why";
import { shortName } from "@/lib/stock-entry";
import { longDate, percentText, whyHref } from "@/lib/why";
import { StockLogo } from "./stock-logo";
import styles from "./page.module.css";

/** `by="date"` is for a list about one stock, where the day is what tells the cards apart. */
export function WhyMoves({ items, by = "stock" }: { items: WhyPage[]; by?: "stock" | "date" }) {
  return (
    <ul className={styles.moves}>
      {items.map(({ symbol, sessionDate, explainer }) => {
        const move = percentText(explainer.changePercent);
        return (
          <li key={`${symbol}:${sessionDate}`}>
            <Link href={whyHref(explainer)}>
              <span className={styles.moveTop}>
                {by === "stock" && <StockLogo symbol={symbol} />}
                <span className={styles.moveName}>
                  <strong>{by === "stock" ? symbol : longDate(sessionDate)}</strong>
                  {by === "stock" && <small>{shortName(explainer.company)}</small>}
                </span>
                {move && <span className={`${styles.moveChange} ${explainer.changePercent! >= 0 ? styles.up : styles.down}`}>{move}</span>}
              </span>
              <span className={styles.moveLine}>{explainer.headline}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
