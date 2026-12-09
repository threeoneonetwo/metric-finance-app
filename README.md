# Metric Finance

Metric Finance is a free daily brief that explains up to five US stocks like
you're 5. Every trading day at 5 PM ET (right after the close) each reader gets
a brief on the website covering what their stocks did and why, the company
numbers, how each stacks up against its rivals and the news that matters, plus
a box to ask follow up questions. A short email links to it.

Anyone can also search a stock on the homepage and read a free explainer of its
last close. Those explainers are published at `/why/[symbol]/[date]`.

Live at [metricfinance.app](https://metricfinance.app). See `CLAUDE.md` for how
everything works and the rules for changing it.

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS 4 and CSS Modules
- Neon Postgres with Drizzle ORM
- Amazon SES for email, Anthropic API for the writing
- PostHog and Google Analytics for tracking
- Hosted on Vercel; every push to `main` deploys to production

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

Before committing, both of these must pass:

```bash
npx tsc --noEmit
npm run lint
```

`npm run build` checks a production build.

## Database

Set `DATABASE_URL` in `.env.local` locally and in the Vercel project settings
for production. Migrations are plain SQL files written by hand in
`db/migrations/` and run against Neon manually; they are not applied on
deploy. (`drizzle-kit generate` produces wrong output because its snapshots are
stale, so don't use it.)
