"use client";

// The header links, shared by the desktop row and the phone menu, and the account button next to them: "Dashboard" on a
// device that is signed in, "Sign in" everywhere else (where the page asks for it).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { MEMBER_COOKIE } from "@/lib/member-cookie";

/** True when the visitor is already on that page, so the link can be marked as current. */
export const isCurrent = (pathname: string, href: string) => pathname === href || (href === "/why" && pathname.startsWith("/why/"));

// Most pages are served from the cache, the same for everyone, so this is read in the browser after the page loads.
const never = () => () => {};
const isMember = () => document.cookie.split("; ").includes(`${MEMBER_COOKIE}=1`);
const useMember = () => useSyncExternalStore(never, isMember, () => false);

export function useNavLinks(faqHref: string) {
  const member = useMember();
  return [
    { href: "/why", label: "Why stocks moved" },
    { href: "/brief", label: "Sample brief" },
    { href: member && faqHref === "/#faq" ? MEMBER_FAQ : faqHref, label: "FAQ" },
  ];
}

// The homepage sends members to their dashboard, so their FAQ link says what it is for and proxy.ts lets it through.
const MEMBER_FAQ = "/?faq=1#faq";

/** The FAQ link outside the header (the footer). */
export function FaqLink({ className }: { className?: string }) {
  return <Link href={useMember() ? MEMBER_FAQ : "/#faq"} className={className}>FAQ</Link>;
}

export function DesktopLinks({ faqHref }: { faqHref: string }) {
  const pathname = usePathname();
  return useNavLinks(faqHref).map(({ href, label }) => {
    const current = isCurrent(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={current ? "page" : undefined}
        className={`whitespace-nowrap px-1 py-2 text-base font-medium transition-colors hover:text-white ${current ? "text-white" : "text-(--mf-muted)"}`}
      >
        {label}
      </Link>
    );
  });
}

export function AccountLink({ signIn }: { signIn: boolean }) {
  const pathname = usePathname();
  const member = useMember();
  // The dashboard doesn't need a button to itself, and pages without a sign in button only show one to members.
  if (pathname === "/manage" || (!member && !signIn)) return null;
  // The dashboard is personal, so it is not fetched ahead of time.
  return (
    <Link
      href={member ? "/manage" : "/manage?signin=1"}
      prefetch={member ? false : undefined}
      className="flex h-9 items-center whitespace-nowrap rounded-lg border border-(--mf-line-accent) px-2.5 text-[13px] font-bold text-(--mf-accent-light) transition hover:border-(--mf-accent) hover:bg-(--mf-accent)/10 hover:text-white lg:ml-2 lg:h-auto lg:rounded-xl lg:px-4 lg:py-2 lg:text-sm"
      style={{ fontFamily: "Arial, sans-serif" }}
    >
      {member ? "Dashboard" : "Sign in"}
    </Link>
  );
}
