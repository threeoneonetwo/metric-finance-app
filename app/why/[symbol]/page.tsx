// Every "why did this stock move" explainer for one stock, like /why/nvda, newest first. Stocks with no explainers yet
// get a button to make one. About 150 big stocks also have a guide (what the company does and what moves its stock). A page
// with neither an explainer nor a guide has nothing to read yet, so it is kept out of search results.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listWhyPagesForSymbol } from "@/db/why";
import { InstantExplainer } from "@/components/instant-explainer";
import { PageShell, SignupCta } from "@/components/page-shell";
import { WhyCard } from "@/components/why-card";
import { WhyMoves } from "@/components/why-moves";
import { findStock } from "@/lib/stock-entry";
import { getStockGuide } from "@/lib/stock-guides";
import styles from "@/components/page.module.css";

type Props = { params: Promise<{ symbol: string }> };

// Saving an explainer for this stock refreshes the page right away, so the timer is only a backstop.
export const revalidate = 604800;
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = findStock((await params).symbol);
  if (!entry) return {};
  const pages = await listWhyPagesForSymbol(entry.stock.symbol);
  const title = `Why Is ${entry.name} (${entry.stock.symbol}) Stock Up or Down? | Metric Finance`;
  const guide = getStockGuide(entry.stock.symbol);
  const description =
    pages.length === 0 && guide
      ? `What moves ${entry.stock.symbol} stock, what ${entry.name} does and how it makes money, explained in plain words for beginners.`
      : `What happened to ${entry.stock.symbol} at each close and why, explained in plain words. A new explainer after every trading day.`;
  return {
    title,
    description,
    alternates: { canonical: `/why/${entry.slug}` },
    robots: pages.length > 0 || guide ? undefined : { index: false, follow: true },
  };
}

export default async function WhyStockPage({ params }: Props) {
  const entry = findStock((await params).symbol);
  if (!entry) notFound();
  const pages = await listWhyPagesForSymbol(entry.stock.symbol);
  const [latest, ...earlier] = pages;
  const guide = getStockGuide(entry.stock.symbol);

  return (
    <PageShell crumbs={[{ name: "Why stocks moved", href: "/why" }, { name: entry.stock.symbol, href: `/why/${entry.slug}` }]}>
      <span className={styles.eyebrow}>{entry.stock.exchange}: {entry.stock.symbol}</span>
      <h1 className={styles.h1}>Why is {entry.name} ({entry.stock.symbol}) stock up or down?</h1>
      <p className={styles.lead}>What happened to {entry.stock.symbol} at the close, and why, in words anyone can follow.</p>

      <div className={styles.reading}>
        <div>
          {latest ? (
            <>
              <h2 className={styles.groupTitle}>Latest: {latest.explainer.sessionLabel}</h2>
              <WhyCard explainer={latest.explainer} title="h3" shareLink />
            </>
          ) : (
            <InstantExplainer from="why" symbol={entry.stock.symbol} name={entry.name} />
          )}

          {guide && (
            <>
              <h2 className={styles.groupTitle}>Get to know {entry.name}</h2>
              <section className={styles.card}>
                <h3>What moves {entry.stock.symbol} stock</h3>
                <ul>{guide.movesStock.map((line) => <li key={line}>{line}</li>)}</ul>
              </section>
              <section className={styles.card}>
                <h3>What {entry.name} does</h3>
                <p>{guide.about}</p>
              </section>
              <section className={styles.card}>
                <h3>How {entry.name} makes money</h3>
                <ul>{guide.makesMoney.map((line) => <li key={line}>{line}</li>)}</ul>
              </section>
              <p className={styles.note}>Educational information, not financial advice.</p>
            </>
          )}
        </div>
        <aside>
          <SignupCta
            title={`Follow ${entry.stock.symbol} in your daily brief`}
            body={`Each trading day at 5 PM ET we post what happened to ${entry.name} and your other stocks, and why. Free.`}
          />
        </aside>
      </div>

      {earlier.length > 0 && (
        <section>
          <h2 className={styles.groupTitle}>Earlier {entry.stock.symbol} moves</h2>
          <WhyMoves items={earlier} by="date" />
        </section>
      )}

      <p className={styles.related}>
        <Link href="/why">Why stocks moved</Link>
      </p>
    </PageShell>
  );
}
