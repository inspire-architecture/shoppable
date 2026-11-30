import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/manrope/wght.css";
import "@fontsource-variable/playfair-display/wght-italic.css";
import { TrackPageView } from "@/components/track-page-view";
import { siteConfig } from "@/config/site";
import "./globals.css";

export const metadata: Metadata = {
  title: siteConfig.name,
};

// Stage 1 has one locale, so the root layout owns <html lang>. When German is
// added this moves to per-locale root layouts.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={siteConfig.defaultLocale} className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        {children}
        {/* The site's own, cookieless page-view count. See src/app/api/track. */}
        <TrackPageView />
      </body>
    </html>
  );
}
