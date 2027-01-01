// The opening of the sample brief, shared by the full sample (/brief) and the preview at the top of the homepage so the two
// always match. Made up for illustration, not real market data.

export const SHOWCASE_SUBJECT = "Chip stocks had a day. Here's why.";

export const SHOWCASE_SUMMARY =
  "Chip stocks had the big day after cloud giants said they will spend more on AI hardware. Nvidia jumped while the rest of your list barely moved, so this was a sector story, not a market wide one.";

export const SHOWCASE_STORY_TITLE = "Nvidia jumped because its biggest customers are spending more";

export const SHOWCASE_WATCHLIST = [
  { ticker: "NVDA", change: "+3.1%", up: true, signal: "Big customers are spending more on AI chips" },
  { ticker: "TSLA", change: "-2.4%", up: false, signal: "Fewer cars delivered than hoped" },
  { ticker: "AAPL", change: "+1.2%", up: true, signal: "Subscriptions keep growing" },
  { ticker: "JPM", change: "-0.6%", up: false, signal: "Waiting on interest rate news" },
  { ticker: "MSFT", change: "+0.4%", up: true, signal: "Nothing material today" },
] as const;

export const SHOWCASE_LEAD = [
  ["What happened.", "Several of the biggest cloud companies raised how much they plan to spend on AI data centers, and a big chunk of that money goes to buying Nvidia's chips."],
  ["Why it matters.", "Nvidia sells to a small group of huge customers, so when they spend more, its sales can jump. Picture a pizza shop that just learned the three biggest offices in town are ordering for every meeting."],
  ["What it changes.", "Expectations for Nvidia's sales over the next few quarters went up. Stock prices lean on the future, so anything that makes that future look bigger moves the price today."],
  ["What it doesn't prove.", "That the spending will pay off for those customers, or that it lasts. Plans can change fast."],
  ["Next checkpoint.", "Nvidia's next earnings report, when we see if orders really grew."],
] as const;
