import { z } from "zod";
import { siteConfig } from "@/config/site";
import { getStyle } from "@/tools/styles";
import rawProducts from "./data/demo.json";
import type { Catalog, CatalogQuery, Product } from "./types";

// The demo catalogue: the illustrative products of the example designs, each
// offered in both markets. It stands in until the first retailer feed exists.
// No product has a retailer or a link, and every one is labelled illustrative.

/** The rate used to price a product in the market its design did not cover. */
const EUR_PER_GBP = 1.17;

const DEFAULT_LIMIT = 8;

const categories = [
  "sofa",
  "armchair",
  "chair",
  "bed",
  "table",
  "lighting",
  "rug",
  "storage",
  "decor",
] as const satisfies readonly Product["category"][];

const price = z.number().int("must be a whole number").positive("must be greater than 0");

const rowSchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be kebab-case"),
  name: z.string().trim().min(1, "must not be empty"),
  category: z.enum(categories),
  widthCm: z.number().positive("must be greater than 0").nullable(),
  styles: z
    .array(z.string().refine((slug) => getStyle(slug) !== undefined, "must be a style slug"))
    .min(1, "must contain at least one style"),
  // The price in each market an example design states it for. A market left
  // out is priced by conversion.
  price: z
    .strictObject({ GB: price.optional(), DE: price.optional() })
    .refine((value) => value.GB !== undefined || value.DE !== undefined, "must state a price"),
});

type Row = z.infer<typeof rowSchema>;

function priceIn(market: Product["market"], row: Row): number {
  const stated = row.price[market];
  if (stated !== undefined) {
    return stated;
  }
  if (market === "DE" && row.price.GB !== undefined) {
    return Math.round(row.price.GB * EUR_PER_GBP);
  }
  if (market === "GB" && row.price.DE !== undefined) {
    return Math.round(row.price.DE / EUR_PER_GBP);
  }
  throw new Error(`demo.json: ${row.slug}: price: must state a price`);
}

function loadProducts(): Product[] {
  const result = z.array(rowSchema).safeParse(rawProducts);
  if (!result.success) {
    const lines = result.error.issues.map(
      (issue) => `demo.json: ${issue.path.join(".") || "(root)"}: ${issue.message}`,
    );
    throw new Error(lines.join("\n"));
  }

  const products: Product[] = [];
  const ids = new Set<string>();
  for (const row of result.data) {
    for (const market of siteConfig.markets) {
      const id = `${row.slug}-${market.country.toLowerCase()}`;
      if (ids.has(id)) {
        throw new Error(`demo.json: slug: "${row.slug}" is used more than once`);
      }
      ids.add(id);
      products.push({
        id,
        name: row.name,
        category: row.category,
        market: market.country,
        currency: market.currency,
        price: priceIn(market.country, row),
        widthCm: row.widthCm,
        styles: [...row.styles],
        // One packshot serves both markets.
        image: `/catalog-demo/${row.slug}.jpg`,
        retailer: null,
        url: null,
        illustrative: true,
      });
    }
  }
  // Cheapest first; the id settles equal prices so the order is stable.
  return products.sort((a, b) => a.price - b.price || (a.id < b.id ? -1 : 1));
}

const products = loadProducts();
const productById = new Map(products.map((product) => [product.id, product]));

function matches(product: Product, q: CatalogQuery, words: string[]): boolean {
  if (product.market !== q.market) {
    return false;
  }
  if (q.category !== undefined && product.category !== q.category) {
    return false;
  }
  if (q.maxPrice !== undefined && product.price > q.maxPrice) {
    return false;
  }
  if (q.style !== undefined && !product.styles.includes(q.style)) {
    return false;
  }
  const name = product.name.toLowerCase();
  return words.every((word) => name.includes(word));
}

export const demoCatalog: Catalog = {
  search(q) {
    const limit = Math.max(0, Math.floor(q.limit ?? DEFAULT_LIMIT));
    const words = (q.text ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    return products
      .filter((product) => matches(product, q, words))
      .slice(0, limit)
      .map((product) => ({ ...product, styles: [...product.styles] }));
  },
  get(id) {
    const product = productById.get(id);
    return product ? { ...product, styles: [...product.styles] } : undefined;
  },
};
