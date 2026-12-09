import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ReadingProgress, SpotlightLayer } from "@/components/page-motion";
import styles from "@/components/page.module.css";

export const SITE = "https://metricfinance.app";

export type Crumb = { name: string; href: string };

// Shared frame for the /why pages: header, breadcrumbs, structured data and footer.
export function PageShell({ crumbs, jsonLd, progress = false, children }: { crumbs: Crumb[]; jsonLd?: object[]; progress?: boolean; children: React.ReactNode }) {
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Metric Finance", href: "/" }, ...crumbs].map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: `${SITE}${crumb.href}`,
    })),
  };
  return (
    <main>
      <div className={styles.page}>
        {progress && <ReadingProgress />}
        <SiteHeader signIn />
        <SpotlightLayer>
          {crumbs.length > 1 && <p className={styles.crumbs}>
            {crumbs.map((crumb, index) => (
              <span key={crumb.href}>
                {index > 0 ? " / " : ""}
                {index < crumbs.length - 1 ? <Link href={crumb.href}>{crumb.name}</Link> : crumb.name}
              </span>
            ))}
          </p>}
          {children}
        </SpotlightLayer>
        <SiteFooter />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([breadcrumbs, ...(jsonLd ?? [])]) }} />
      </div>
    </main>
  );
}

export function SignupCta({ title, body }: { title: string; body: string }) {
  return (
    <div className={styles.cta}>
      <h2>{title}</h2>
      <p>{body}</p>
      <Link className={styles.button} href="/#signup">Start my free brief</Link>
    </div>
  );
}
