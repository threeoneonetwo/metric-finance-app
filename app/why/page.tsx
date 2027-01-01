// The hub for "why did this stock move" pages: the newest explainers, grouped by trading day.
import type { Metadata } from "next";
import Link from "next/link";
import { listRecentWhyPages } from "@/db/why";
import { PageShell, SignupCta } from "@/components/page-shell";
import { WhyMoves } from "@/components/why-moves";
import { GUIDE_STOCKS } from "@/lib/stock-guides";
import { STOCKS } from "@/lib/stocks";
import { longDate } from "@/lib/why";
import styles from "@/components/page.module.css";

export const revalidate = 3600;

const WELL_KNOWN = new Set(STOCKS.map((stock) => stock.symbol));

export const metadata: Metadata = {
  title: "Why Did These Stocks Move Today? Explained in Plain English | Metric Finance",
  description: "After every trading day we explain the biggest stock moves in plain words: what happened at the close, why it matters and what it doesn't prove.",
  alternates: { canonical: "/why" },
};

export default async function WhyHub() {
  const pages = await listRecentWhyPages(300);
  // Group by trading day, newest first, biggest moves first within a day.
  const days = new Map<string, typeof pages>();
  for (const page of pages) days.set(page.sessionDate, [...(days.get(page.sessionDate) ?? []), page]);
  const grouped = [...days.entries()].slice(0, 10).map(([date, items]) => [date, [...items].sort((a, b) => Math.abs(b.explainer.changePercent ?? 0) - Math.abs(a.explainer.changePercent ?? 0))] as const);

  return (
    <PageShell crumbs={[{ name: "Why stocks moved", href: "/why" }]}>
      <div className={styles.hero}>
        <span className={styles.eyebrow}>After every close</span>
        <h1 className={styles.h1}>Why did these stocks move?</h1>
        <p className={styles.lead}>The biggest moves of each trading day, explained in plain words: what happened, why it matters, and what it doesn&apos;t prove.</p>
      </div>

      {grouped.length === 0 && <p className={styles.lead}>The first explainers arrive after the next market close. Search any stock on the <Link href="/">homepage</Link> to make one now.</p>}

      {grouped.map(([date, items]) => {
        // Companies most readers know come first; the day's wildest moves are often tiny companies nobody has heard of.
        const known = items.filter((item) => WELL_KNOWN.has(item.symbol));
        const others = items.filter((item) => !WELL_KNOWN.has(item.symbol));
        return (
          <section key={date}>
            <h2 className={styles.groupTitle}>{longDate(date)}</h2>
            {known.length > 0 && <h3 className={styles.sectorTitle}>Companies you know</h3>}
            <WhyMoves items={known} />
            {others.length > 0 && <h3 className={styles.sectorTitle}>{known.length > 0 ? "The day's biggest moves" : "Biggest moves"}</h3>}
            <WhyMoves items={others} />
          </section>
        );
      })}

      <section>
        <h2 className={styles.groupTitle}>What moves each stock</h2>
        <div className={styles.faq}>
          <details>
            <summary>Browse {GUIDE_STOCKS.length} big companies</summary>
            <ul className={styles.chips}>
              {GUIDE_STOCKS.map((entry) => <li key={entry.slug}><Link href={`/why/${entry.slug}`} prefetch={false}>{entry.name} ({entry.stock.symbol})</Link></li>)}
            </ul>
          </details>
        </div>
      </section>

      <SignupCta title="Get your own stocks explained every day" body="Pick up to five stocks and every trading day at 5 PM ET we explain what moved and why. Free." />
    </PageShell>
  );
}
