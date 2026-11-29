import {
  type Design,
  designPieceCount,
  designTotal,
  lineTotal,
} from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";
import { ShopLink } from "./shop-link";

export function ShoppingList({
  design,
  locale,
}: {
  design: Design;
  locale: Locale;
}) {
  const { shoppingList: t, design: designText } = getDictionary(locale);
  const total = designTotal(design);

  return (
    <section
      aria-labelledby="shopping-list-title"
      className="rounded-xs border border-line bg-surface"
    >
      <div className="flex items-baseline justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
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
              className="border-b border-line px-5 py-5 sm:px-6"
            >
              <div className="flex items-start justify-between gap-4">
                <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span
                    className={
                      item.match === "exact" ? "badge badge-exact" : "badge"
                    }
                  >
                    {t.match[item.match]}
                  </span>
                  <span className="t-small text-muted">
                    {t.categories[item.category]}
                  </span>
                </p>
                <p className="shrink-0 text-right">
                  {linePrice !== null ? (
                    <span className="font-medium tabular-nums">
                      {formatPrice(linePrice, design.currency, locale)}
                    </span>
                  ) : (
                    <span className="t-small text-muted">{t.priceMissing}</span>
                  )}
                </p>
              </div>
              <p className="mt-2.5 leading-snug font-medium">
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
              <p className="mt-3">
                <ShopLink
                  item={item}
                  label={
                    item.retailer ? t.linkLabelAt(item.retailer) : t.linkLabel
                  }
                  unavailableLabel={t.linkComingSoon}
                />
              </p>
            </li>
          );
        })}
      </ul>

      <div className="px-5 py-5 sm:px-6">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-medium">{t.total}</p>
          <p
            data-testid="shopping-list-total"
            className="t-numeral text-[2rem] leading-none"
          >
            {total.complete ? null : (
              <span className="font-sans text-base text-muted">{t.from} </span>
            )}
            {formatPrice(total.amount, design.currency, locale)}
          </p>
        </div>
        {total.complete ? null : (
          <p className="t-small mt-2 text-muted">{t.incompleteNote}</p>
        )}
        {design.isExample ? (
          <p className="t-small mt-4 border-l-2 border-accent pl-3 text-muted">
            {t.exampleNote}
          </p>
        ) : null}
      </div>
    </section>
  );
}
