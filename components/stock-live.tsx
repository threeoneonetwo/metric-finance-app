"use client";
// The live parts of a Learn stock page (price chart, newest explainer link, headlines), loaded in the browser from
// /api/stock-live so the page itself can stay cached for a week. Both pieces share one request per stock.
import Link from "next/link";
import { useEffect, useState } from "react";
import { PriceChart } from "./price-chart";
import type { StockLive } from "@/app/api/stock-live/[symbol]/route";

const requests = new Map<string, Promise<StockLive | null>>();

const load = (slug: string) => {
  let request = requests.get(slug);
  if (!request) {
    request = fetch(`/api/stock-live/${encodeURIComponent(slug)}`)
      .then((response) => (response.ok ? (response.json() as Promise<StockLive>) : null))
      .catch(() => null);
    requests.set(slug, request);
  }
  return request;
};

function useStockLive(slug: string) {
  const [data, setData] = useState<StockLive | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    load(slug).then((result) => live && setData(result));
    return () => {
      live = false;
    };
  }, [slug]);
  return data;
}

/** The one month chart and a link to the newest "why it moved" page. Keeps its space while loading so nothing jumps. */
export function StockLiveChart({ slug, symbol, relatedClass }: { slug: string; symbol: string; relatedClass: string }) {
  const data = useStockLive(slug);
  if (data === undefined) return <div style={{ minHeight: 300, margin: "18px 0 22px" }} aria-hidden="true" />;
  if (!data) return null;
  return (
    <>
      <PriceChart symbol={symbol} history={data.history} marks={new Map(data.marks)} />
      {data.latestWhy && (
        <p className={relatedClass} style={{ margin: "-8px 0 22px" }}>
          <Link href={data.latestWhy.href}>Why {symbol} moved on {data.latestWhy.label}</Link> · <Link href={`/why/${slug}`}>Every {symbol} explainer</Link>
        </p>
      )}
    </>
  );
}

/** Recent headlines, shown only when there are some. */
export function StockLiveNews({ slug, cardClass }: { slug: string; cardClass: string }) {
  const data = useStockLive(slug);
  if (!data || data.headlines.length === 0) return null;
  return (
    <section className={cardClass}>
      <h2>In the news lately</h2>
      <ul>{data.headlines.map((headline) => <li key={headline.title}>{headline.title}{headline.source ? ` (${headline.source})` : ""}</li>)}</ul>
    </section>
  );
}
