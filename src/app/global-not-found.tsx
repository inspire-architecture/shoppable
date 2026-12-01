import type { Metadata } from "next";
import "@fontsource-variable/manrope/wght.css";
import "@fontsource-variable/playfair-display/wght-italic.css";
import { NotFoundContent } from "@/components/not-found-content";
import { SiteFrame } from "@/components/site-frame";
import { TrackPageView } from "@/components/track-page-view";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import "./globals.css";

// The 404 page for an address that matches no route at all, such as an
// unknown locale (/fr). It is rendered without any layout, so it is a whole
// document of its own, in the default locale.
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
          <NotFoundContent locale={locale} />
        </SiteFrame>
        <TrackPageView />
      </body>
    </html>
  );
}
