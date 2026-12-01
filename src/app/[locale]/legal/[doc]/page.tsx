import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LegalDocument, sectionId } from "@/components/legal-document";
import { LegalDraftBanner } from "@/components/legal-draft-banner";
import { SectionLabel } from "@/components/ui/section-label";
import { getLegalDoc, isLegalDocSlug, legalDocSlugs } from "@/content/legal";
import { pageAlternates } from "@/i18n/alternates";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import { formatDate } from "@/lib/format";

type Props = { params: Promise<{ locale: string; doc: string }> };

/** A document with at least this many sections opens with a list of them. */
const CONTENTS_FROM = 8;

export function generateStaticParams() {
  return legalDocSlugs.map((doc) => ({ doc }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, doc } = await params;
  if (!isLocale(locale) || !isLegalDocSlug(doc)) {
    return {};
  }
  return { title: getLegalDoc(locale, doc).title, alternates: pageAlternates(locale, `/legal/${doc}`) };
}

export default async function LegalPage({ params }: Props) {
  const { locale, doc: slug } = await params;
  if (!isLocale(locale) || !isLegalDocSlug(slug)) {
    notFound();
  }
  const { legal, footer } = getDictionary(locale);
  const doc = getLegalDoc(locale, slug);

  return (
    <div className="container-page grid gap-x-8 gap-y-10 pt-12 pb-20 lg:grid-cols-12 lg:pt-20 lg:pb-32">
      <div className="lg:col-span-4">
        <div className="lg:sticky lg:top-28">
          <SectionLabel>{legal.label}</SectionLabel>
          <h1 className="t-title mt-5">{doc.title}</h1>
          <p className="t-small mt-5 text-muted">
            {legal.updated}{" "}
            <time dateTime={doc.updated}>{formatDate(doc.updated, locale)}</time>
          </p>
          <nav
            aria-label={legal.documents}
            className="mt-10 hidden border-t border-line pt-6 lg:block"
          >
            <ul className="t-small space-y-3">
              {legalDocSlugs.map((other) => (
                <li key={other}>
                  {other === slug ? (
                    <span aria-current="page" className="font-semibold text-ink">
                      {footer.legal[other]}
                    </span>
                  ) : (
                    <Link
                      href={`/${locale}/legal/${other}`}
                      className="text-muted transition-colors duration-200 hover:text-ink"
                    >
                      {footer.legal[other]}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <article className="grid gap-6 lg:col-span-8 lg:col-start-5">
        {doc.note ? (
          <p role="note" className="t-small rounded-panel border border-line px-5 py-4 text-muted lg:px-10">
            {doc.note}
          </p>
        ) : null}
        <LegalDraftBanner locale={locale} />
        {doc.sections.length >= CONTENTS_FROM ? (
          <nav
            aria-labelledby="legal-contents"
            className="rounded-panel border border-line px-6 py-5 lg:px-10"
          >
            <h2 id="legal-contents" className="t-label">
              {legal.contents}
            </h2>
            <ol className="legal-contents mt-4">
              {doc.sections.map((section) => (
                <li key={section.heading}>
                  <a href={`#${sectionId(section.heading)}`}>{section.heading}</a>
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <LegalDocument doc={doc} />
      </article>
    </div>
  );
}
