import Link from "next/link";
import { notFound } from "next/navigation";
import { BeforeAfter } from "@/components/before-after";
import { DesignCard } from "@/components/design-card";
import {
  type Design,
  designTotal,
  getAllDesigns,
  lineTotal,
} from "@/content/designs";
import { type Dictionary, getDictionary } from "@/i18n/get-dictionary";
import { isLocale, type Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";

const CALLOUTS = ["A", "B", "C"] as const;

export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const dictionary = getDictionary(locale);
  const { landing } = dictionary;
  const designs = getAllDesigns();
  const heroDesign = designs.at(0);
  const explore = `/${locale}/explore`;

  return (
    <>
      {/* Hero */}
      <section className="container-page pt-10 pb-16 lg:pt-16 lg:pb-28">
        <div className="grid gap-x-8 gap-y-8 lg:grid-cols-12 lg:gap-y-12">
          <div className="lg:col-span-10">
            <p className="t-eyebrow">{landing.hero.eyebrow}</p>
            <h1 className="t-display mt-5">{landing.hero.title}</h1>
          </div>

          {heroDesign ? (
            <figure className="lg:col-span-7 lg:col-start-6 lg:row-start-2">
              <BeforeAfter
                before={heroDesign.beforeImage}
                after={heroDesign.afterImage}
                alt={{
                  before: `${heroDesign.title}, ${dictionary.design.beforeAlt}`,
                  after: `${heroDesign.title}, ${dictionary.design.afterAlt}`,
                }}
                labels={{
                  before: dictionary.design.before,
                  after: dictionary.design.after,
                  slider: dictionary.design.slider,
                }}
                sizes="(min-width: 1024px) 56vw, 100vw"
                priority
              />
              <figcaption className="t-small mt-3 text-muted">
                {landing.hero.captionPrefix}:{" "}
                <Link
                  href={`${explore}/${heroDesign.slug}`}
                  className="link"
                >
                  {heroDesign.title}
                </Link>
                . {dictionary.design.sliderHint}
              </figcaption>
            </figure>
          ) : null}

          <div className="lg:col-span-4 lg:col-start-1 lg:row-start-2">
            <p className="t-lead max-w-prose-text">{landing.hero.promise}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link href={explore} className="btn btn-primary">
                {landing.hero.cta}
              </Link>
              <a href="#how-it-works" className="link font-medium">
                {landing.hero.secondary}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        aria-labelledby="how-it-works-title"
        className="border-t border-line"
      >
        <div className="container-page section grid gap-x-8 gap-y-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="t-eyebrow">{landing.howItWorks.eyebrow}</p>
            <h2 id="how-it-works-title" className="t-h2 mt-4">
              {landing.howItWorks.title}
            </h2>
            <p className="mt-5 max-w-prose-text text-muted">
              {landing.howItWorks.intro}
            </p>
          </div>
          <ol className="lg:col-span-7 lg:col-start-6">
            {landing.howItWorks.steps.map((step, index) => (
              <li
                key={step.title}
                className="grid grid-cols-[2.75rem_1fr] gap-x-4 border-t border-line py-7 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[5rem_1fr] sm:gap-x-6 lg:py-9"
              >
                <span
                  aria-hidden="true"
                  className="t-numeral text-[2.75rem] leading-[0.9] text-accent-ink sm:text-[4rem]"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="t-h3">{step.title}</h3>
                  <p className="mt-2 max-w-prose-text text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* What makes it different */}
      <section aria-labelledby="different-title" className="bg-sunken">
        <div className="container-page section">
          <div className="max-w-[46rem]">
            <p className="t-eyebrow">{landing.different.eyebrow}</p>
            <h2 id="different-title" className="t-h2 mt-4">
              {landing.different.title}
            </h2>
            <p className="t-lead mt-5 max-w-prose-text">{landing.different.intro}</p>
          </div>

          <div className="mt-12 grid gap-x-8 gap-y-12 lg:mt-16 lg:grid-cols-12">
            {heroDesign ? (
              <ListSpecimen
                design={heroDesign}
                dictionary={dictionary}
                locale={locale}
                className="lg:col-span-6"
              />
            ) : null}
            <ol className="lg:col-span-5 lg:col-start-8">
              {landing.different.points.map((point, index) => (
                <li
                  key={point.title}
                  className="border-t border-line py-6 first:border-t-0 first:pt-0 last:pb-0"
                >
                  <h3 className="t-h3 flex items-start gap-3">
                    <span aria-hidden="true" className="callout mt-[0.2em]">
                      {CALLOUTS[index]}
                    </span>
                    {point.title}
                  </h3>
                  <p className="mt-2 max-w-prose-text text-muted sm:pl-[2.125rem]">
                    {point.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Example designs */}
      <section aria-labelledby="examples-title">
        <div className="container-page section">
          <div className="grid gap-x-8 gap-y-5 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="t-eyebrow">{landing.examples.eyebrow}</p>
              <h2 id="examples-title" className="t-h2 mt-4">
                {landing.examples.title}
              </h2>
              <p className="mt-5 max-w-prose-text text-muted">
                {landing.examples.intro}
              </p>
            </div>
            <p className="lg:col-span-4 lg:col-start-9 lg:text-right">
              <Link href={explore} className="link font-medium">
                {landing.examples.all} <span aria-hidden="true">→</span>
              </Link>
            </p>
          </div>
          <ul className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-x-8 gap-y-12 lg:mt-14">
            {designs.map((design) => (
              <li key={design.slug}>
                <DesignCard design={design} locale={locale} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Questions */}
      <section
        id="questions"
        aria-labelledby="questions-title"
        className="border-t border-line"
      >
        <div className="container-page section grid gap-x-8 gap-y-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="t-eyebrow">{landing.faq.eyebrow}</p>
            <h2 id="questions-title" className="t-h2 mt-4">
              {landing.faq.title}
            </h2>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            {landing.faq.items.map((item) => (
              <div
                key={item.question}
                className="border-t border-line py-7 first:border-t-0 first:pt-0 last:pb-0"
              >
                <h3 className="t-h3">{item.question}</h3>
                <p className="mt-2 max-w-prose-text text-muted">
                  {item.answer}
                  {item.legalLink ? (
                    <>
                      {" "}
                      <Link
                        href={`/${locale}/legal/${item.legalLink}`}
                        className="link whitespace-nowrap"
                      >
                        {dictionary.footer.legal[item.legalLink]}
                      </Link>
                    </>
                  ) : null}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing call to action */}
      <section aria-labelledby="closing-title" className="bg-band text-on-band">
        <div className="container-page grid gap-x-8 gap-y-8 py-16 lg:grid-cols-12 lg:items-end lg:py-24">
          <div className="lg:col-span-8">
            <h2 id="closing-title" className="t-h2">
              {landing.closing.title}
            </h2>
            <p className="t-lead mt-4 max-w-prose-text text-on-band-muted">
              {landing.closing.body}
            </p>
          </div>
          <p className="lg:col-span-4 lg:text-right">
            <Link href={explore} className="btn btn-on-band">
              {landing.closing.cta}
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}

/** A short excerpt of a real shopping list, annotated with callouts A to C. */
function ListSpecimen({
  design,
  dictionary,
  locale,
  className,
}: {
  design: Design;
  dictionary: Dictionary;
  locale: Locale;
  className?: string;
}) {
  const { shoppingList, landing } = dictionary;
  const shown: Design = { ...design, items: design.items.slice(0, 4) };
  const total = designTotal(shown);
  const firstWithWidth = shown.items.findIndex((item) => item.widthCm !== null);

  return (
    <figure className={className}>
      <div className="rounded-xs border border-line bg-surface">
        <p className="t-eyebrow border-b border-line px-5 py-3.5 sm:px-6">
          {landing.different.specimenLabel}
        </p>
        <ul>
          {shown.items.map((item, index) => {
            const linePrice = lineTotal(item);

            return (
              <li
                key={item.name}
                className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2">
                    <span
                      className={
                        item.match === "exact" ? "badge badge-exact" : "badge"
                      }
                    >
                      {shoppingList.match[item.match]}
                    </span>
                    {index === 0 ? (
                      <span aria-hidden="true" className="callout">
                        {CALLOUTS[0]}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-2 leading-snug font-medium">
                    {item.name}
                    {item.quantity > 1 ? (
                      <>
                        {" "}
                        <span className="font-normal whitespace-nowrap text-muted">
                          {shoppingList.quantity(item.quantity)}
                        </span>
                      </>
                    ) : null}
                  </p>
                  <p className="t-small mt-1 flex flex-wrap items-center gap-x-2 text-muted">
                    <span>
                      {shoppingList.categories[item.category]}
                      {item.widthCm !== null
                        ? ` · ${shoppingList.width(item.widthCm)}`
                        : ""}
                    </span>
                    {index === firstWithWidth ? (
                      <span aria-hidden="true" className="callout">
                        {CALLOUTS[1]}
                      </span>
                    ) : null}
                  </p>
                </div>
                <p className="shrink-0 text-right font-medium tabular-nums">
                  {linePrice !== null ? (
                    formatPrice(linePrice, design.currency, locale)
                  ) : (
                    <span className="t-small font-normal text-muted">
                      {shoppingList.priceMissing}
                    </span>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
        <p className="flex items-baseline justify-between gap-4 px-5 py-4 sm:px-6">
          <span className="flex items-center gap-2 font-medium">
            {shoppingList.total}
            <span aria-hidden="true" className="callout">
              {CALLOUTS[2]}
            </span>
          </span>
          <span className="t-numeral text-[1.75rem] leading-none">
            {total.complete ? "" : `${shoppingList.from} `}
            {formatPrice(total.amount, design.currency, locale)}
          </span>
        </p>
      </div>
      <figcaption className="t-small mt-3 text-muted">
        {landing.different.specimenCaption}
      </figcaption>
    </figure>
  );
}
