import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import "@fontsource-variable/manrope/wght.css";
import "@fontsource-variable/playfair-display/wght-italic.css";
import { SiteFrame } from "@/components/site-frame";
import { TrackPageView } from "@/components/track-page-view";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import "../globals.css";

export function generateStaticParams() {
  return siteConfig.locales.map((locale) => ({ locale }));
}

// Only the generated locales exist. Any other value gets the global 404 page
// (src/app/global-not-found.tsx), which is complete HTML, instead of a 404
// that renders in the browser.
export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const { meta } = getDictionary(locale);

  return {
    metadataBase: new URL(siteConfig.url),
    title: {
      default: meta.title,
      template: `%s · ${siteConfig.name}`,
    },
    description: meta.description,
  };
}

/**
 * The root layout. It sits under the locale segment, as the Next.js guide to
 * internationalisation recommends, so that <html lang> is the page's own
 * language. Moving between the two languages is a full page load.
 */
export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  return (
    <html lang={locale} className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <SiteFrame locale={locale}>{children}</SiteFrame>
        {/* The site's own, cookieless page-view count. See src/app/api/track. */}
        <TrackPageView />
      </body>
    </html>
  );
}
