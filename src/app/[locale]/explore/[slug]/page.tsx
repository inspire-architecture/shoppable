import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BeforeAfter } from "@/components/before-after";
import { DesignCard } from "@/components/design-card";
import { ShoppingList } from "@/components/shopping-list";
import { Chip } from "@/components/ui/chip";
import { EmphasisText } from "@/components/ui/emphasis";
import { PillButton } from "@/components/ui/pill-button";
import { getAllDesigns, getDesign, localizeDesign } from "@/content/designs";
import { pageAlternates } from "@/i18n/alternates";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = { params: Promise<{ locale: string; slug: string }> };

export function generateStaticParams() {
  return getAllDesigns().map((design) => ({ slug: design.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const found = getDesign(slug);
  if (!isLocale(locale) || !found) {
    return {};
  }
  const design = localizeDesign(found, locale);
  const { design: t } = getDictionary(locale);
  return {
    title: design.title,
    description: t.description(design.title, design.roomType, design.style),
    alternates: pageAlternates(locale, `/explore/${design.slug}`),
  };
}

export default async function DesignPage({ params }: Props) {
  const { locale, slug } = await params;
  const found = getDesign(slug);
  if (!isLocale(locale) || !found) {
    notFound();
  }
  const design = localizeDesign(found, locale);
  const dictionary = getDictionary(locale);
  const { design: t } = dictionary;
  const explore = `/${locale}/explore`;
  const others = getAllDesigns()
    .filter((other) => other.slug !== design.slug)
    .map((other) => localizeDesign(other, locale))
    .slice(0, 3);

  return (
    <>
      <div className="container-page pt-8 pb-20 lg:pt-12 lg:pb-28">
        <nav aria-label={t.breadcrumb} className="t-small text-muted">
          <ol className="flex flex-wrap items-center gap-x-2.5">
            <li>
              <Link href={explore} className="transition-colors duration-200 hover:text-ink">
                {dictionary.explore.title}
              </Link>
            </li>
            <li aria-hidden="true" className="text-faint">
              /
            </li>
            <li aria-current="page" className="text-ink">
              {design.title}
            </li>
          </ol>
        </nav>

        <header className="mt-8 grid gap-x-8 gap-y-8 lg:mt-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            {design.isExample ? <Chip tone="solid">{t.exampleLabel}</Chip> : null}
            <h1 className="t-title mt-5">{design.title}</h1>
          </div>
          <dl className="t-small flex flex-wrap gap-x-10 gap-y-4 lg:col-span-4 lg:justify-end">
            <div>
              <dt className="t-label">{t.meta.room}</dt>
              <dd className="mt-1.5 font-semibold">{design.roomType}</dd>
            </div>
            <div>
              <dt className="t-label">{t.meta.style}</dt>
              <dd className="mt-1.5 font-semibold">{design.style}</dd>
            </div>
            <div>
              <dt className="t-label">{t.meta.market}</dt>
              <dd className="mt-1.5 font-semibold">
                {dictionary.countries[design.country]} ({design.currency})
              </dd>
            </div>
          </dl>
        </header>

        <div className="mt-10 grid gap-x-6 gap-y-6 lg:mt-12 lg:grid-cols-12 lg:items-start">
          <figure className="card p-2 lg:sticky lg:top-24 lg:col-span-7">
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
            <figcaption className="t-small px-3 pt-3 pb-2 text-faint">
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
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
              <h2 id="more-title" className="t-h2">
                <EmphasisText text={t.moreHeading} />
              </h2>
              <PillButton href={explore} variant="ghost" arrow>
                {t.all}
              </PillButton>
            </div>
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3 lg:gap-6">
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
