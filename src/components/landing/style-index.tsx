import Image from "next/image";
import Link from "next/link";
import { type Design, designPieceCount } from "@/content/designs";
import type { Locale } from "@/i18n/locales";

/**
 * The example designs as an editorial index: one numbered row per design,
 * with its style set large, the room and the number of pieces, and a picture
 * of the room. On wide screens the picture grows out of the row on hover.
 */
export function StyleIndex({
  designs,
  locale,
  piecesLabel,
}: {
  designs: readonly Design[];
  locale: Locale;
  /** "{count} pieces", with {count} replaced. */
  piecesLabel: string;
}) {
  return (
    <ol className="style-index">
      {designs.map((design, index) => (
        <li key={design.slug} className="style-row">
          <Link href={`/${locale}/explore/${design.slug}`} className="style-link group">
            <span className="style-number">{String(index + 1).padStart(2, "0")}/</span>
            <span className="style-name">{design.style}</span>
            <span className="style-meta">
              <span>{design.roomType}</span>
              <span>{piecesLabel.replace("{count}", String(designPieceCount(design)))}</span>
            </span>
            <span className="style-thumb">
              <Image
                src={design.afterImage}
                alt=""
                fill
                sizes="(min-width: 64rem) 22rem, 6rem"
                className="object-cover"
              />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
