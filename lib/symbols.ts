// Turns amounts the AI spelled out into symbols: "19 percent" to "19%", "96 billion dollars" to "$96B", "62 cents" to "62¢".
// The prompts already ask for symbols; this catches the times the model slips, and tidies briefs saved before the rule.

const SHORT: Record<string, string> = { trillion: "T", billion: "B", million: "M" };

// What may follow a bare "12.88 billion" when we know the text is only about money (so "2 billion users" stays as it is).
const MONEY_WORD = String.raw`(?:cash|debt|sales|revenue|(?:net |operating )?(?:profit|income)|borrowings?)\b`;
const ABOUT_MONEY = new RegExp(String.raw`^\s+(?:in|of)\s+${MONEY_WORD}`, "i");
const ENDS_AMOUNT = new RegExp(String.raw`^(?:$|[.,;:!?)]|\s+(?:in|against|is|was|are|sits?|from|to|and|or|while|versus|vs|with|at|for|on|as|than|but|nearly)\b|\s+of\s+${MONEY_WORD})`, "i");

// A number that is not the tail of a longer one, and not the second half of a range: "3 to 5 billion dollars" would turn
// into "3 to $5B", which reads as a different amount, so ranges are left in words.
const START = String.raw`(?<![\d.,$])(?<!\d\s(?:to|or|and)\s)`;
const NUMBER = String.raw`(\d[\d,]*(?:\.\d+)?)`;
const BIG = new RegExp(String.raw`${START}(\$?)${NUMBER}[\s-]+(trillion|billion|million)\b([\s-]+(?:US\s+)?dollars?\b)?`, "gi");
const DOLLARS = new RegExp(String.raw`${START}${NUMBER}[\s-]+dollars?\b`, "gi");

/** `onlyMoney`: every large number in this text is an amount of money, so "12.88 billion" gets its dollar sign too. */
export function symbols(text: string, { onlyMoney = false } = {}): string {
  return text
    .replace(/(\d)[\s-]*(?:percent|per cent)\b/gi, (_, digit: string) => `${digit}%`)
    .replace(BIG, (match: string, sign: string, number: string, unit: string, dollars: string | undefined, offset: number, whole: string) => {
      const after = whole.slice(offset + match.length);
      const isMoney = sign || dollars || ABOUT_MONEY.test(after) || (onlyMoney && ENDS_AMOUNT.test(after));
      return isMoney ? `$${number}${SHORT[unit.toLowerCase()]}` : match;
    })
    .replace(/(\$\d[\d,.]*[TBM])\s+dollars?\b/g, (_, amount: string) => amount)
    .replace(DOLLARS, (_, number: string) => `$${number}`)
    .replace(/(\d)[\s-]+cents?\b/gi, (_, digit: string) => `${digit}¢`)
    .replace(/(¢ (?:of|on|from|out of) (?:every|each)) dollar\b/gi, (_, start: string) => `${start} $1`);
}
