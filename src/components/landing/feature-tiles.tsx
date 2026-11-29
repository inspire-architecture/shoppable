import Image from "next/image";
import type { CSSProperties } from "react";
import { demoBudget } from "@/components/demo/demo-script";
import { CountUp } from "@/components/motion/count-up";
import { PlayInView } from "@/components/motion/play-in-view";
import { Reveal } from "@/components/motion/reveal";
import { Chip } from "@/components/ui/chip";
import { EmphasisText } from "@/components/ui/emphasis";
import { CheckIcon } from "@/components/ui/icons";
import { SectionLabel } from "@/components/ui/section-label";
import { type Design, type DesignItem, designTotal, lineTotal } from "@/content/designs";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";
import { productThumb } from "@/lib/product-thumbs";

type Props = {
  locale: Locale;
  dictionary: Dictionary;
  /** The example designs the illustrations are made from. */
  designs: readonly Design[];
};

function vars(values: Record<`--${string}`, string | number>): CSSProperties {
  return values as CSSProperties;
}

/** The first large piece with a known width and a packshot. */
function findPiece(designs: readonly Design[]): { item: DesignItem; thumb: string } | null {
  for (const design of designs) {
    for (const item of design.items) {
      const thumb = productThumb(item.name);
      if (thumb && item.widthCm !== null && item.widthCm >= 150) {
        return { item, thumb };
      }
    }
  }
  return null;
}

/** Another piece of the same category, to stand for a "similar" match. */
function findSimilar(designs: readonly Design[], piece: DesignItem): string | null {
  for (const design of designs) {
    for (const item of design.items) {
      const thumb = productThumb(item.name);
      if (thumb && item.category === piece.category && item.name !== piece.name) {
        return thumb;
      }
    }
  }
  return null;
}

/**
 * Three tall tiles for the three things a shopping list will tell: exact or
 * similar, whether a piece fits, and what the room costs. Each has a small
 * looping illustration built from an example design; without motion the
 * illustration is a still.
 */
export function FeatureTiles({ locale, dictionary, designs }: Props) {
  const { features } = dictionary.landing;
  const { shoppingList } = dictionary;
  const piece = findPiece(designs);
  const similarThumb = piece ? findSimilar(designs, piece.item) : null;
  const budgetDesign = designs.find((design) => design.items.length >= 3) ?? designs[0];

  const tiles = [
    {
      key: "match",
      text: features.tiles.match,
      illustration: piece ? (
        <div className="ill-match">
          <div className="ill-match-card ill-match-a">
            <Image src={piece.thumb} alt="" width={320} height={320} sizes="160px" />
            <Chip tone="accent">{shoppingList.match.exact}</Chip>
            <p>{features.exactCaption}</p>
          </div>
          {similarThumb ? (
            <div className="ill-match-card ill-match-b">
              <Image src={similarThumb} alt="" width={320} height={320} sizes="160px" />
              <Chip>{shoppingList.match.similar}</Chip>
              <p>{features.similarCaption}</p>
            </div>
          ) : null}
        </div>
      ) : null,
    },
    {
      key: "fit",
      text: features.tiles.fit,
      illustration: piece ? <FitIllustration piece={piece} dictionary={dictionary} /> : null,
    },
    {
      key: "budget",
      text: features.tiles.budget,
      illustration: budgetDesign ? (
        <BudgetIllustration design={budgetDesign} locale={locale} dictionary={dictionary} />
      ) : null,
    },
  ];

  return (
    <>
      <ul className="mt-12 grid gap-4 lg:mt-16 lg:grid-cols-3 lg:gap-6">
        {tiles.map((tile, index) => (
          <Reveal as="li" key={tile.key} delay={index * 0.08} className="tile">
            <PlayInView className="tile-stage">
              <div aria-hidden="true" className="tile-stage-inner">
                {tile.illustration}
              </div>
            </PlayInView>
            <div className="tile-text">
              <SectionLabel>{tile.text.label}</SectionLabel>
              <h3 className="t-h3 mt-3 text-[1.5rem] lg:text-[1.75rem]">
                <EmphasisText text={tile.text.title} />
              </h3>
              <p className="mt-3 text-muted">{tile.text.body}</p>
            </div>
          </Reveal>
        ))}
      </ul>
      <p className="t-small mt-6 text-faint">{features.note}</p>
    </>
  );
}

/** A ruler measures a piece against a wall, and a tick says that it fits. */
function FitIllustration({
  piece,
  dictionary,
}: {
  piece: { item: DesignItem; thumb: string };
  dictionary: Dictionary;
}) {
  const { features } = dictionary.landing;
  const width = piece.item.widthCm ?? 0;
  // An illustrative wall: the piece and a little over a metre.
  const wall = Math.ceil((width + 110) / 10) * 10;
  const cm = (value: number) => features.cm.replace("{cm}", String(value));

  return (
    <div className="ill-fit" style={vars({ "--share": width / wall })}>
      <p className="ill-fit-label">
        <span>{features.wall}</span>
        <span className="t-figure">{cm(wall)}</span>
      </p>
      <div className="ill-fit-wall" />
      <div className="ill-fit-floor">
        <div className="ill-fit-piece">
          <Image src={piece.thumb} alt="" width={320} height={320} sizes="200px" />
        </div>
        <div className="ill-fit-spare" />
      </div>
      <div className="ill-fit-ruler">
        <span className="ill-fit-measure" />
      </div>
      <p className="ill-fit-label ill-fit-result">
        <span>{dictionary.shoppingList.categories[piece.item.category]}</span>
        <span className="t-figure">{cm(width)}</span>
      </p>
      <p className="ill-fit-tick">
        <span className="chip chip-solid">
          <CheckIcon width={14} height={14} />
          {features.fits.replace("{cm}", String(wall - width))}
        </span>
      </p>
    </div>
  );
}

/** Prices add up line by line while a meter fills to just under the budget. */
function BudgetIllustration({
  design,
  locale,
  dictionary,
}: {
  design: Design;
  locale: Locale;
  dictionary: Dictionary;
}) {
  const { features } = dictionary.landing;
  const { shoppingList } = dictionary;
  const price = (amount: number) => formatPrice(amount, design.currency, locale);
  const total = designTotal(design).amount;
  const budget = demoBudget(total);
  const items = design.items.filter((item) => item.price !== null).slice(0, 4);

  // The share of the budget used after each line, for the meter.
  const sums = items.reduce<number[]>(
    (running, item) => [...running, (running.at(-1) ?? 0) + (lineTotal(item) ?? 0)],
    [],
  );
  const sum = sums.at(-1) ?? 0;
  const shareVars: Record<`--${string}`, number> = {};
  for (let index = 0; index < 4; index += 1) {
    const upTo = sums[Math.min(index, sums.length - 1)] ?? 0;
    shareVars[`--f${index + 1}`] = Math.min(1, upTo / budget);
  }

  return (
    <div className="ill-budget" style={vars(shareVars)}>
      <ul className="ill-budget-lines">
        {items.map((item, index) => (
          <li key={`${index}-${item.name}`} style={vars({ "--i": index })}>
            <span>
              {shoppingList.categories[item.category]}
              {item.quantity > 1 ? (
                <span className="text-faint"> {shoppingList.quantity(item.quantity)}</span>
              ) : null}
            </span>
            <span className="t-figure">{price(lineTotal(item) ?? 0)}</span>
          </li>
        ))}
      </ul>
      <div className="ill-budget-meter">
        <span className="ill-budget-fill" />
      </div>
      <p className="ill-budget-total">
        <CountUp
          value={sum}
          currency={design.currency}
          locale={locale}
          className="t-figure text-accent"
          delay={0.3}
        />
        <span>{features.budgetOf.replace("{budget}", price(budget))}</span>
      </p>
    </div>
  );
}
