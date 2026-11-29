import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";

// The global 404 page. It is rendered inside the root layout only, so it
// brings its own header and footer, in the default locale.
const locale = siteConfig.defaultLocale;
const dictionary = getDictionary(locale);

export const metadata: Metadata = {
  // Absolute, so the title template of a parent layout cannot add the brand
  // name a second time.
  title: { absolute: `${dictionary.notFound.title} · ${siteConfig.name}` },
  robots: { index: false },
};

export default function NotFound() {
  const { notFound: t } = dictionary;

  return (
    <>
      <SiteHeader locale={locale} />
      <main id="content" className="flex-1">
        <div className="container-page grid gap-x-8 py-20 lg:grid-cols-12 lg:py-36">
          <div className="lg:col-span-8">
            <p className="t-eyebrow">{t.eyebrow}</p>
            <h1 className="t-display mt-5">{t.title}</h1>
            <p className="t-lead mt-6 max-w-prose-text text-muted">{t.body}</p>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link href={`/${locale}`} className="btn btn-primary">
                {t.home}
              </Link>
              <Link href={`/${locale}/explore`} className="link font-medium">
                {t.explore} <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}
