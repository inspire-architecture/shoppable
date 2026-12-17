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
});
