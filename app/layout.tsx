import type { Metadata, Viewport } from "next";
import { GoogleAnalytics } from "@/components/google-analytics";
import { VercelAnalytics } from "@/components/vercel-analytics";
import { ScrollReveal } from "@/components/scroll-reveal";
import { Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

// The headline typeface: friendly and a little playful, to match the plain English voice. Body text stays in the plain system font.
const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://metricfinance.app"),
  applicationName: "Metric Finance",
  title: "Metric Finance | Your stocks, in plain English",
  description:
    "A free daily brief for beginners. Pick up to five US stocks and every trading day at 5 PM ET we explain what moved and why, in plain English.",
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    title: "Metric Finance | Your stocks, in plain English",
    description:
      "A free daily brief for beginners. Pick up to five US stocks and every trading day at 5 PM ET we explain what moved and why, in plain English.",
    url: "https://metricfinance.app",
    siteName: "Metric Finance",
    images: [{ url: "https://metricfinance.app/og-image-v3.jpg", width: 1200, height: 630, alt: "Metric Finance: your stocks, in plain English", type: "image/jpeg" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Metric Finance | Your stocks, in plain English",
    description:
      "A free daily brief for beginners. Pick up to five US stocks and every trading day at 5 PM ET we explain what moved and why, in plain English.",
    images: ["https://metricfinance.app/og-image-v3.jpg"],
  },
  icons: {
    icon: [
      { url: "/favicon.png?v=2", sizes: "any", type: "image/png" },
      { url: "/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png?v=2", sizes: "512x512", type: "image/png" },
    ],
    apple: { url: "/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={display.variable}>
      <body className="antialiased">
        {children}
        <ScrollReveal />
        <GoogleAnalytics />
        <VercelAnalytics />
      </body>
    </html>
  );
}
