# Metric Finance

Free daily brief, published every trading day at 5 PM ET (after the market closes), that explains a subscriber's chosen US stocks (up to 5) "like you're 5". It is a brief, never call it a newsletter. The brief is posted on the website (`/brief/[id]`, signed link, also listed on the `/manage` dashboard). The daily email is a short preview that links to it: the headline, each stock's move with its one line signal, the one sentence summary and a button to the full brief (`lib/newsletter/render-notification.ts`, light design with dark mode styles, tested for Gmail, Outlook and Apple Mail). The why, the company numbers, the rivals and the question box stay on the site. Live at https://metricfinance.app. Owner: Vansh (vanshpandita11@gmail.com).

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
- Never use dashes (em dashes, en dashes or hyphens as punctuation) in any content: marketing copy, SEO titles, Learn pages, guides, glossary. Hyphens in compound words are avoided too (write "self driving", not "self-driving").
- Don't commit `.env*` files. Secrets live in Vercel env vars.

## Things that are easy to get wrong
- Database changes: `drizzle-kit generate` is broken (stale snapshots). Write SQL migrations by hand in `db/migrations/` and run them against Neon manually (they are NOT applied automatically on deploy).
- "Manage watchlist" links are HMAC-signed and expire after 30 days (`lib/manage-link.ts`, needs `MANAGE_LINK_SECRET`). Never put the raw `unsubscribeToken` in a URL without a signature, and never return it from `/api/subscribe`.
- One signup per email. `/api/subscribe` answers 409 `already_subscribed` for a confirmed address (the owner chose this over hiding it, so it does reveal that an address is subscribed; keep the per email and per IP rate limits) and also emails that person their dashboard link. Unconfirmed addresses just get a fresh confirmation email.
- Signup sends ONE email (`sendVerificationEmail` in `lib/newsletter/ses.ts`): add us to your contacts, then confirm. Confirming lands on `/manage?welcome=1`. There is no separate welcome email.
- Email confirmation uses a POST from a button page (`/api/verify`) so email security scanners can't trigger it. Keep it that way.
- The daily send runs from a Vercel cron (`vercel.json`, two weekday entries at 21:00 and 22:00 UTC; the route only runs when it is 5 PM in New York, so daylight saving is handled) and calls `/api/cron/send-daily`, which requires `CRON_SECRET`.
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

## Learn section (programmatic SEO)
- Header and footer link to `/learn`, the blog. All programmatic SEO lives there: `/learn/stocks/[symbol]` (a guide for every Nasdaq and NYSE stock; the browse list lives on the `/learn` hub, and `/learn/stocks` 301 redirects to `/learn#stocks`), `/learn/terms/[slug]` (glossary), `/learn/guides/[slug]` (long explainers), `/learn/compare/[a]-vs-[b]` (comparisons).
- Content sources: `lib/learn/terms.ts`, `lib/learn/guides.ts`, `lib/stock-guides.ts` (hand written, 22 stocks), `lib/learn/stocks.ts` (templates by sector for every other stock). Add new terms and guides to those files; the sitemap picks them up.
- Stock pages make NO live market data calls. Facts come from `data/us-stocks.json` (all ~7,000 stocks, built from the free SEC list by `scripts/build-us-stocks.mjs`) and `data/stock-profiles.json` (sector, industry, market cap; refresh every stock for free with `node scripts/build-stock-profiles-free.mjs`, which reads Nasdaq's public screener, then fill gaps from the provider with `SYMBOLS=... node --env-file=.env.local scripts/build-stock-profiles.mjs`; about 1,300 listings such as funds, trusts and delisted tickers have no market cap anywhere and keep the plain page). Every stock with a profile gets an automatic "Is X a small, medium or large cap company?" section, a matching title and description, and a market cap FAQ (`sizeInfoFor` in `lib/learn/stocks.ts`, plain arithmetic, no AI). Only stocks with a hand written guide, or an industry and a market cap of at least 300 million (`MIN_INDEXABLE_CAP`, blank check shells excluded), are indexable and in the sitemap; the rest are served with noindex. The 300 biggest are built at deploy time, the rest on first visit.
- The Learn section updates itself every trading day. After the 5 PM send, `/api/cron/send-daily` runs `refreshLearn()` (`lib/learn/refresh.ts`, in `after()`): it publishes the day's market recap (`/learn/market-today/[date]`), one new guide from the topic queue in `lib/learn/topics.ts` (add topics there), and rewrites about 12 stock pages with Claude using the provider's company profile (the stalest pages first). Content lives in the Neon tables `learn_articles` and `learn_stock_pages` (migration `0007_learn_content.sql`, already applied). Pages fall back to the built in content when a table row is missing. Every string is scrubbed of dashes in `lib/learn/claude.ts`. New URLs are sent to IndexNow (Bing and others); the sitemap rebuilds hourly. Manual run: `GET /api/cron/learn-refresh?only=recap,guide,stocks&limit=12` with `Authorization: Bearer $CRON_SECRET`. Set `LEARN_MODEL` to change the writing model (defaults to `CLAUDE_MODEL`).
- Signup accepts any stock in `data/us-stocks.json`. The picker searches it through `/api/stocks/search`.
- The FMP market data plan has a small daily call limit (the free tier is about 250). The daily brief uses about 3 calls per unique ticker, so many subscribers following many different stocks will hit it. Upgrade the FMP plan before growing.

## Instant explainers and /why pages
- The homepage hero is a stock search (`components/instant-explainer.tsx`, API `/api/instant`, logic `lib/instant/explain.ts`). It explains one stock's last finished trading session from Nasdaq's free daily closes (FMP only as a fallback), so it does not use the FMP allowance. One AI write per stock per session, cached; `INSTANT_DAILY_CAP` (default 150) caps fresh writes per day, plus 20 per visitor per hour. Nothing runs until someone clicks.
- Every explainer is saved as a page at `/why/[symbol]/[date]` (table `why_pages`, migration `0010_why_pages.sql`, already applied; helpers in `db/why.ts`, all cached under the `why-pages` tag). `/why/[symbol]` lists one stock, `/why` is the hub. Pages have share images and are in the sitemap.
- After the 5 PM send, `refreshWhy()` (`lib/instant/refresh-why.ts`) writes explainers for the day's biggest movers plus popular stocks and pings IndexNow. Manual run: `GET /api/cron/why-refresh` with `Authorization: Bearer $CRON_SECRET`.
- Signups record where they came from (`source` on `signup_submitted`: `home_form`, `instant_home`, `instant_learn`).

## Charts, movers and look
- Price charts (`components/price-chart.tsx`, server drawn SVG) sit on every Learn stock page and /why page; dots link to that stock's /why pages. Prices come from Nasdaq's free daily history in `lib/prices.ts` (cached 3 hours, no FMP calls).
- The homepage shows "Biggest moves at the last close" for the 16 most popular stocks (`components/movers-strip.tsx`, loaded in `app/page.tsx`, which revalidates every 30 minutes). The dashboard lists the reader's own stocks the same way and groups past briefs by week.
- Headlines (h1, h2) use Bricolage Grotesque, loaded in `app/layout.tsx`; body text stays Arial. Keep small text at 12px or more and muted text no darker than about #8b98b8 on the dark background.
- Comparisons live at the alphabetical order address; `proxy.ts` 301 redirects the reverse order.

## Vercel free plan (Hobby)
- The project is on Vercel's free Hobby plan since December 2026, which pauses the site if a monthly limit is passed. The tightest is ISR writes (200K a month). In November, about 376K writes came almost entirely from crawlers rebuilding `/learn/stocks/[symbol]` pages.
- Rules that keep it low: a page rebuilds as often as the shortest cache it reads (a `fetch` or `unstable_cache` with a 3 hour `revalidate` makes the page rebuild every 3 hours), and a page picks up the tags of everything it reads, so one `revalidateTag` on a shared tag marks every reader stale.
- So Learn stock pages are cached for a week, read only `getLearnStock` (one cache entry per stock, tag `learn-stock:SYMBOL`, cleared by the daily Learn job for the stocks it rewrote), and load the chart, newest explainer link and headlines in the browser from `/api/stock-live/[symbol]` (`components/stock-live.tsx`), which the CDN caches for 3 hours. Don't add daily changing data back into those pages.
- Usage lives at Vercel, Team Settings, Usage, and per route under Observability, ISR.

## SEO
Homepage title and description target "stocks explained like you're 5" (see `app/page.tsx`). Canonical host is `metricfinance.app` (www redirects to it). Sitemap: `app/sitemap.ts`. AI-crawler summary: `public/llms.txt`. Search Console and Bing Webmaster Tools are used for indexing.

## Known open items
- Anthropic API credit needs topping up and auto-reload turned on; a failed daily brief emails the owner.
- Testimonials on the homepage are labelled "From real users" and should be confirmed real.

## Product roadmap
- `/roadmap` is members only (same auth as the brief: signed link or `mf_session` cookie; anyone else is redirected home) and noindex. Readers reach it from the "What should we build next?" card at the end of every brief and on the dashboard (`components/roadmap-link.tsx`).
- Data: `roadmap_ideas` and `roadmap_votes` (migration `0009_roadmap.sql`, already applied). Each reader gets 3 votes (`MAX_VOTES` in `db/roadmap.ts`), enforced in SQL. Statuses: `review`, `planned`, `progress`, `shipped` show on the board; reader suggestions arrive as `pending` and stay hidden until the owner sets them to `review` (there is no admin page yet; update the row in Neon).
- To ship an idea: set `status = 'shipped'` and `shipped_at`. Votes on shipped ideas stop counting toward the reader's 3.
- PostHog: `roadmap_viewed`, `roadmap_voted`, `roadmap_unvoted`, `roadmap_suggested` (length only, never the text).
- The page uses the landing page texture (`data-texture="landing"` turns off the dotted grid in `globals.css`).

## Reader limits (IU students)
- `lib/plan.ts` decides each reader's allowance from their email: 5 stocks and 5 follow up questions a day by default, 15 and 15 for Indiana University addresses (`iu.edu` and subdomains like `umail.iu.edu`). Use `limitsFor(email)` everywhere; don't hardcode 5.
- Enforced server side in `/api/subscribe`, `/api/watchlist` and `/api/brief/ask`. The signup picker grows to 15 as soon as an IU email is typed; the dashboard picker uses the saved email.
- `write-brief.ts` gives the model more tokens and time for long watchlists. Each extra stock costs about 3 FMP calls a day, so IU readers use the market data quota three times faster.
