import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LegalDraftBanner } from "@/components/legal-draft-banner";
import { SectionLabel } from "@/components/ui/section-label";
import { getLegalDoc, isLegalDocSlug, legalDocSlugs } from "@/content/legal";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import { formatDate } from "@/lib/format";

type Props = { params: Promise<{ locale: string; doc: string }> };

export function generateStaticParams() {
  return legalDocSlugs.map((doc) => ({ doc }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, doc } = await params;
  if (!isLocale(locale) || !isLegalDocSlug(doc)) {
    return {};
  }
  return { title: getLegalDoc(locale, doc).title };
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

      <article className="lg:col-span-7 lg:col-start-6">
        <LegalDraftBanner locale={locale} />
        <div className="card mt-6 px-6 py-2 first:mt-0 lg:px-10 lg:py-4">
          {doc.sections.map((section) => (
            <section
              key={section.heading}
              className="border-t border-line py-8 first:border-t-0"
            >
              <h2 className="t-h3">{section.heading}</h2>
              <div className="mt-4 max-w-prose-text space-y-3 text-muted">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
