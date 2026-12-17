import type { FeedAdapter } from "./types";

// Awin product feed columns. The names follow Awin's feed format as
// remembered when this was written (its site is not reachable from the build
// environment); check them against the first real feed and change only this
// file and its fixture.

function get(fields: Record<string, string>, name: string): string | null {
  const v = fields[name];
  return v === undefined || v.trim() === "" ? null : v.trim();
}

export const awinAdapter: FeedAdapter = {
  network: "awin",
  toRaw(f) {
    const merchant = get(f, "merchant_id");
    return {
      sourceProductId: get(f, "aw_product_id"),
      merchantId: merchant === null ? null : `awin-${merchant}`,
      merchantName: get(f, "merchant_name"),
      name: get(f, "product_name"),
      categoryTexts: [get(f, "merchant_category"), get(f, "category_name"), get(f, "product_name")],
      price: get(f, "search_price"),
      originalPrice: get(f, "rrp_price"),
      currency: get(f, "currency"),
      deliveryCost: get(f, "delivery_cost"),
      inStock: get(f, "in_stock"),
      stockStatus: get(f, "stock_status"),
      productUrl: get(f, "merchant_deep_link"),
      affiliateUrl: get(f, "aw_deep_link"),
      imageUrl: get(f, "merchant_image_url") ?? get(f, "aw_image_url"),
      colour: get(f, "colour"),
      dimensions: get(f, "dimensions"),
    };
  },
};
