import "server-only";
import { type Catalog, productCategories } from "@/catalog/types";
import type { ShoppingListDesign, ShoppingListItem } from "@/components/shopping-list";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { formatDate } from "@/lib/format";
import { itemLinkId } from "@/lib/go-link";
import { localizedToolName } from "@/tools/localize";
import { getTool } from "@/tools/registry";
import { roomTypeLabel } from "@/tools/room-types";
import { getLocalizedStyle } from "@/tools/styles";
import { pictureSrc } from "./pictures";
import type { Currency, StoredDesign, StoredDesignWithItems, StoredItem } from "./types";

// How a saved design is shown: its title, its date, the name of its tool, and
// its items in the shape the shopping list takes.

/**
 * The title of a saved design. It is stored in English ("Living room,
 * Japandi", or the tool's name), as the server made it; another language
 * makes it again from the design's brief, in its own words.
 */
export function designTitle(design: StoredDesign, locale: Locale): string {
  const stored = design.title?.trim() ?? "";
  if (locale !== "en" && design.settings) {
    const room = design.settings.roomType?.trim() ?? "";
    const style = design.settings.style ? getLocalizedStyle(design.settings.style, locale)?.name : undefined;
    if (room !== "") {
      const label = roomTypeLabel(room, getDictionary(locale).tools.workspace.brief.roomTypes);
      return style ? `${label}, ${style}` : label;
    }
    return toolName(design, locale);
  }
  return stored || getDictionary(locale).account.design.untitled;
}

/** The tool's name in the page's language, or its slug when the tool no longer exists. */
export function toolName(design: StoredDesign, locale: Locale = "en"): string {
  return localizedToolName(getTool(design.toolSlug), design.toolSlug, locale);
}

/** "29 November 2026", from the day (UTC) the design was made. */
export function designDate(design: StoredDesign, locale: Locale): string {
  return formatDate(design.createdAt.slice(0, 10), locale);
}

export function designCurrency(design: StoredDesign): Currency {
  return design.currency ?? "GBP";
}

function isHttps(url: string | null): url is string {
  return url !== null && URL.canParse(url) && new URL(url).protocol === "https:";
}

function toListItem(item: StoredItem, catalog: Catalog): ShoppingListItem {
  const category = (productCategories as readonly string[]).includes(item.category ?? "")
    ? (item.category as ShoppingListItem["category"])
    : "decor";
  return {
    name: item.name,
    category,
    retailer: item.retailer,
    price: item.price !== null && item.price > 0 ? item.price : null,
    // A stored link is only ever shown when it is an https address.
    url: isHttps(item.url) ? item.url : null,
    match: "exact",
    widthCm: item.productId === null ? null : (catalog.get(item.productId)?.widthCm ?? null),
    quantity: Math.max(1, Math.floor(item.quantity)),
    illustrative: item.illustrative,
    // The link itself goes by the item's id, through /go on this site.
    linkId: itemLinkId(item.id),
  };
}

/**
 * A saved design in the shape `ShoppingList` takes. `catalog` is the
 * catalogue of the design's market (`loadCatalog`), for the products' widths.
 */
export function toShoppingListDesign(
  design: StoredDesignWithItems,
  locale: Locale,
  catalog: Catalog,
): ShoppingListDesign {
  const currency = designCurrency(design);
  const style = design.settings?.style ? getLocalizedStyle(design.settings.style, locale)?.name : undefined;
  const room = design.settings?.roomType ?? "";
  return {
    slug: design.id,
    title: designTitle(design, locale),
    roomType: room === "" ? "" : roomTypeLabel(room, getDictionary(locale).tools.workspace.brief.roomTypes),
    style: style ?? "",
    country: currency === "EUR" ? "DE" : "GB",
    currency,
    beforeImage: pictureSrc(design.id, "photo"),
    afterImage: pictureSrc(design.id, "render"),
    isExample: false,
    items: design.items.map((item) => toListItem(item, catalog)),
  };
}
