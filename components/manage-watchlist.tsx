"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LogOut, MailX, Pencil } from "lucide-react";
import { BriefingHistory, PastBriefs, type BriefingSummary } from "./briefing-history";
import { WatchlistMoveList, dayLabel, type WatchlistMove } from "./watchlist-moves";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { ProgressButton } from "./motion/progress-button";
import styles from "./newsletter-landing.module.css";
import { StockPicker } from "./stock-picker";
import type { Stock } from "@/lib/stocks";
import { stocksInWords } from "@/lib/plan";

type ManageWatchlistProps = {
  token: string;
  exp: string;
  sig: string;
  email: string;
  initialPicks: Stock[];
  maxPicks: number;
  briefings: BriefingSummary[];
  justConfirmed?: boolean;
  /** How each saved stock did at the last close. */
  moves?: WatchlistMove[];
};

export function ManageWatchlist({ token, exp, sig, email, initialPicks, maxPicks, briefings, justConfirmed, moves = [] }: ManageWatchlistProps) {
  const [picks, setPicks] = useState<Stock[]>(initialPicks);
  // Baseline of what's actually stored, so "Saved" survives until the next edit.
  const [savedPicks, setSavedPicks] = useState<Stock[]>(initialPicks);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  // The stock list and the watchlist editor share one section; with no prices to show, it opens straight in edit mode.
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const showEditor = editing || moves.length === 0;

  const isDirty =
    picks.length !== savedPicks.length ||
    picks.some((pick, index) => pick.symbol !== savedPicks[index]?.symbol);

  async function save() {
    if (picks.length === 0) {
      setError("Keep at least one stock, or unsubscribe if you'd rather stop getting the brief.");
      return;
    }

    setStatus("saving");
    setError("");

    try {
      const response = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, exp, sig, tickers: picks.map((stock) => stock.symbol) }),
      });

      if (!response.ok) {
        setError("Something went wrong. Please try again in a moment.");
        setStatus("idle");
        return;
      }

      setSavedPicks(picks);
      setStatus("saved");
      setEditing(false);
      // Reload the dashboard's server data so the list shows the new stocks' moves.
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again in a moment.");
      setStatus("idle");
    }
  }

  return (
    <div className={styles.page}>
      <SiteHeader />

      <section className={styles.manageSection}>
        <div className={`${styles.manageInner} ${styles.dashboard}`}>
          <div className={styles.dashboardMain}>
          {justConfirmed && (
            <div className={styles.welcomeBanner} role="status">
              <span className={styles.welcomeCheck}><Check size={16} /></span>
              <div>
                <strong>You&apos;re confirmed. Welcome to Metric Finance.</strong>
                <p>Your brief is posted here every trading day at 5&nbsp;PM&nbsp;ET, and we email you a link when it&apos;s up.</p>
              </div>
            </div>
          )}
          <h1 className={styles.manageHeading}>Your dashboard</h1>
          <p className={styles.manageSub}>
            We email <strong>{email}</strong> when your brief is posted.
          </p>

          <BriefingHistory
            briefings={briefings}
            watchlistTickers={initialPicks.map((stock) => stock.symbol)}
            linkQuery={`token=${token}&exp=${exp}&sig=${sig}`}
            showPast={false}
          />

          {/* "Your stocks": each saved stock's move at the last close, edited in place. */}
          <section className={styles.watchMoves} aria-labelledby="your-stocks">
            <div className={styles.watchMovesHead}>
              <h2 id="your-stocks" className={styles.briefingHeading}>
                {showEditor ? "Your stocks" : "Your stocks at the last close"}
              </h2>
              <div className={styles.watchMovesMeta}>
                {!showEditor && <span>{dayLabel(moves[0].date)}</span>}
                {!showEditor && (
                  <button type="button" className={styles.pillButton} onClick={() => { setEditing(true); setStatus("idle"); }}>
                    <Pencil size={14} aria-hidden="true" /> Edit stocks
                  </button>
                )}
              </div>
            </div>

            {showEditor ? (
              <div className={styles.watchEditor}>
                <StockPicker
                  picks={picks}
                  onPicksChange={(next) => { setPicks(next); setError(""); setStatus("idle"); }}
                  label={`Your watchlist · up to ${stocksInWords(maxPicks)} stocks`}
                  maxPicks={maxPicks}
                  mobileLabel="Your watchlist"
                />

                <div className={styles.manageActions}>
                  <ProgressButton
                    type="button"
                    onClick={save}
                    disabled={status === "saving" || (!isDirty && status === "saved")}
                    className={styles.manageSave}
                    state={status === "saving" ? "busy" : status === "saved" && !isDirty ? "done" : "idle"}
                    busyLabel="Saving…"
                    doneLabel="Saved"
                  >
                    Save watchlist
                  </ProgressButton>
                  {moves.length > 0 && (
                    <button
                      type="button"
                      className={styles.pillButton}
                      onClick={() => { setPicks(savedPicks); setEditing(false); setError(""); setStatus("idle"); }}
                    >
                      Cancel
                    </button>
                  )}
                </div>

                {error ? (
                  <p className={styles.error}>{error}</p>
                ) : (
                  <p className={styles.note}>Changes take effect from your next brief.</p>
                )}
              </div>
            ) : (
              <>
                <WatchlistMoveList moves={moves} />
                {status === "saved" && (
                  <p className={styles.manageSaved} aria-live="polite">
                    <Check size={15} /> Saved. Your next brief will use this watchlist.
                  </p>
                )}
              </>
            )}
          </section>

          </div>

          {/* Side column: past briefs by week and account links. */}
          <aside className={styles.dashboardSide}>
          <PastBriefs briefings={briefings} linkQuery={`token=${token}&exp=${exp}&sig=${sig}`} />

          <div className={styles.accountButtons}>
            <a className={styles.pillButton} href="/api/session/clear">
              <LogOut size={14} aria-hidden="true" /> Sign out
            </a>
            <a className={`${styles.pillButton} ${styles.pillButtonQuiet}`} href={`/api/unsubscribe?token=${token}`}>
              <MailX size={14} aria-hidden="true" /> Unsubscribe
            </a>
          </div>
          </aside>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
