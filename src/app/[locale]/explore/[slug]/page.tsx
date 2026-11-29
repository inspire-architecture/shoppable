import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BeforeAfter } from "@/components/before-after";
import { DesignCard } from "@/components/design-card";
import { ShoppingList } from "@/components/shopping-list";
import { getAllDesigns, getDesign } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = { params: Promise<{ locale: string; slug: string }> };

export function generateStaticParams() {
  return getAllDesigns().map((design) => ({ slug: design.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const design = getDesign(slug);
  if (!isLocale(locale) || !design) {
    return {};
  }
  const { design: t } = getDictionary(locale);
  return {
    title: design.title,
    description: t.description(design.title, design.roomType, design.style),
  };
}

export default async function DesignPage({ params }: Props) {
  const { locale, slug } = await params;
  const design = getDesign(slug);
  if (!isLocale(locale) || !design) {
    notFound();
  }
  const dictionary = getDictionary(locale);
  const { design: t } = dictionary;
  const explore = `/${locale}/explore`;
  const others = getAllDesigns()
    .filter((other) => other.slug !== design.slug)
    .slice(0, 3);

  return (
    <>
      <div className="container-page pt-6 pb-20 lg:pt-8 lg:pb-28">
        <nav aria-label={t.breadcrumb} className="t-small text-muted">
          <ol className="flex flex-wrap items-center gap-x-2">
            <li>
              <Link href={explore} className="hover:text-ink hover:underline">
                {dictionary.explore.title}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink">
              {design.title}
            </li>
          </ol>
        </nav>

        <header className="mt-8 grid gap-x-8 gap-y-6 lg:mt-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            {design.isExample ? (
              <p className="t-eyebrow">{t.exampleLabel}</p>
            ) : null}
            <h1 className="t-title mt-4">{design.title}</h1>
          </div>
          <dl className="t-small flex flex-wrap gap-x-8 gap-y-3 lg:col-span-5">
            <div>
              <dt className="text-muted">{t.meta.room}</dt>
              <dd className="font-medium">{design.roomType}</dd>
            </div>
            <div>
              <dt className="text-muted">{t.meta.style}</dt>
              <dd className="font-medium">{design.style}</dd>
            </div>
            <div>
              <dt className="text-muted">{t.meta.market}</dt>
              <dd className="font-medium">
                {dictionary.countries[design.country]} ({design.currency})
              </dd>
            </div>
          </dl>
        </header>

        <div className="mt-8 grid gap-x-8 gap-y-10 lg:mt-10 lg:grid-cols-12 lg:items-start">
          <figure className="lg:sticky lg:top-8 lg:col-span-7">
            <BeforeAfter
              before={design.beforeImage}
              after={design.afterImage}
              alt={{
                before: `${design.title}, ${t.beforeAlt}`,
                after: `${design.title}, ${t.afterAlt}`,
              }}
              labels={{ before: t.before, after: t.after, slider: t.slider }}
              sizes="(min-width: 1024px) 56vw, 100vw"
              priority
            />
            <figcaption className="t-small mt-3 text-muted">
              {design.isExample ? `${t.exampleLabel}. ` : null}
              {t.sliderHint}
            </figcaption>
          </figure>
          <div className="lg:col-span-5">
            <ShoppingList design={design} locale={locale} />
          </div>
        </div>
      </div>

      {others.length > 0 ? (
        <section aria-labelledby="more-title" className="border-t border-line">
          <div className="container-page section">
            <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
              <h2 id="more-title" className="t-h2">
                {t.more}
              </h2>
              <Link href={explore} className="link font-medium">
                {t.all} <span aria-hidden="true">→</span>
              </Link>
            </div>
            <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((other) => (
                <li key={other.slug}>
                  <DesignCard design={other} locale={locale} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </>
  );
}
