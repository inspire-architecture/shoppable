import { siteConfig } from "@/config/site";
import type { DesignItem } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import { goPath } from "@/lib/go-link";
import { ArrowUpRightIcon } from "./ui/icons";

/**
 * The outbound link to a retailer's product page. Retailer links are affiliate
 * links, so they always carry rel="sponsored nofollow noopener" and open in a
 * new tab. The link never points at the retailer itself: it goes to
 * `/go/<linkId>` on this site, which records the click and redirects to the
 * address stored on the server. An item without a URL, or without a link id,
 * renders no anchor at all, only a label.
 *
 * Next to every anchor stands a short ad label ("Ad", "Anzeige"): German law
 * and UK advertising rules want the commercial link marked where it is, not
 * only on the disclosure page.
 */
export function ShopLink({
  item,
  linkId,
  label,
  unavailableLabel = getDictionary(siteConfig.defaultLocale).shoppingList
    .linkComingSoon,
  adLabel = getDictionary(siteConfig.defaultLocale).shoppingList.adLabel,
}: {
  item: DesignItem;
  /** The id the server knows this item's link by; see src/lib/go-link.ts. */
  linkId: string | null;
  label: string;
  /** Shown instead of a link when the item has no URL. */
  unavailableLabel?: string;
  /** The label that marks the link as an ad, shown right after it. */
  adLabel?: string;
}) {
  if (item.url === null || linkId === null) {
    return (
      <span
        aria-disabled="true"
        className="t-small inline-block border-b border-dashed border-line-strong text-faint"
      >
        {unavailableLabel}
      </span>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <a
        href={goPath(linkId)}
        rel="sponsored nofollow noopener"
        target="_blank"
        className="link t-small font-medium"
      >
        {label}
        <span className="sr-only">: {item.name}</span>{" "}
        <ArrowUpRightIcon
          className="inline-block align-[-0.2em]"
          width={16}
          height={16}
        />
      </a>
      <span className="t-small rounded-sm border border-line px-1.5 text-faint">
        {adLabel}
      </span>
    </span>
  );
}
