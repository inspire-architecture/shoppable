import Image from "next/image";
import {
  type Design,
  type DesignItem,
  designPieceCount,
  designTotal,
  lineTotal,
} from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";
import { exampleLinkId } from "@/lib/go-link";
import { productThumb } from "@/lib/product-thumbs";
import { ShopLink } from "./shop-link";
import { Chip } from "./ui/chip";

/**
 * An item of a user's own design may be a product of the demo catalogue,
 * which no retailer sells. It is then labelled illustrative and has no link.
 */
export type ShoppingListItem = DesignItem & {
  illustrative?: boolean;
  /**
   * The id the server knows this item's retailer link by, for an item of a
   * saved design. An example design's items get theirs from the design's slug.
   */
  linkId?: string | null;
};
export type ShoppingListDesign = Omit<Design, "items"> & { items: ShoppingListItem[] };

export function ShoppingList({
  design,
  locale,
}: {
  design: ShoppingListDesign;
  locale: Locale;
}) {
  const { shoppingList: t, design: designText } = getDictionary(locale);
  const total = designTotal(design);
  const anyIllustrative =
    !design.isExample && design.items.some((item) => item.illustrative === true);

  return (
    <section aria-labelledby="shopping-list-title" className="card">
      <div className="flex items-baseline justify-between gap-4 border-b border-line px-5 py-5 sm:px-6">
        <h2 id="shopping-list-title" className="t-h3">
          {t.title}
        </h2>
        <p className="t-small text-muted">
          {designText.pieces(designPieceCount(design))}
        </p>
      </div>

      <ul>
        {design.items.map((item, index) => {
          const several = item.quantity > 1;
          const linePrice = lineTotal(item);
          const illustrative = !design.isExample && item.illustrative === true;
          // Only the illustrative products of the demo catalogue have a packshot.
          const thumb = design.isExample || illustrative ? productThumb(item.name) : null;
          const details = [
            item.retailer ?? (design.isExample ? t.illustrative : null),
            item.widthCm !== null ? t.width(item.widthCm) : null,
            several && item.price !== null
              ? t.each(formatPrice(item.price, design.currency, locale))
              : null,
          ].filter((detail) => detail !== null);

          return (
            <li
              key={`${index}-${item.name}`}
              className="flex gap-4 border-b border-line px-5 py-5 sm:px-6"
            >
              {thumb ? (
                <Image
                  src={thumb}
                  alt=""
                  width={128}
                  height={128}
                  sizes="64px"
                  className="size-16 shrink-0 rounded-control object-cover"
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-4">
                  <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    {illustrative ? (
                      <Chip>{t.illustrativeShort}</Chip>
                    ) : (
                      <Chip tone={item.match === "exact" ? "accent" : "outline"}>
                        {t.match[item.match]}
                      </Chip>
                    )}
                    <span className="t-small text-muted">
                      {t.categories[item.category]}
                    </span>
                  </p>
                  <p className="shrink-0 text-right">
                    {linePrice !== null ? (
                      <span className="t-figure text-[1.0625rem]">
                        {formatPrice(linePrice, design.currency, locale)}
                      </span>
                    ) : (
                      <span className="t-small text-muted">{t.priceMissing}</span>
                    )}
                  </p>
                </div>
                <p className="mt-2.5 leading-snug font-semibold">
                  {item.name}
                  {several ? (
                    <>
                      {" "}
                      <span className="font-normal whitespace-nowrap text-muted">
                        {t.quantity(item.quantity)}
                      </span>
                    </>
                  ) : null}
                </p>
                {details.length > 0 ? (
                  <p className="t-small mt-1 text-muted">{details.join(" · ")}</p>
                ) : null}
                {illustrative && item.url === null ? null : (
                  <p className="mt-3">
                    <ShopLink
                      item={item}
                      linkId={
                        design.isExample
                          ? exampleLinkId(design.slug, index)
                          : (item.linkId ?? null)
                      }
                      label={
                        item.retailer ? t.linkLabelAt(item.retailer) : t.linkLabel
                      }
                      unavailableLabel={t.linkComingSoon}
                      adLabel={t.adLabel}
                    />
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="px-5 py-6 sm:px-6">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-semibold">{t.total}</p>
          <p
            data-testid="shopping-list-total"
            className="t-figure text-[2rem] leading-none text-accent"
          >
            {total.complete ? null : (
              <span className="text-base font-medium tracking-normal text-muted">
                {t.from}{" "}
              </span>
            )}
            {formatPrice(total.amount, design.currency, locale)}
          </p>
        </div>
        {total.complete ? null : (
          <p className="t-small mt-2 text-muted">{t.incompleteNote}</p>
        )}
        {design.isExample ? (
          <p className="t-small mt-5 rounded-control bg-raised px-4 py-3 text-muted">
            {t.exampleNote}
          </p>
        ) : null}
        {anyIllustrative ? (
          <p className="t-small mt-5 rounded-control bg-raised px-4 py-3 text-muted">
            {t.illustrativeNote}
          </p>
        ) : null}
      </div>
    </section>
  );
}
