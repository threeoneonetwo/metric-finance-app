"use client";

import styles from "@/components/page.module.css";
import { useLogo } from "@/components/use-logo";

// Company logo from the market data provider's image host, with a letter fallback when none exists or it is wrong.
export function StockLogo({ symbol, large = false }: { symbol: string; large?: boolean }) {
  const { src, failed, dark, attach, onLoad, onError } = useLogo(symbol);
  return (
    <span className={`${styles.logo} ${large ? styles.logoLarge : ""} ${dark ? styles.logoDark : ""}`} aria-hidden="true">
      {failed || !src ? (
        symbol[0]
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={attach} src={src} alt="" loading="lazy" crossOrigin="anonymous" onLoad={onLoad} onError={onError} />
      )}
    </span>
  );
}
