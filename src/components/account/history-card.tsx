import Image from "next/image";
import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { pictureSrc } from "@/designs/pictures";
import type { StoredDesign } from "@/designs/types";
import { designCurrency, designDate, designTitle, toolName } from "@/designs/view";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";

/**
 * A design of the user's history as a photo tile, like the cards of the
 * example gallery: the render fills the card, with the title, the tool and
 * the date, and the total set over a shade. A design whose pictures were not
 * kept is a plain surface tile that says so.
 */
export function HistoryCard({
  design,
  locale,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
}: {
  design: StoredDesign;
  locale: Locale;
  sizes?: string;
}) {
  const { account: t } = getDictionary(locale);
  const title = designTitle(design, locale);
  const hasPicture = design.stored && design.renderPath !== null;

  return (
    <Link
      href={`/${locale}/account/designs/${design.id}`}
      className={`group relative isolate block aspect-[4/3] overflow-hidden rounded-card border border-line bg-surface transition-colors duration-200 hover:border-line-strong ${
        hasPicture ? "" : "tile-missing"
      }`}
    >
      {hasPicture ? (
        <Image
          src={pictureSrc(design.id, "render")}
          alt={t.designs.renderAlt(title)}
          width={1600}
          height={1200}
          sizes={sizes}
          // The picture is the user's own: only their session may load it.
          unoptimized
          className="absolute inset-0 -z-10 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <Chip className="absolute top-4 left-4">{t.designs.noPicture}</Chip>
      )}
      <span className="photo-shade absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-5 pt-20 pb-5">
        <span className="min-w-0">
          <span className="t-h3 line-clamp-2 text-balance">{title}</span>
          <span className="t-small mt-1.5 block text-ink/80">
            {toolName(design, locale)} · {designDate(design, locale)}
          </span>
        </span>
        {design.total !== null ? (
          <span className="t-figure shrink-0 text-[1.25rem] leading-tight text-accent">
            {formatPrice(design.total, designCurrency(design), locale)}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
