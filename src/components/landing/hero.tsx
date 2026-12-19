import Image from "next/image";
import Link from "next/link";
import { ProductDemo } from "@/components/demo/product-demo";
import { EmphasisText } from "@/components/ui/emphasis";
import { PillButton } from "@/components/ui/pill-button";
import type { Design } from "@/content/designs";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { designThumbs } from "@/lib/product-thumbs";

// The two example rooms shown as photo tiles in the bento, after the hero render.
const TILE_ROOMS = ["dining-room-makeover", "box-room-home-office"];

/**
 * The top of the landing page, in the editorial layout: the title, what the
 * product is and one call to action, then a bento of the example render, two
 * example rooms and three colour tiles with what the tool will do. The render
 * is labelled as an example made with AI. The animated demo follows.
 */
export function Hero({
  locale,
  dictionary,
  design,
  rooms,
}: {
  locale: Locale;
  dictionary: Dictionary;
  /** The example design the demo is made from; no demo without one. */
  design: Design | undefined;
  /** Every example design: counted in a tile, two of them shown as photos. */
  rooms: readonly Design[];
}) {
  const { hero } = dictionary.landing;
  const { bento } = hero;
  const tiles = TILE_ROOMS.map((slug) => rooms.find((room) => room.slug === slug)).filter(
    (room): room is Design => room !== undefined,
  );

  return (
    <section className="pb-20 lg:pb-28">
      <div data-testid="hero-stage" className="container-page pt-8 sm:pt-12 lg:pt-14">
        <div className="hero-head">
          <div className="hero-meta">
            <p className="chip gap-2.5">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-pop-orange" />
              <span>{hero.label}</span>
            </p>
          </div>
          <h1 className="t-display hero-title">
            <EmphasisText text={hero.title} />
          </h1>
          <div className="hero-side">
            <p className="t-lead text-balance">{hero.promise}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <PillButton href={`/${locale}/explore`} arrow>
                {hero.cta}
              </PillButton>
              <PillButton href="#how-it-works" variant="ghost">
                {hero.secondary}
              </PillButton>
            </div>
          </div>
        </div>

        <div className="hero-bento" aria-label={bento.label} role="group">
          <figure className="bento-tile bento-photo bento-main">
            <Image
              src="/landing/hero.jpg"
              alt={hero.photoAlt}
              fill
              preload
              sizes="(min-width: 64rem) 50vw, 100vw"
              quality={80}
              className="object-cover"
            />
            <figcaption className="on-photo bento-note">{hero.photoNote}</figcaption>
          </figure>

          <div data-testid="hero-stat" className="bento-tile bento-lilac bento-stat">
            <span className="bento-figure">{rooms.length}</span>
            <span className="bento-body">{bento.roomsStat}</span>
          </div>

          {tiles.map((room, index) => (
            <Link
              key={room.slug}
              href={`/${locale}/explore/${room.slug}`}
              className={`bento-tile bento-photo group ${index === 0 ? "bento-wide" : "bento-small"}`}
            >
              <Image
                src={room.afterImage}
                alt={room.title}
                fill
                sizes="(min-width: 64rem) 25vw, 50vw"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
              />
              <span className="on-photo bento-tag">{room.style}</span>
            </Link>
          ))}

          <div className="bento-tile bento-orange">
            <span aria-hidden="true" className="bento-eye" />
            <span className="bento-title">{bento.labelsTitle}</span>
            <span className="bento-body">{bento.labelsBody}</span>
          </div>

          <div className="bento-tile bento-ink">
            <span aria-hidden="true" className="bento-rings" />
            <span className="bento-title">{bento.budgetTitle}</span>
            <span className="bento-body">{bento.budgetBody}</span>
          </div>
        </div>
      </div>

      {design ? (
        <div className="container-page">
          <div className="mx-auto mt-16 max-w-[76rem] lg:mt-24">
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
