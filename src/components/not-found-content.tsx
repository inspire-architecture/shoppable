import Link from "next/link";
import { PillButton } from "@/components/ui/pill-button";
import { SectionLabel } from "@/components/ui/section-label";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

/**
 * The body of a 404 page: what happened, and the way back home or to Explore.
 * Where the address says nothing about the language (`also`), the same news
 * follows in the other languages, each with a link to its home page.
 */
export function NotFoundContent({ locale, also = [] }: { locale: Locale; also?: readonly Locale[] }) {
  const { notFound: t } = getDictionary(locale);

  return (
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
      {also.map((other) => {
        const copy = getDictionary(other).notFound;
        return (
          <p key={other} lang={other} className="t-small mt-12 max-w-prose-text text-muted">
            {copy.title}{" "}
            <Link href={`/${other}`} hrefLang={other} className="link">
              {copy.languageHome}
            </Link>
          </p>
        );
      })}
    </div>
  );
}
