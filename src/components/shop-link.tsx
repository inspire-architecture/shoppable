import { siteConfig } from "@/config/site";
import type { DesignItem } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import { ArrowUpRightIcon } from "./ui/icons";

/**
 * The outbound link to a retailer's product page. Retailer links are affiliate
 * links, so they always carry rel="sponsored nofollow noopener" and open in a
 * new tab. An item without a URL renders no anchor at all, only a label.
 */
export function ShopLink({
  item,
  label,
  unavailableLabel = getDictionary(siteConfig.defaultLocale).shoppingList
    .linkComingSoon,
}: {
  item: DesignItem;
  label: string;
  /** Shown instead of a link when the item has no URL. */
  unavailableLabel?: string;
}) {
  if (item.url === null) {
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
    <a
      href={item.url}
      rel="sponsored nofollow noopener"
      target="_blank"
      className="link t-small font-medium"
    >
      {label}
      <span className="sr-only">: {item.name}</span>{" "}
      <ArrowUpRightIcon className="inline-block align-[-0.2em]" width={16} height={16} />
    </a>
  );
}
