"use client";

// The homepage. From top to bottom: a hero with the daily brief signup beside a preview of the brief, then the day's biggest moves, the stock search, what is in the brief, our promises, FAQ and a final call to action.
import { FormEvent, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import styles from "./newsletter-landing.module.css";
import { StockPicker } from "./stock-picker";
import { BriefPreview } from "./brief-preview";
import { InstantExplainer } from "./instant-explainer";
import { MoversStrip, type Mover } from "./movers-strip";
import { ProgressButton } from "./motion/progress-button";
import { MagneticLink } from "./motion/magnetic-link";
import { useMagnetic } from "./motion/magnetic";
import motion from "./motion/motion.module.css";
import instantStyles from "./instant-explainer.module.css";
import { limitsFor, stocksInWords } from "@/lib/plan";
import { FAQS } from "@/lib/faqs";
import { emailProblemMessage, emailShapeProblem } from "@/lib/email-rules";
import { EmailHint, signupErrorFrom } from "./email-hint";
import { getPostHogVisitorId, trackPostHogEvent } from "@/lib/posthog";
import { type Stock } from "@/lib/stocks";

const FEATURES = [
  ["01", "What moved and why", "How each of your stocks did today, and the clearest reason behind the move. If nobody knows why, we say so."],
  ["02", "The business behind it", "Sales, profit, cash and debt from the latest report, turned into sentences you can actually read."],
  ["03", "How it stacks up", "Each company next to its biggest rivals, so you can tell a company problem from an industry one."],
  ["04", "Only the news that matters", "The few headlines that actually affect your stocks. Everything else stays out."],
  ["05", "Ask anything", "Still curious? Ask a follow up question right inside the brief and get a clear answer built on the same data."],
] as const;

// Four promises shown where the testimonials used to be. Every one of them is true of how the brief is made.
const PROMISES = [
  ["We never tell you what to buy", "We explain what happened and why. We never say buy, sell or hold, and requests for tips get a polite no."],
  ["Every number has a source", "Prices come from Nasdaq, company numbers from SEC filings, news from the day's headlines. When the reason for a move isn't clear, the brief says so."],
  ["Free, with no ads", "No paywall, no sponsored picks, no credit card. Leave with one click whenever you want."],
  ["Real people behind it", "Built by Yashna and Vansh. Reply to any email and it reaches us, not a support bot."],
] as const;



// Small chart style thumbnails that hint at what each part of the brief shows.
function FeatureGlyph({ kind }: { kind: number }) {
  return (
    <svg className={styles.inboxGlyph} viewBox="0 0 84 60" aria-hidden="true">
      {kind === 0 && <polyline points="8,42 22,34 34,38 48,24 60,28 76,14" fill="none" stroke="var(--mf-up)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
      {kind === 1 && (
        <g fill="var(--mf-accent)">
          <rect x="14" y="26" width="10" height="22" rx="2" />
          <rect x="30" y="12" width="10" height="36" rx="2" />
          <rect x="46" y="32" width="10" height="16" rx="2" opacity=".55" />
          <rect x="62" y="20" width="10" height="28" rx="2" />
        </g>
      )}
      {kind === 2 && (
        <g>
          <rect x="14" y="14" width="56" height="7" rx="3.5" fill="var(--mf-accent-light)" />
          <rect x="14" y="27" width="40" height="7" rx="3.5" fill="var(--mf-accent)" />
          <rect x="14" y="40" width="26" height="7" rx="3.5" fill="var(--mf-accent)" opacity=".55" />
        </g>
      )}
      {kind === 3 && (
        <g fill="var(--mf-accent)">
          <rect x="14" y="14" width="44" height="6" rx="3" fill="var(--mf-accent-light)" />
          <rect x="14" y="27" width="56" height="5" rx="2.5" opacity=".6" />
          <rect x="14" y="37" width="50" height="5" rx="2.5" opacity=".4" />
          <rect x="14" y="47" width="34" height="5" rx="2.5" opacity=".3" />
        </g>
      )}
      {kind === 4 && (
        <g>
          <rect x="10" y="10" width="44" height="18" rx="7" fill="var(--mf-accent)" />
          <rect x="30" y="33" width="44" height="18" rx="7" fill="var(--mf-line-strong)" stroke="var(--mf-accent-light)" strokeWidth="1.6" />
          <circle cx="42" cy="42" r="2" fill="var(--mf-accent-light)" />
          <circle cx="52" cy="42" r="2" fill="var(--mf-accent-light)" />
          <circle cx="62" cy="42" r="2" fill="var(--mf-accent-light)" />
        </g>
      )}
    </svg>
  );
}

function SectionWave() {
  return <hr className={styles.sectionWave} aria-hidden="true" />;
}

// Also which FAQ answer is open.
export function NewsletterLanding({ movers = [] }: { movers?: Mover[] }) {
  const [picks, setPicks] = useState<Stock[]>([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [nudgeHint, setNudgeHint] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  // Which FAQ icon was just tapped and whether it opened, so only that one plays its squash.
  const [faqToggle, setFaqToggle] = useState<{ index: number; open: boolean } | null>(null);
  const submitRef = useRef<HTMLButtonElement | null>(null);
  useMagnetic(submitRef);

  const emailValid = /^\S+@\S+\.\S+$/.test(email.trim());
  const limits = limitsFor(email);
  const router = useRouter();

  // "Add to my daily brief" under an explainer: puts that stock in the picker (if there is room) and scrolls to the signup.
  function follow(stock: { symbol: string; name: string; exchange: string }) {
    if (!picks.some((pick) => pick.symbol === stock.symbol)) {
      if (picks.length >= limits.stocks) {
        setError(`You can follow up to ${stocksInWords(limits.stocks)} stocks. Remove one to add ${stock.symbol}.`);
      } else {
        if (picks.length === 0) trackPostHogEvent("signup_started", { tickers_count: 1, from: "explainer" });
        setPicks([...picks, { symbol: stock.symbol, name: stock.name, exchange: stock.exchange }]);
        setError("");
      }
    }
    setSubmitted(false);
    document.getElementById("signup")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The button is always live, so a tap with something missing says what it is and puts the cursor there.
    const form = event.currentTarget;
    if (picks.length === 0) {
      setError("Pick at least one stock first.");
      form.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus();
      return;
    }
    if (!email.trim()) {
      setError("Add your email so we know where to send it.");
      form.querySelector<HTMLInputElement>('input[type="email"]')?.focus();
      return;
    }
    // Shape and typo checks happen here for instant feedback; the server also checks for a real mail server.
    const problem = emailValid ? emailShapeProblem(email) : "invalid";
    if (problem === "typo") {
      setError("");
      setNudgeHint(true);
      return;
    }
    if (problem) {
      setError(emailProblemMessage(problem, email));
      return;
    }
    if (picks.length > limits.stocks) {
      setError(`You can follow up to ${stocksInWords(limits.stocks)} stocks. Remove ${picks.length - limits.stocks} to continue.`);
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), tickers: picks.map((stock) => stock.symbol), visitorId: getPostHogVisitorId() }),
      });

      if (response.status === 409) {
        setError("You're already signed up with this email. We just sent your dashboard link to that inbox.");
        return;
      }

      if (!response.ok) {
        setError(await signupErrorFrom(response));
        return;
      }

      try {
        sessionStorage.setItem(
          "mf_pending_signup",
          JSON.stringify({ email: email.trim(), tickers: picks.map((stock) => stock.symbol) }),
        );
      } catch {
        // Storage unavailable; the confirm page falls back to generic copy.
      }
      setSent(true);
      router.push("/confirm-email");
    } catch {
      setError("Something went wrong. Please try again in a moment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <SiteHeader signIn />

      <section id="top" className={styles.hero}>

        <div className={styles.heroInner}>
          <div className={styles.heroMain}>
          <h1 className={styles.fadeUp} style={{ animationDelay: "0ms" }}>Your stocks,<br />in plain English</h1>
          <p className={styles.heroCopy}>Pick up to {stocksInWords(limits.stocks)} stocks you own or watch and every trading day at 5 PM ET we explain what moved and why without the jargon</p>

          {/* Daily brief signup: pick up to five stocks and get a brief on them every trading day. */}
          <div id="signup" className={instantStyles.signupBox}>
            <div className={styles.signup}>
              {submitted ? (
                <div className={styles.success} aria-live="polite">
                  <div className={styles.successTitle}><Check size={20} /> You&apos;re in.</div>
                  <p>We&apos;ll email {email.trim()} as soon as your first brief is up.</p>
                  <div className={styles.successPicks}>
                    {picks.map((stock) => <span key={stock.symbol}>{stock.symbol}</span>)}
                  </div>
                  <button type="button" onClick={() => setSubmitted(false)}>Edit my watchlist</button>
                </div>
              ) : (
                <form onSubmit={submit} noValidate>
                  <StockPicker
                    picks={picks}
                    onPicksChange={(next) => {
                      if (picks.length === 0 && next.length > 0) trackPostHogEvent("signup_started", { tickers_count: next.length });
                      setPicks(next); setError(""); setSubmitted(false);
                    }}
                    label={`Step 1 · Pick up to ${stocksInWords(limits.stocks)} stocks you own or watch`}
                    mobileLabel={`Step 1 · Pick up to ${stocksInWords(limits.stocks)} stocks`}
                    maxPicks={Math.max(limits.stocks, picks.length)}
                    invalid={Boolean(error) && picks.length === 0}
                  />

                  <div className={styles.emailStep}>Step 2 · Where should we send it?</div>
                  <div className={styles.emailRow}>
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => { setEmail(event.target.value); setError(""); setNudgeHint(false); }}
                      placeholder="you@email.com"
                      aria-label="Email address"
                      className={error && picks.length > 0 ? styles.inputError : ""}
                    />
                    <ProgressButton
                      ref={submitRef}
                      type="submit"
                      disabled={submitting || sent}
                      state={sent ? "done" : submitting ? "busy" : "idle"}
                      busyLabel="Signing you up…"
                      doneLabel="Check your inbox"
                    >
                      Get my brief
                    </ProgressButton>
                  </div>
                  <EmailHint email={email} urgent={nudgeHint} className={styles.note} onUse={(fixed) => { setEmail(fixed); setError(""); setNudgeHint(false); }} />
                  <p className={error ? styles.error : styles.note} role={error ? "alert" : undefined}>{error || "Free. One short email each trading day after the close. Unsubscribe in one click."}</p>
                  <Link href="/brief" className={styles.sampleLink}>Read a sample brief <ArrowRight size={14} /></Link>
                </form>
              )}
            </div>
          </div>
          </div>

          <BriefPreview />
        </div>

        {/* Popular stocks with their move at the last close, so it's obvious the site is fresh every trading day. */}
        <MoversStrip movers={movers} />
      </section>

      {/* The search: any stock, explained from its last close. "Add to my daily brief" drops it into the signup picker above. */}
      <section id="try" className={instantStyles.trySection}>
        <div className={instantStyles.tryHead}>
          <h2>Stay on top of your portfolio</h2>
          <p>Search any US stock and see what it did at the last close, and why, in about ten seconds. No signup needed.</p>
        </div>
        <div className={instantStyles.heroSearch}>
          <InstantExplainer from="home" onFollow={follow} />
        </div>
      </section>

      <SectionWave />
      <section className={styles.featuresSection}>
        <div className={styles.sectionInner}>
          <div className={styles.inboxHeading}>
            <span className={styles.inboxEyebrow}><i /> Every trading day at 5 PM ET</span>
            <h2>What&apos;s in<br className={styles.inboxBreak} /> your daily brief</h2>
            <p>One short read, posted right after the market closes. It walks through your stocks and explains what changed, in words anyone can follow.</p>
          </div>
          <div className={styles.inboxList}>
            {FEATURES.map(([number, title, copy], index) => (
              <article className={styles.inboxRow} key={number}>
                <span className={styles.inboxNumber}>{number}</span>
                <div className={styles.inboxText}>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </div>
                <FeatureGlyph kind={index} />
              </article>
            ))}
          </div>
        </div>
      </section>

      <SectionWave />
      {/* Four plain promises about how the brief is made. */}
      <section className={styles.testimonialsSection}>
        <div className={styles.sectionInner}>
          <div className={styles.quoteHead}>
            <span className={styles.inboxEyebrow}><i /> Our promises</span>
            <h2>Why you can trust it</h2>
          </div>
          <div className={styles.promises}>
            {PROMISES.map(([title, copy]) => (
              <article key={title}>
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <SectionWave />
      <section id="faq" className={styles.faqSection}>
        <div className={styles.faqInner}>
          <div>
            <span className={styles.kicker}>FAQ</span>
            <h2>Questions, answered plainly</h2>
          </div>
          <div className={styles.faqs}>
            {FAQS.map((item, index) => {
              const open = openFaq === index;
              return (
                <div key={item.question} className={styles.faqRow}>
                  <button type="button" onClick={() => { setOpenFaq(open ? -1 : index); setFaqToggle({ index, open: !open }); }} aria-expanded={open}>
                    {item.question}
                    <span className={`${open ? styles.faqIconOpen : ""} ${faqToggle?.index === index ? (faqToggle.open ? motion.squashA : motion.squashB) : ""}`}>+</span>
                  </button>
                  <div className={`${styles.faqAnswerWrap} ${open ? styles.faqAnswerOpen : ""}`}>
                    <div><p>{item.answer}</p></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <SectionWave />
      <section className={styles.finalCta}>
        <div className={styles.ctaPanel}>
          <div className={styles.ctaGlow} aria-hidden="true" />
          <span className={styles.inboxEyebrow}><i /> Ready when you are</span>
          <h2>Finally understand why your stocks move</h2>
          <p>Pick the stocks you care about. Every trading day at 5 PM ET, you get what happened and why, in two minutes of plain English.</p>
          <div className={styles.ctaActions}>
            <MagneticLink href="#signup" className={`${styles.ctaPrimary} ${motion.press}`}>Build my watchlist <ArrowRight size={16} /></MagneticLink>
            <Link href="/brief" className={styles.ctaSecondary}>Read a sample brief</Link>
          </div>
          <ul className={styles.ctaPerks}>
            <li><Check size={14} /> Free</li>
            <li><Check size={14} /> No credit card</li>
            <li><Check size={14} /> Unsubscribe anytime</li>
          </ul>
        </div>
      </section>

      <SectionWave />
      <SiteFooter />
    </div>
  );
}
