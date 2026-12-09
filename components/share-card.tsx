"use client";

import { useState } from "react";
import { trackPostHogEvent } from "@/lib/posthog";
import styles from "./brief-view.module.css";

const SITE = "https://metricfinance.app";
const MESSAGE = "I get a free daily brief on why my stocks moved, in plain English. Worth a look:";

type Channel = "native" | "copy" | "whatsapp" | "sms" | "x";

type Props =
  | { page: "brief" }
  // A public /why explainer page: shared as itself, so the link preview shows that stock's share image.
  | { page: "why"; path: string; headline: string; symbol: string };

// On a brief it shares the public homepage, never the brief itself, because brief links are personal and signed.
export function ShareCard(props: Props) {
  const { page } = props;
  const [copied, setCopied] = useState(false);
  const base = props.page === "why" ? `${SITE}${props.path}` : `${SITE}/`;
  const message = props.page === "why" ? `${props.headline.replace(/[.!?]+$/, "")}. Here is why, in plain English:` : MESSAGE;
  const link = (channel: Channel) => `${base}?ref=share_${channel}`;
  const track = (channel: Channel) => trackPostHogEvent("share_clicked", { channel, page, ...(props.page === "why" ? { symbol: props.symbol } : {}) });

  async function share() {
    track("native");
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: props.page === "why" ? props.headline : "Metric Finance", text: message, url: link("native") });
        return;
      } catch {
        return;
      }
    }
    await copy();
  }

  async function copy() {
    track("copy");
    try {
      await navigator.clipboard.writeText(link("copy"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the other buttons still work.
    }
  }

  const text = (channel: Channel) => encodeURIComponent(`${message} ${link(channel)}`);

  return (
    <section className={styles.share} aria-label={props.page === "why" ? "Share this explainer" : "Share Metric Finance"}>
      {props.page === "why" ? (
        <>
          <h2>Know someone who owns {props.symbol}?</h2>
          <p>Send them this explainer. It takes a minute to read and needs no finance background.</p>
        </>
      ) : (
        <>
          <h2>Know someone who&apos;d like this?</h2>
          <p>Metric Finance is free. Send a friend the link so they can pick their own stocks.</p>
        </>
      )}
      <div className={styles.shareButtons}>
        <button type="button" className={styles.primary} onClick={share}>Share</button>
        <button type="button" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
        <a href={`https://wa.me/?text=${text("whatsapp")}`} target="_blank" rel="noopener noreferrer" onClick={() => track("whatsapp")}>WhatsApp</a>
        <a href={`sms:?&body=${text("sms")}`} onClick={() => track("sms")}>Message</a>
        <a href={`https://twitter.com/intent/tweet?text=${text("x")}`} target="_blank" rel="noopener noreferrer" onClick={() => track("x")}>X</a>
      </div>
    </section>
  );
}
