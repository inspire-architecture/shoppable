import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LegalDraftBanner } from "@/components/legal-draft-banner";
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
    <div className="container-page grid gap-x-8 gap-y-10 pt-10 pb-20 lg:grid-cols-12 lg:pt-16 lg:pb-32">
      <div className="lg:col-span-4">
        <div className="lg:sticky lg:top-8">
          <p className="t-eyebrow">{legal.eyebrow}</p>
          <h1 className="t-title mt-4">{doc.title}</h1>
          <p className="t-small mt-5 text-muted">
            {legal.updated}{" "}
            <time dateTime={doc.updated}>{formatDate(doc.updated, locale)}</time>
          </p>
          <nav
            aria-label={legal.documents}
            className="mt-8 hidden border-t border-line pt-6 lg:block"
          >
            <ul className="t-small space-y-2">
              {legalDocSlugs.map((other) => (
                <li key={other}>
                  {other === slug ? (
                    <span aria-current="page" className="font-semibold">
                      {footer.legal[other]}
                    </span>
                  ) : (
                    <Link
                      href={`/${locale}/legal/${other}`}
                      className="text-muted hover:text-ink hover:underline"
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
        <div className="mt-10 first:mt-0">
          {doc.sections.map((section) => (
            <section
              key={section.heading}
              className="border-t border-line py-8 first:border-t-0 first:pt-0 last:pb-0"
            >
              <h2 className="t-h3">{section.heading}</h2>
              <div className="mt-3 max-w-prose-text space-y-3">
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
