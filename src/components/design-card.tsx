import Image from "next/image";
import Link from "next/link";
import { type Design, designPieceCount, designTotal } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { formatPrice } from "@/lib/format";

export function DesignCard({
  design,
  locale,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
}: {
  design: Design;
  locale: Locale;
  sizes?: string;
}) {
  const { design: t, shoppingList } = getDictionary(locale);
  const total = designTotal(design);

  return (
    <Link href={`/${locale}/explore/${design.slug}`} className="group block">
      <span className="relative block overflow-hidden rounded-xs bg-sunken">
        <Image
          src={design.afterImage}
          alt={`${design.title}, ${t.afterAlt}`}
          width={1600}
          height={1200}
          sizes={sizes}
          className="aspect-[4/3] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
        />
        {design.isExample ? (
          <span className="badge badge-on-photo absolute top-3 left-3">
            {t.exampleShort}
          </span>
        ) : null}
      </span>
      <span className="mt-4 flex items-baseline justify-between gap-4">
        <span className="t-h3 decoration-1 underline-offset-4 group-hover:underline">
          {design.title}
        </span>
        <span className="t-numeral shrink-0 text-[1.375rem] leading-tight">
          {total.complete ? null : (
            <span className="t-small font-sans text-muted">
              {shoppingList.from}{" "}
            </span>
          )}
          {formatPrice(total.amount, design.currency, locale)}
        </span>
      </span>
      <span className="t-small mt-1 block text-muted">
        {design.roomType} · {design.style} · {t.pieces(designPieceCount(design))}
      </span>
    </Link>
  );
}
