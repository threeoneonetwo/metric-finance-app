// Email address checks that need no network, shared by the signup forms (instant feedback) and the server.
// The server adds the checks that do (lib/email-check.ts): throwaway inbox domains and a real mail server.

export type EmailProblem = "invalid" | "typo" | "disposable" | "no_mail_server";

// The big inbox providers, used to spot misspelled domains like gmial.com.
export const PROVIDERS = [
  "gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "aol.com", "live.com", "msn.com",
  "me.com", "mac.com", "proton.me", "protonmail.com", "comcast.net", "verizon.net", "att.net", "ymail.com",
  "googlemail.com", "gmx.com", "zoho.com", "fastmail.com", "iu.edu", "purdue.edu",
];

// Misspellings seen often enough to name directly (endings like .co or .con are handled below).
const KNOWN_TYPOS: Record<string, string> = {
  "gmai.com": "gmail.com", "gmial.com": "gmail.com", "gmaill.com": "gmail.com", "gamil.com": "gmail.com",
  "gnail.com": "gmail.com", "gmal.com": "gmail.com", "gmali.com": "gmail.com", "gmeil.com": "gmail.com",
  "gmail.cm": "gmail.com", "gmail.om": "gmail.com", "gmail.cmo": "gmail.com", "gmailcom": "gmail.com",
  "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com", "yhoo.com": "yahoo.com", "yahoo.cm": "yahoo.com",
  "hotmial.com": "hotmail.com", "hotmai.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotnail.com": "hotmail.com",
  "outlok.com": "outlook.com", "outllook.com": "outlook.com", "outloo.com": "outlook.com",
  "iclod.com": "icloud.com", "icoud.com": "icloud.com", "icloud.co": "icloud.com",
};

// Real mail domains that happen to be one letter from a big provider: never suggest a "fix" for these.
const REAL_NEIGHBOURS = new Set(["mail.com", "email.com", "aon.com", "gmx.com", "gmx.net", "ymail.com", "live.com", "msn.com"]);

// Domains that can never receive mail (reserved for examples and testing).
const RESERVED = /(^|\.)(example\.(com|net|org)|test|invalid|localhost|local|example)$/;

// Addresses that by design never read replies.
const NO_REPLY = /^(no-?reply|do-?not-?reply|noreply|mailer-daemon|postmaster)$/;

const LOCAL = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

/** Lowercased and trimmed, the form every check and the database use. */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const domainOf = (email: string) => email.slice(email.lastIndexOf("@") + 1);

// Levenshtein distance, small inputs only.
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/**
 * The provider someone most likely meant, like gmail.com for gmial.com, or null when the domain looks deliberate.
 * Without `fuzzy` only certain misspellings count (safe to block on). With it, anything one letter away from a big
 * provider is suggested too, which catches more slips but also real domains (email.com, aon.com), so use it for hints only.
 */
export function suggestDomain(domain: string, { fuzzy = false } = {}): string | null {
  if (PROVIDERS.includes(domain)) return null;
  if (KNOWN_TYPOS[domain]) return KNOWN_TYPOS[domain];
  // gmail.co, gmail.con, yahoo.cm: a big provider's name with a broken ending.
  const [name, ...rest] = domain.split(".");
  const ending = rest.join(".");
  const sameName = PROVIDERS.find((provider) => provider.split(".")[0] === name);
  if (sameName && ["co", "con", "cm", "om", "cmo", "comm", "vom", "xom", "c", "co.com"].includes(ending)) return sameName;
  if (!fuzzy || REAL_NEIGHBOURS.has(domain)) return null;
  // One slip away from a big provider, like gmsil.com.
  const close = PROVIDERS.find((provider) => provider.length > 6 && distance(domain, provider) === 1);
  return close ?? null;
}

/** The address with its domain swapped for the suggestion, for "Did you mean …?". */
export function suggestEmail(email: string, { fuzzy = false } = {}): string | null {
  const address = normalizeEmail(email);
  const at = address.lastIndexOf("@");
  if (at < 1) return null;
  const suggestion = suggestDomain(address.slice(at + 1), { fuzzy });
  return suggestion ? `${address.slice(0, at)}@${suggestion}` : null;
}

/** Checks the shape of an address. Returns null when it could be real, otherwise what is wrong. */
export function emailShapeProblem(email: string): Extract<EmailProblem, "invalid" | "typo"> | null {
  const address = normalizeEmail(email);
  if (address.length > 254) return "invalid";
  const at = address.lastIndexOf("@");
  if (at < 1 || at === address.length - 1) return "invalid";
  const local = address.slice(0, at);
  const domain = address.slice(at + 1);
  if (local.length > 64 || !LOCAL.test(local)) return "invalid";
  const labels = domain.split(".");
  if (labels.length < 2 || !labels.every((label) => LABEL.test(label))) return "invalid";
  // The ending must be letters (or an internationalised xn-- name), at least two of them.
  const tld = labels[labels.length - 1];
  if (!/^([a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(tld)) return "invalid";
  if (RESERVED.test(domain) || NO_REPLY.test(local)) return "invalid";
  // Gmail names are 6 to 30 letters, digits and dots (anything after + is an alias).
  if (domain === "gmail.com" || domain === "googlemail.com") {
    const name = local.split("+")[0].replace(/\./g, "");
    if (!/^[a-z0-9]{6,30}$/.test(name)) return "invalid";
  }
  if (suggestDomain(domain)) return "typo";
  return null;
}

/** What to tell the person for each problem. No dashes, per the house style. */
export function emailProblemMessage(problem: EmailProblem, email: string): string {
  switch (problem) {
    case "typo": {
      const suggestion = suggestEmail(email);
      return suggestion ? `Did you mean ${suggestion}? Check the part after the @.` : "That email doesn't look right. Check it and try again.";
    }
    case "disposable":
      return "Temporary inboxes can't get the brief. Please use an email you'll keep.";
    case "no_mail_server":
      return "We couldn't find a mail server for that address. Check the part after the @ and try again.";
    default:
      return "That email doesn't look right. Check it and try again.";
  }
}
