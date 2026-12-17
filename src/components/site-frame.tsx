import type { ReactNode } from "react";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { CookieNotice } from "./cookie-notice";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/**
 * Everything inside <body> around a page: the skip link, the header, the
 * page as the main landmark, the footer and the cookie notice. The locale
 * layout and the global 404 page share it.
 */
export function SiteFrame({ locale, children }: { locale: Locale; children: ReactNode }) {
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
