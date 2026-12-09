import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.metricfinance.app" }],
        destination: "https://metricfinance.app/:path*",
        permanent: true,
      },
      { source: "/r/:ticker*", destination: "/", permanent: true },
      { source: "/watchlists", destination: "/", permanent: true },
      // The Learn section was removed in December 2026. Its stock pages point to the same stock's /why page, the daily
      // recaps to the /why hub and everything else (glossary, guides, comparisons) to the homepage.
      { source: "/learn/stocks/:symbol", destination: "/why/:symbol", permanent: true },
      { source: "/learn", destination: "/why", permanent: true },
      { source: "/learn/stocks", destination: "/why", permanent: true },
      { source: "/learn/market-today/:path*", destination: "/why", permanent: true },
      { source: "/learn/:path*", destination: "/", permanent: true },
      // The roadmap board was removed at the same time; readers land on their dashboard.
      { source: "/roadmap", destination: "/manage", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
