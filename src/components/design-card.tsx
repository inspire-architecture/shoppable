import Image from "next/image";
import Link from "next/link";
import { type Design, designPieceCount, designTotal } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";
import { Chip } from "./ui/chip";

/**
 * A design as a photo tile: the render fills the card, with the title, the
 * metadata and the total set over a shade at the bottom.
 */
export function DesignCard({
  design,
  locale,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  fill = false,
}: {
  design: Design;
  locale: Locale;
  sizes?: string;
  /** Fill the height of the parent instead of keeping 4:3. */
  fill?: boolean;
}) {
  const { design: t, shoppingList } = getDictionary(locale);
  const total = designTotal(design);

  return (
    <Link
      href={`/${locale}/explore/${design.slug}`}
      className={`group relative isolate block overflow-hidden rounded-card border border-line bg-surface transition-colors duration-200 hover:border-line-strong ${
        fill ? "aspect-[4/3] lg:aspect-auto lg:h-full" : "aspect-[4/3]"
      }`}
    >
      <Image
        src={design.afterImage}
        alt={`${design.title}, ${t.afterAlt}`}
        width={1600}
        height={1200}
        sizes={sizes}
        className="absolute inset-0 -z-10 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />
      {design.isExample ? (
        <Chip tone="solid" className="absolute top-4 left-4">
          {t.exampleShort}
        </Chip>
      ) : null}
      <span className="photo-shade absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-5 pt-20 pb-5">
        <span className="min-w-0">
          <span className="t-h3 line-clamp-3 text-balance">{design.title}</span>
          <span className="t-small mt-1.5 block text-ink/80">
            {design.roomType} · {design.style} · {t.pieces(designPieceCount(design))}
          </span>
        </span>
        <span className="t-figure shrink-0 text-[1.25rem] leading-tight text-accent">
          {total.complete ? null : (
            <span className="t-small font-medium tracking-normal text-ink/80">
              {shoppingList.from}{" "}
            </span>
          )}
          {formatPrice(total.amount, design.currency, locale)}
        </span>
      </span>
    </Link>
  );
}
