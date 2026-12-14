# Metric Finance

Free daily brief, published every trading day at 5 PM ET (after the market closes), that explains a subscriber's chosen US stocks (up to 5) in plain English. The tagline is "Your stocks, in plain English" (it replaced "Stocks explained like you're 5" in December 2026; don't bring the old line back). It is a brief, never call it a newsletter. The brief is posted on the website (`/brief/[id]`, signed link, also listed on the `/manage` dashboard). The daily email is a short preview that links to it: the headline, each stock's move with its one line signal, the one sentence summary and a button to the full brief (`lib/newsletter/render-notification.ts`, light design with dark mode styles, tested for Gmail, Outlook and Apple Mail). The why, the company numbers, the rivals and the question box stay on the site. Live at https://metricfinance.app. Owner: Vansh (vanshpandita11@gmail.com).

## Stack
Next.js 16 (App Router, React 19, TypeScript), Tailwind + CSS Modules, Drizzle ORM on Neon Postgres, Amazon SES for email, Anthropic API for the daily explanations, PostHog + Google Analytics for tracking. Hosted on Vercel.

## Commands
- `npm run dev` runs the dev server on port 3000
- `npx tsc --noEmit` and `npm run lint` must both pass before any commit
- `npm run build` for a production build check

## How changes reach the live site
- Vercel is connected to GitHub (`threeoneonetwo/metric-finance-app`). Every push to `main` deploys to production in about a minute. Every pull request gets its own preview URL.
- When working remotely (phone or cloud session): create a branch, push it, open a PR, and share the Vercel preview link. Do NOT push straight to `main` unless the user explicitly says to deploy.
- On the Mac, still show visual changes running locally before pushing.

## Rules from the owner
- Never add Claude as a co-author in commit messages (no `Co-Authored-By` trailer), and don't add "Generated with Claude Code" to PR descriptions.
- Never use dashes (em dashes, en dashes or hyphens as punctuation) in any content: marketing copy, SEO titles, /why pages, emails. Hyphens in compound words are avoided too (write "self driving", not "self-driving").
- Don't commit `.env*` files. Secrets live in Vercel env vars.

## Things that are easy to get wrong
- Database changes: `drizzle-kit generate` is broken (stale snapshots). Write SQL migrations by hand in `db/migrations/` and run them against Neon manually (they are NOT applied automatically on deploy).
- "Manage watchlist" links are HMAC-signed and expire after 30 days (`lib/manage-link.ts`, needs `MANAGE_LINK_SECRET`). Never put the raw `unsubscribeToken` in a URL without a signature, and never return it from `/api/subscribe`.
- One signup per email. `/api/subscribe` answers 409 `already_subscribed` for a confirmed address (the owner chose this over hiding it, so it does reveal that an address is subscribed; keep the per email and per IP rate limits) and also emails that person their dashboard link. Unconfirmed addresses just get a fresh confirmation email.
- Every new signup also emails the owner (`sendSignupAlert` in `lib/newsletter/owner-alert.ts`, to `SUPPORT_EMAIL`, sent in `after()` from `/api/subscribe`): the address, stocks, time and where they came from. Only for a freshly created row (not resubmits) and never for `isInternalEmail` addresses. The owner asked for this in December 2026, separate from the brief failure alerts they turned off.
- Signup sends ONE email (`sendVerificationEmail` in `lib/newsletter/ses.ts`): add us to your contacts, then confirm. Confirming lands on `/manage?welcome=1`. There is no separate welcome email.
- Email confirmation uses a POST from a button page (`/api/verify`) so email security scanners can't trigger it. Keep it that way.
- The daily send runs from a Vercel cron (`vercel.json`, two weekday entries at 21:00 and 22:00 UTC; the route only runs when it is 5 PM in New York, so daylight saving is handled) and calls `/api/cron/send-daily`, which requires `CRON_SECRET`. Both the send and the /why job skip US market holidays (`lib/market-calendar.ts`, worked out from the exchange rules, so it never needs a yearly update; unplanned closures are not covered).
- Returning members: opening a valid emailed link sets a signed `mf_session` cookie (90 days, `lib/session.ts`). `proxy.ts` redirects `/` to `/manage` when that cookie is valid; `/manage` and `/brief/[id]` accept either the signed link or the cookie. Sign out is `/api/session/clear`. First access always needs the emailed link, so the add-to-contacts onboarding email still matters.
- Analytics: server events go to PostHog through `lib/analytics-server.ts` (signup_submitted, email_confirmed, brief_opened, dashboard_viewed, brief_sent, daily_send_run and others), identified by a random subscriber id, never an email. Own accounts and test addresses carry `internal: true`. The dashboard is "Metric Finance: Product Metrics" in PostHog project 487674 (shared with Roast My Startup, so filter web events by `$host`).
- Email health: every email is sent through the SES configuration set `metric-finance-email-events`, which publishes deliveries, hard bounces, complaints and rejects to the SNS topic of the same name. SNS posts them to `/api/ses-events` (signature checked, topic ARN pinned to AWS account 809668424139), which forwards them to PostHog and deactivates hard bounced or complaining addresses. If the configuration set is ever deleted, `sendEmail` falls back to a normal send.
- Preview deployments share the production database. Don't test signup flows with real addresses on previews.
- All email is sent as "Vansh Pandita <vp@metricfinance.app>" (`lib/sender.ts`, one constant, no env var). Use `SENDER_EMAIL` in copy instead of typing the address. The old `SES_FROM_EMAIL` env var is no longer read. Mail sent to vp@ is forwarded to vanshpandita11@gmail.com by Cloudflare Email Routing; replies use Reply-To.

## Company numbers and rivals in the brief
- Every brief has "The business behind your stocks" (latest quarter: sales, growth against a year ago, profit margin, cash, debt) and "How they stack up against rivals" (today's move, sales growth and margin next to up to 3 rivals). The tables are drawn from data; the AI only writes one plain words line for each (`numbers` in `lib/newsletter/brief-schema.ts`, optional so it never sinks a brief).
- Company numbers come free from SEC filings (`lib/newsletter/fundamentals.ts`, EDGAR search for the CIK, then `companyfacts`), cached 3 days per company. Funds and foreign companies (20-F filers such as TSM) have none and the section skips them.
- Rivals (`lib/newsletter/peers.ts`): hand picked in `RIVALS` for popular stocks, otherwise the biggest companies in the same industry from `data/stock-profiles.json`. Their prices come from Nasdaq's free quotes. None of this uses FMP calls.

## Follow up questions on briefs
- Every `/brief/[id]` page has an "Ask about your brief" panel (`components/brief-ask.tsx`) that posts to `/api/brief/ask`. Auth is the same as the brief page (signed link or `mf_session` cookie) and the brief must belong to the reader.
- Policy runs in layers, cheapest first: `lib/ask/guard.ts` instantly declines advice questions (buy, sell, hold, price targets, predictions) and any explicit ticker outside the brief's watchlist, without a model call. Then `lib/ask/answer.ts` makes one forced tool call that must classify the question (`answer`, `advice`, `outside_watchlist`, `unrelated`) before answering, grounded only in the brief text and the facts it was written from. The route applies the final policy and runs an output check for recommendation language. Answers are scrubbed of dashes.
- Each brief stores the facts it was written from in `briefings.facts` (migration `0008_briefing_facts.sql`, already applied). Older briefs have `null` and are answered from the brief text only.
- Limits: 5 model answered questions per reader per New York day (`DAILY_QUESTIONS` in `lib/ask/guard.ts`) plus 60 per IP per hour (`hitRateLimit` in `db/rate-limit.ts`). Policy replies and failed answers do not count. Any attempt after the limit opens a "Get Pro" popup; Pro is not built yet, so clicking it shows "launching soon" and records `pro_interest_clicked` server side through `/api/pro-interest` (popup views are `pro_paywall_shown`, client side).
- Privacy: the text of questions and answers is never stored or sent to analytics. PostHog gets `brief_question_asked` with status, length and latency only. Keep it that way; the privacy page promises it.
- `ASK_MODEL` overrides the model (defaults to `CLAUDE_MODEL`). The guard has a test table worth rerunning after edits (see git history of `lib/ask/guard.ts`).

## Stock data
- Signup accepts any stock in `data/us-stocks.json` (all ~7,000 Nasdaq and NYSE stocks, built from the free SEC list by `scripts/build-us-stocks.mjs`). The picker searches it through `/api/stocks/search`.
- `data/stock-profiles.json` holds sector, industry and market cap for each stock. The brief's rivals and the instant explainers read it. Refresh every stock for free with `node scripts/build-stock-profiles-free.mjs` (Nasdaq's public screener), then fill gaps from the provider with `SYMBOLS=... node --env-file=.env.local scripts/build-stock-profiles.mjs`.
- `findStock` in `lib/stock-entry.ts` looks a stock up by its address slug (BRK.B is `brk-b`) for the /why pages.
- The brief's quotes (each stock and SPY) come from Nasdaq's free quote service (`nasdaqSnapshot` in `lib/newsletter/market-data.ts`), with FMP only as a fallback; sector and industry come from `data/stock-profiles.json`; the next earnings date is the only FMP call left, cached 3 days per stock. So the FMP free tier (about 250 calls a day) no longer limits how many readers or stocks the brief can cover. After the close Nasdaq puts the after hours trade in `primaryData` and the 4 PM close in `secondaryData` ("Closed at"), and the code prefers the closing quote. Nasdaq takes share classes with a dot (`BRK.B`), not a slash. The FMP key is no longer required for the brief to send.

## Removed in December 2026
- The Learn section (`/learn`: about 7,000 templated stock pages, glossary, guides, comparisons and the daily AI written market recap and guide) and the members only roadmap voting board (`/roadmap`) were removed to cut upkeep, AI cost and crawler load. Old URLs 301 redirect in `next.config.ts`: `/learn/stocks/[symbol]` to `/why/[symbol]`, `/learn` and the recaps to `/why`, everything else under `/learn` to the homepage, and `/roadmap` to `/manage`.
- Their Neon tables (`learn_articles`, `learn_stock_pages`, `roadmap_ideas`, `roadmap_votes`) still exist but nothing reads them. Drop them by hand when sure.
- Feedback now comes from replies to the brief emails instead of the board.

## Instant explainers and /why pages
- The homepage hero is a stock search (`components/instant-explainer.tsx`, API `/api/instant`, logic `lib/instant/explain.ts`). It explains one stock's last finished trading session from Nasdaq's free daily closes (FMP only as a fallback), so it does not use the FMP allowance. One AI write per stock per session, cached; `INSTANT_DAILY_CAP` (default 150) caps fresh writes per day, plus 20 per visitor per hour. Nothing runs until someone clicks.
- Every explainer is saved as a page at `/why/[symbol]/[date]` (table `why_pages`, migration `0010_why_pages.sql`, already applied; helpers in `db/why.ts`, all cached under the `why-pages` tag). `/why/[symbol]` lists one stock, `/why` is the hub. Pages have share images and are in the sitemap.
- Every weekday at 5 PM ET, its own cron (`/api/cron/why-refresh`, two UTC entries in `vercel.json` like the send; only the 5 PM New York run works) calls `refreshWhy()` (`lib/instant/refresh-why.ts`), which writes explainers for the day's biggest movers plus popular stocks and pings IndexNow (`lib/indexnow.ts`). It is independent of the brief and sends no email, so it keeps running while the brief is paused. Each run records `why_refresh_run` in PostHog (written, failed, note). Manual run at any time: `GET /api/cron/why-refresh?force=1` with `Authorization: Bearer $CRON_SECRET`. Nothing is posted to social media automatically.
- `/why/[symbol]` works for every stock in `data/us-stocks.json`; when a stock has no explainer yet it shows the instant explainer with an email box. The footer links to `/why` ("Why stocks moved"); the header does not (removed December 2026).
- Signups record where they came from (`source` on `signup_submitted`: `home_form`, `instant_home`, `instant_why`; older rows may say `instant_learn`).

## Charts, movers and look
- Price charts (`components/price-chart.tsx`, server drawn SVG) sit on every /why explainer page; dots link to that stock's /why pages. Prices come from Nasdaq's free daily history in `lib/prices.ts` (cached 3 hours, no FMP calls).
- The homepage shows "Biggest moves at the last close" for the 16 most popular stocks (`components/movers-strip.tsx`, loaded in `app/page.tsx`, which revalidates every 30 minutes). The dashboard lists the reader's own stocks the same way and groups past briefs by week. Each stock also shows its move since the reader started following it (`getMoveSince` in `lib/prices.ts`), from follow dates in `watchlist_follows` (migration `0011_watchlist_follows.sql`, written by `syncFollows` in `db/follows.ts` on email confirmation and every watchlist save). Reads and writes are best effort: without a row (or before the migration is run) it counts from the date the reader confirmed their email.
- Scroll motion (the owner asked for it on everything, in both directions, December 2026): `components/scroll-reveal.tsx` (mounted once in `app/layout.tsx`, reruns on every navigation and scans content added later) finds every block on the page by itself: each piece of text, image, icon, chart and form control, grown to the card or row around it (anything with a background, border or shadow, or a list item, link block, figure, table or details) as long as it is under 75% of the screen tall, so cards move as one. A block fully off screen waits invisible and remembers which side it left by; when it comes back it rises from below (scrolling down) or drops from above (scrolling up), staggered, every time (`mfRiseIn` and `mfDropIn` in `app/globals.css`). Content on screen at load is untouched until it has left once, pinned (fixed or sticky) things, looping animations, dialogs, menus and live regions are skipped, nothing hides without JavaScript, and reduced motion turns it all off. `data-reveal-off` keeps a block still (the homepage feature, promise, FAQ and closing sections use it because they run their own reveal, which also replays both ways).
- Headlines (h1, h2) use Bricolage Grotesque, loaded in `app/layout.tsx`; body text stays Arial. Keep small text at 12px or more and muted text no darker than about #8b98b8 on the dark background. On phones, headings take at most two balanced lines at a readable size (the owner asked for this in December 2026, replacing the old "every heading on one line" rule that shrank some to 17px): the homepage hero is two lines, "Your stocks," / "in plain English", sized to fill the width; long /why questions may take three.

## Vercel free plan (Hobby)
- The project is on Vercel's free Hobby plan since December 2026, which pauses the site if a monthly limit is passed. The tightest is ISR writes (200K a month). In November, about 376K writes came almost entirely from crawlers rebuilding the old Learn stock pages, which is part of why Learn was removed.
- Rules that keep it low: a page rebuilds as often as the shortest cache it reads (a `fetch` or `unstable_cache` with a 3 hour `revalidate` makes the page rebuild every 3 hours), and a page picks up the tags of everything it reads, so one `revalidateTag` on a shared tag marks every reader stale.
- Don't add pages that crawlers can rebuild thousands of times (one per stock) on short caches. /why pages only change when a new explainer is written.
- Usage lives at Vercel, Team Settings, Usage, and per route under Observability, ISR.

## How it's built page
- `/how-its-built` (`app/how-its-built/page.tsx`, linked from the footer and in the sitemap) explains the pipeline, decisions and stack for visitors and recruiters. Its live numbers come from `getWhyStats()` in `db/why.ts` (explainer pages, stocks, trading days; cached under the `why-pages` tag, page revalidates hourly). The totals stay hidden until there are 100 explainer pages (`MIN_PAGES_TO_SHOW`). It deliberately shows no reader counts. Keep its claims true when the system changes.

## SEO
Homepage title and description lead with "Your stocks, in plain English" (see `app/page.tsx`); the share image is `public/og-image-v3.jpg`. Canonical host is `metricfinance.app` (www redirects to it). Sitemap: `app/sitemap.ts`. AI-crawler summary: `public/llms.txt`. Search Console and Bing Webmaster Tools are used for indexing.

## Known open items
- The daily brief is paused (December 2026) until a new reader signs up: the owner wants no brief emails sent until then. `briefsPaused()` in `lib/newsletter/paused.ts` stays true until a real person (not `isInternalEmail`) confirms after `PAUSED_SINCE` (Dec 9 2026); while true, the 5 PM send cron and the first brief on email confirmation do nothing. That confirmation lifts it automatically (their first brief sends, then the 5 PM brief for everyone). `HOLD_PAUSE = true` keeps it paused regardless. Signup confirmations and sign in links still send because a person requests them. `/api/test-send` still works for manual tests; don't use it while paused unless asked.
- Anthropic API credit needs topping up and auto-reload turned on; a failed daily brief emails the owner.

## Reader limits
- Every reader gets 5 stocks and 5 follow up questions a day (`READER_LIMITS` in `lib/plan.ts`). The Indiana University plan (15 and 15 for `iu.edu` addresses) was removed in December 2026; don't bring it back unless asked. Use `limitsFor(email)` everywhere rather than hardcoding 5, so a paid plan can slot in there later.
- Enforced server side in `/api/subscribe`, `/api/watchlist` and `/api/brief/ask`.
