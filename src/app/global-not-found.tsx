import type { Metadata } from "next";
import "@fontsource-variable/manrope/wght.css";
import "@fontsource-variable/playfair-display/wght-italic.css";
import { NotFoundContent } from "@/components/not-found-content";
import { SiteFrame } from "@/components/site-frame";
import { TrackPageView } from "@/components/track-page-view";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import "./globals.css";

// The 404 page for an address that matches no route at all: an unknown locale
// (/fr), or a path under a locale that has no page (/de/fr). It is rendered
// without any layout and prerendered once, so it cannot know which language
// was meant: it is a whole document in the default locale, with the news
// repeated in the other languages.
const locale = siteConfig.defaultLocale;
const dictionary = getDictionary(locale);

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: `${dictionary.notFound.title} · ${siteConfig.name}`,
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <html lang={locale} className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <SiteFrame locale={locale}>
          <NotFoundContent locale={locale} also={siteConfig.locales.filter((other) => other !== locale)} />
        </SiteFrame>
        <TrackPageView />
      </body>
    </html>
  );
}
