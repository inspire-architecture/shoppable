import Image from "next/image";
import { ProductDemo } from "@/components/demo/product-demo";
import { EmphasisText } from "@/components/ui/emphasis";
import { PillButton } from "@/components/ui/pill-button";
import type { Design } from "@/content/designs";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { designThumbs } from "@/lib/product-thumbs";

/**
 * The top of the landing page: a full-width example render with what the
 * product is, that it is still being built and one call to action set over
 * it, then the animated demo in its frame. The photo is labelled as an
 * example made with AI, so no one takes it for a real room or real products.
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
    <section className="pb-20 lg:pb-28">
      <div data-testid="hero-stage" className="hero-stage">
        <Image
          src="/landing/hero.jpg"
          alt={hero.photoAlt}
          fill
          preload
          sizes="100vw"
          quality={80}
          className="hero-photo"
        />
        <div aria-hidden="true" className="hero-shade" />
        <div className="container-page hero-copy">
          <div className="max-w-[46rem]">
            <p className="chip hero-chip gap-2.5">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
              <span className="t-label">{hero.label}</span>
            </p>
            <h1 className="t-display mt-6">
              <EmphasisText text={hero.title} />
            </h1>
            <p className="t-lead hero-lead mt-6 max-w-[38rem] text-balance">{hero.promise}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <PillButton href={`/${locale}/explore`} arrow>
                {hero.cta}
              </PillButton>
              <PillButton href="#how-it-works" variant="ghost" className="hero-ghost">
                {hero.secondary}
              </PillButton>
            </div>
          </div>
          <p className="hero-note">{hero.photoNote}</p>
        </div>
      </div>

      {design ? (
        <div className="container-page">
          <div className="mx-auto mt-14 max-w-[76rem] lg:mt-20">
            <ProductDemo
              design={design}
              locale={locale}
              labels={dictionary.demo}
              thumbs={designThumbs(design)}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
