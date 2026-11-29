import type { DesignItem } from "@/content/designs";

/** Every product category, in the order of the design schema. */
export const productCategories = [
  "sofa",
  "armchair",
  "chair",
  "bed",
  "table",
  "lighting",
  "rug",
  "storage",
  "decor",
] as const satisfies readonly DesignItem["category"][];

export type Product = {
  id: string;
  name: string;
  category: DesignItem["category"];
  market: "GB" | "DE";
  currency: "GBP" | "EUR";
  price: number;
  widthCm: number | null;
  /** Style slugs from `styles` in src/tools/styles.ts. */
  styles: string[];
  /**
   * The product's picture: a file in public/catalog-demo/ by its site path, for
   * example "/catalog-demo/navy-velvet-sofa.jpg", or, from a retailer feed, an
   * https URL. A render refuses anything else (src/agent/product-images.ts).
   */
  image: string;
  retailer: string | null;
  url: string | null;
  /** True for example products that no retailer sells. Shown as a label. */
  illustrative: boolean;
};

export type CatalogQuery = {
  market: "GB" | "DE";
  category?: Product["category"];
  /** The highest price to return, in the market's currency. */
  maxPrice?: number;
  /** A style slug. */
  style?: string;
  /** Words that must all appear in the product's name. */
  text?: string;
  /** How many products to return at most. 8 when left out. */
  limit?: number;
};

/**
 * Where the agents get products from. The demo catalogue implements it now;
 * a retailer feed replaces it later without changes to the agents.
 */
export interface Catalog {
  /** Matching products of one market, cheapest first. */
  search(q: CatalogQuery): Product[];
  get(id: string): Product | undefined;
}
