import { ProductDemo } from "@/components/demo/product-demo";
import { EmphasisText } from "@/components/ui/emphasis";
import { PillButton } from "@/components/ui/pill-button";
import type { Design } from "@/content/designs";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { designThumbs } from "@/lib/product-thumbs";

/**
 * The top of the landing page: what the product is, that it is still being
 * built, one call to action, and the animated demo in its frame. The text
 * and the buttons are plain HTML above the demo, so they paint first.
 */
export function Hero({
  locale,
  dictionary,
  design,
}: {
  locale: Locale;
  dictionary: Dictionary;
  /** The example design the demo is made from; no demo without one. */
  design: Design | undefined;
}) {
  const { hero } = dictionary.landing;

  return (
    <section className="container-page pt-10 pb-20 sm:pt-14 lg:pt-16 lg:pb-28">
      <div className="mx-auto flex max-w-[62rem] flex-col items-center text-center">
        <p className="chip chip-quiet gap-2.5">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
          <span className="t-label text-muted">{hero.label}</span>
        </p>
        <h1 className="t-display mt-6">
          <EmphasisText text={hero.title} />
        </h1>
        <p className="t-lead mt-6 max-w-[40rem] text-balance">{hero.promise}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <PillButton href={`/${locale}/explore`} arrow>
            {hero.cta}
          </PillButton>
          <PillButton href="#how-it-works" variant="ghost">
            {hero.secondary}
          </PillButton>
        </div>
      </div>

      {design ? (
        <div className="mx-auto mt-12 max-w-[76rem] lg:mt-14">
          <ProductDemo
            design={design}
            locale={locale}
            labels={dictionary.demo}
            thumbs={designThumbs(design)}
          />
        </div>
      ) : null}
    </section>
  );
}
