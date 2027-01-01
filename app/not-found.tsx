import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return (
    <main className="report-page relative flex min-h-screen flex-col">
      <div className="fixed inset-0 -z-10" style={{ backgroundColor: "var(--mf-page)" }} />
      <SiteHeader signIn />
      <div className="mx-auto flex w-full max-w-[42rem] flex-1 flex-col justify-center px-4 py-14 text-center sm:px-6 sm:py-16 lg:px-8">
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-(--mf-accent-light)">404</p>
        <h1 className="text-3xl font-bold tracking-tight text-white">Page not found</h1>
        <p className="mx-auto mt-4 max-w-[30rem] text-sm leading-6 text-(--mf-quiet)">
          This page doesn&apos;t exist or has moved. Looking for a stock? Search it on the homepage.
        </p>
        <div className="mt-7">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg border border-(--mf-line-strong) bg-(--mf-line) px-5 py-3 text-sm font-bold text-(--mf-white) transition-all hover:bg-(--mf-line-strong) active:scale-95"
          >
            Go to homepage
          </Link>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
