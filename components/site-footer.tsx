import Link from "next/link";
import { FaqLink } from "./site-nav";
import { MetricWordmark } from "./metric-wordmark";

export function SiteFooter() {
  return (
    <footer
      className="w-full px-5 pt-10 sm:px-8 lg:px-10"
      style={{
        borderTop: "1px solid rgba(255,255,255,0.06)",
        background: "rgba(15,21,38,0.94)",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-10 sm:flex-row sm:justify-between">
        <div className="max-w-xs">
          {/* "/" sends signed in members to their dashboard (proxy.ts) and everyone else to the homepage. */}
          <Link href="/" aria-label="Metric Finance home" className="inline-flex items-center gap-2.5 text-lg font-bold text-white transition-opacity hover:opacity-80">
            <MetricWordmark />
          </Link>
          <p className="mt-3 text-sm leading-6 text-(--mf-quiet)">
            Your stocks, in plain English.
          </p>
        </div>

        <div className="flex flex-wrap gap-10 sm:gap-16">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-(--mf-dim)">Product</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/why" className="text-(--mf-soft) transition-colors hover:text-white">Why stocks moved</Link></li>
              <li><FaqLink className="text-(--mf-soft) transition-colors hover:text-white" /></li>
              <li><Link href="/how-its-built" className="text-(--mf-soft) transition-colors hover:text-white">How it&apos;s built</Link></li>
              <li><Link href="/manage" className="text-(--mf-soft) transition-colors hover:text-white">Your account</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-(--mf-dim)">Legal</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/privacy" className="text-(--mf-soft) transition-colors hover:text-white">Privacy</Link></li>
              <li><Link href="/terms" className="text-(--mf-soft) transition-colors hover:text-white">Terms</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-(--mf-dim)">Support</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><a href="mailto:vanshpandita11@gmail.com" className="text-(--mf-soft) transition-colors hover:text-white">Contact</a></li>
              <li><a href="/manage" className="text-(--mf-soft) transition-colors hover:text-white">Unsubscribe</a></li>
            </ul>
          </div>
        </div>
      </div>

      <div
        className="mx-auto mt-10 flex max-w-6xl flex-col gap-2 py-5 text-xs text-(--mf-dim) sm:flex-row sm:items-center sm:justify-between"
        style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}
      >
        <p>© {new Date().getFullYear()} Metric Finance</p>
        <p>
          Built by{" "}
          <a href="https://www.linkedin.com/in/yashnapandugala/" target="_blank" rel="noreferrer" className="text-(--mf-quiet) underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white">
            Yashna
          </a>
          {" "}&{" "}
          <a href="https://www.linkedin.com/in/vanshpandita-real/" target="_blank" rel="noreferrer" className="text-(--mf-quiet) underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white">
            Vansh
          </a>
          {" "}· Not investment advice · Market data may be delayed
        </p>
      </div>
    </footer>
  );
}
