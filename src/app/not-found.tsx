import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { PillButton } from "@/components/ui/pill-button";
import { SectionLabel } from "@/components/ui/section-label";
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
        <div className="container-page flex flex-col items-center py-24 text-center lg:py-40">
          <SectionLabel>{t.label}</SectionLabel>
          <h1 className="t-display mt-6">{t.title}</h1>
          <p className="t-lead mt-6 max-w-prose-text">{t.body}</p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <PillButton href={`/${locale}`}>{t.home}</PillButton>
            <PillButton href={`/${locale}/explore`} variant="ghost" arrow>
              {t.explore}
            </PillButton>
          </div>
        </div>
      </main>
      <SiteFooter locale={locale} />
    </>
  );
}
