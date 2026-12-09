// The reader's stocks at the last close, each with its move, a one month line and how it has done since they followed it.
// Shown on the dashboard under the latest brief.
import Link from "next/link";
import { Sparkline } from "./price-chart";
import { StockLogo } from "./stock-logo";
import styles from "./newsletter-landing.module.css";

export type WatchlistMove = {
  symbol: string;
  name: string;
  changePercent: number;
  date: string;
  closes: number[];
  /** The move since the reader started following, measured from the close on `since`. */
  since: { since: string; changePercent: number } | null;
};

const shortDay = (date: string) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" }).format(new Date(`${date}T12:00:00Z`));
const signed = (value: number) => `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;

const dayLabel = (date: string) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" }).format(new Date(`${date}T12:00:00Z`));

export function WatchlistMoves({ moves }: { moves: WatchlistMove[] }) {
  if (moves.length === 0) return null;
  return (
    <div className={styles.watchMoves}>
      <div className={styles.watchMovesHead}>
        <h2 className={styles.briefingHeading}>Your stocks at the last close</h2>
        <span>{dayLabel(moves[0].date)}</span>
      </div>
      <ul>
        {moves.map((move) => {
          const up = move.changePercent >= 0;
          return (
            <li key={move.symbol}>
              <Link href={`/why/${move.symbol.toLowerCase().replace(/\./g, "-")}`}>
                <StockLogo symbol={move.symbol} />
                <span className={styles.watchMovesName}><strong>{move.symbol}</strong><small>{move.name}</small></span>
                <span className={styles.watchMovesSpark}><Sparkline history={move.closes.map((close, index) => ({ date: String(index), close }))} up={up} /></span>
                <span className={styles.watchChange}>
                  <span className={up ? styles.watchUp : styles.watchDown}>{signed(move.changePercent)}</span>
                  {move.since && (
                    <small className={styles.watchSince} title={`Since the close on ${shortDay(move.since.since)}, before you followed ${move.symbol}`}>
                      <b className={move.since.changePercent >= 0 ? styles.watchUp : styles.watchDown}>{signed(move.since.changePercent)}</b> since {shortDay(move.since.since)}
                    </small>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {moves.some((move) => move.since) && <p className={styles.watchSinceNote}>The smaller figure is each stock&apos;s move since you started following it.</p>}
    </div>
  );
}
