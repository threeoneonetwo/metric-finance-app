// Server side email checks for signup, on top of the shape checks in lib/email-rules.ts: the domain must not be a
// throwaway inbox service and must have somewhere to deliver mail (an MX record, or an address as the fallback).
// A DNS lookup that times out or errors lets the address through: the confirmation email is the final check, and
// SES bounces deactivate dead addresses anyway (app/api/ses-events). Server only (it uses node:dns).
import { promises as dns } from "node:dns";
import { isDisposableEmailDomain } from "disposable-email-domains-js";
import { domainOf, emailShapeProblem, normalizeEmail, PROVIDERS, type EmailProblem } from "./email-rules";

const DNS_TIMEOUT_MS = 2500;
// Answers per domain, kept for the life of the server instance.
const mailDomainCache = new Map<string, { ok: boolean; at: number }>();
const CACHE_MS = 6 * 60 * 60 * 1000;

const withTimeout = <T>(promise: Promise<T>) =>
  Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), DNS_TIMEOUT_MS))]);

// Only these DNS answers prove the domain has no mail: anything else (timeouts, server failures) is treated as unknown.
const MISSING = new Set(["ENOTFOUND", "ENODATA", "NXDOMAIN"]);

async function resolves(lookup: () => Promise<unknown[]>): Promise<boolean | null> {
  try {
    return (await withTimeout(lookup())).length > 0;
  } catch (error) {
    return MISSING.has((error as { code?: string }).code ?? "") ? false : null;
  }
}

/** True when the domain can receive mail, false when it clearly can't, null when DNS didn't answer. */
export async function domainAcceptsMail(domain: string): Promise<boolean | null> {
  const cached = mailDomainCache.get(domain);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.ok;
  let ok: boolean | null;
  try {
    const records = await withTimeout(dns.resolveMx(domain));
    // A "null MX" (a single record pointing at ".") says the domain takes no mail (RFC 7505).
    ok = records.length > 0 && !records.every((record) => record.exchange === "" || record.exchange === ".");
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    if (!MISSING.has(code)) return null;
    // No MX: mail falls back to the domain's own address (RFC 5321), so check for one.
    const [v4, v6] = await Promise.all([resolves(() => dns.resolve4(domain)), resolves(() => dns.resolve6(domain))]);
    ok = v4 === null && v6 === null ? null : Boolean(v4 || v6);
  }
  if (ok !== null) mailDomainCache.set(domain, { ok, at: Date.now() });
  return ok;
}

/** Everything we can check before sending a confirmation email. Null means go ahead. */
export async function checkEmail(email: string): Promise<EmailProblem | null> {
  const address = normalizeEmail(email);
  const shape = emailShapeProblem(address);
  if (shape) return shape;
  const domain = domainOf(address);
  if (isDisposableEmailDomain(domain)) return "disposable";
  // The big providers obviously take mail; no lookup needed.
  if (PROVIDERS.includes(domain)) return null;
  if ((await domainAcceptsMail(domain)) === false) {
    // Before turning someone away, make sure DNS itself works: if even gmail.com shows no mail server, the lookup is
    // broken on this server, not the address, so let it through.
    if ((await domainAcceptsMail("gmail.com")) !== true) return null;
    return "no_mail_server";
  }
  return null;
}
