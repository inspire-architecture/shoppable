import type { Category } from "@/budget/types";

export type FeedMarket = "GB" | "DE";

export const MARKET_CURRENCY: Record<FeedMarket, "GBP" | "EUR"> = { GB: "GBP", DE: "EUR" };

/** One feed row as the network's adapter reads it: strings as given, or null. */
export type RawProduct = {
  sourceProductId: string | null;
  merchantId: string | null;
  merchantName: string | null;
  name: string | null;
  /** Category texts in order of trust: merchant category, network category, product name. */
  categoryTexts: (string | null)[];
  price: string | null;
  originalPrice: string | null;
  currency: string | null;
  deliveryCost: string | null;
  inStock: string | null;
  stockStatus: string | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  imageUrl: string | null;
  colour: string | null;
  dimensions: string | null;
};

/** A validated product, one-to-one with the `products` columns. */
export type FeedProduct = {
  source: string;
  sourceProductId: string;
  merchantId: string;
  merchantName: string;
  country: FeedMarket;
  name: string;
  category: Category;
  images: string[];
  priceMinor: number;
  originalPriceMinor: number | null;
  currency: "GBP" | "EUR";
  widthCm: number | null;
  depthCm: number | null;
  heightCm: number | null;
  colour: string | null;
  availability: "in-stock" | "out-of-stock" | "unknown";
  deliveryCostMinor: number | null;
  productUrl: string;
  affiliateUrl: string | null;
};

export type RejectReason =
  | "missing-id"
  | "missing-name"
  | "bad-price"
  | "wrong-currency"
  | "bad-link"
  | "no-image"
  | "unmapped-category"
  | "duplicate"
  | "bad-row";

export type Rejection = { line: number; sourceProductId: string | null; reason: RejectReason };

export type FeedAdapter = {
  network: string;
  toRaw(fields: Record<string, string>): RawProduct;
};
