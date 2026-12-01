import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { CookieNotice } from "@/components/cookie-notice";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

export function generateStaticParams() {
  return siteConfig.locales.map((locale) => ({ locale }));
}

// Only the generated locales exist. Any other value gets the prerendered 404
// page, which is complete HTML, instead of a 404 that renders in the browser.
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
  const { nav, cookieNotice } = getDictionary(locale);

  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-5 focus:py-2.5 focus:font-semibold focus:text-on-ink"
      >
        {nav.skipToContent}
      </a>
      <SiteHeader locale={locale} />
      <main id="content" className="flex-1">
        {children}
      </main>
      <SiteFooter locale={locale} />
      {/* Last in the page: it floats, or on a tool's page lies after the footer. */}
      <CookieNotice labels={cookieNotice} policyHref={`/${locale}/legal/cookies`} />
    </>
  );
}
