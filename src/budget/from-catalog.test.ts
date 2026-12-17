// @vitest-environment node
import { describe, expect, it } from "vitest";
import { demoCatalog } from "@/catalog/demo";
import { toCandidate } from "./from-catalog";

describe("toCandidate", () => {
  it("converts catalogue prices to minor units and never invents delivery or stock", () => {
    const product = demoCatalog.get("mustard-velvet-sofa-gb")!;
    const c = toCandidate(product);
    expect(c.priceMinor).toBe(129500);
    expect(c.currency).toBe("GBP");
    expect(c.delivery).toEqual({ kind: "unknown" });
    expect(c.availability).toBe("unknown");
    expect(c.merchantFeeMinor).toBeNull();
    expect(c.illustrative).toBe(true);
    expect(c.category).toBe("sofa");
    expect(c.widthCm).toBe(product.widthCm);
  });

  it("uses the scores it is given and 50 otherwise", () => {
    const product = demoCatalog.get("mustard-velvet-sofa-gb")!;
    expect(toCandidate(product)).toMatchObject({ styleScore: 50, qualityScore: 50 });
    expect(toCandidate(product, { style: 90 })).toMatchObject({ styleScore: 90, qualityScore: 50 });
  });

  it("takes a live product's price, delivery, stock and merchant as they are", () => {
    const product = {
      ...demoCatalog.get("mustard-velvet-sofa-gb")!,
      id: "6f1c2b9e-0000-4000-8000-000000000001",
      price: 123.45,
      priceMinor: 12345,
      retailer: "Musterhaus Möbel",
      illustrative: false,
      delivery: { kind: "known", minor: 1990 } as const,
      availability: "out-of-stock" as const,
      merchantId: "awin-501",
      merchantFeeMinor: 4900,
    };
    expect(toCandidate(product)).toMatchObject({
      priceMinor: 12345,
      delivery: { kind: "known", minor: 1990 },
      availability: "out-of-stock",
      merchantId: "awin-501",
      merchantFeeMinor: 4900,
      illustrative: false,
    });
  });

  it("keeps a live product's unknown merchant fee unknown", () => {
    const product = { ...demoCatalog.get("mustard-velvet-sofa-gb")!, priceMinor: 100, merchantId: "m", merchantFeeMinor: null };
    expect(toCandidate(product).merchantFeeMinor).toBeNull();
  });
});
