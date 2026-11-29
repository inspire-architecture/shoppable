import products from "@/catalog/data/demo.json";
import type { Design } from "@/content/designs";

// The demo catalogue was made from the example designs, so its products carry
// the names of the designs' items, and each has a packshot in
// public/catalog-demo/ named after its slug.
const thumbByName = new Map(
  products.map((product) => [product.name, `/catalog-demo/${product.slug}.jpg`]),
);

/** The packshot of an illustrative product, or null when there is none. */
export function productThumb(itemName: string): string | null {
  return thumbByName.get(itemName) ?? null;
}

/** The packshots of a design's items, in the order of the items. */
export function designThumbs(design: Design): (string | null)[] {
  return design.items.map((item) => productThumb(item.name));
}
