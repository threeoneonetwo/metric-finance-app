import Image from "next/image";
import Link from "next/link";
import { MetricWordmark } from "./metric-wordmark";
import { HeaderSearch } from "./motion/header-search";
import { MobileMenu } from "./motion/mobile-menu";
import { AccountLink, DesktopLinks } from "./site-nav";

type SiteHeaderProps = {
  fixed?: boolean;
  faqHref?: string;
  // Shows "Sign in" to people who are signed out. Signed in readers always get "Dashboard" instead (site-nav.tsx).
  signIn?: boolean;
};

export function SiteHeader({ fixed = false, faqHref = "/#faq", signIn = false }: SiteHeaderProps) {
  return (
    <header
      className={`mobile-safe-top-nav ${fixed ? "fixed top-0" : "relative"} z-50 flex w-full items-center px-5 sm:px-8 lg:px-10`}
      style={{
        background: "rgba(15,21,38,0.94)",
        backdropFilter: "blur(16px)",
        borderBottom: "1px solid var(--mf-line-strong)",
      }}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 lg:gap-4">
      <Link href="/" aria-label="Metric Finance home" className="flex shrink-0 items-center gap-2.5" style={{ fontFamily: "Arial, sans-serif" }}>
        <Image src="/mf-icon.png" alt="" width={48} height={48} priority className="h-10 w-10 rounded-[11px] lg:h-[38px] lg:w-[38px] lg:rounded-[9px]" />
        {/* The full name shows on desktop; on phones and tablets the icon alone is the logo. */}
        <MetricWordmark className="hidden text-3xl font-bold leading-none tracking-[-0.04em] text-white lg:inline" />
      </Link>
      <div className="flex items-center gap-2 lg:gap-3">
      <HeaderSearch />
      <nav className="hidden min-w-0 items-center gap-6 pl-2 lg:flex" style={{ fontFamily: "Arial, sans-serif" }} aria-label="Main navigation">
        <DesktopLinks faqHref={faqHref} />
      </nav>
      <AccountLink signIn={signIn} />
      <MobileMenu faqHref={faqHref} />
      </div>
      </div>
    </header>
  );
}
