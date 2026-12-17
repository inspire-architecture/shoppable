// @vitest-environment node
import { describe, expect, it } from "vitest";
import { normalize } from "./normalize";
import type { FeedProduct, RawProduct, Rejection } from "./types";

function raw(over: Partial<RawProduct> = {}): RawProduct {
  return {
    sourceProductId: "1",
    merchantId: "awin-501",
    merchantName: "Musterhaus Möbel",
    name: "Samtsofa Oslo",
    categoryTexts: ["Wohnzimmer > Sofas"],
    price: "899.00",
    originalPrice: null,
    currency: "EUR",
    deliveryCost: null,
    inStock: null,
    stockStatus: null,
    productUrl: "https://shop.example/p",
    affiliateUrl: "https://aff.example/p",
    imageUrl: "https://shop.example/p.jpg",
    colour: null,
    dimensions: null,
    ...over,
  };
}

function ok(r: FeedProduct | Rejection): FeedProduct {
  if ("reason" in r) throw new Error(`rejected: ${r.reason}`);
  return r;
}
const reasonOf = (r: FeedProduct | Rejection) => ("reason" in r ? r.reason : null);
const run = (over: Partial<RawProduct>) => normalize(raw(over), 7, "DE", "awin");

describe("normalize", () => {
  it("accepts a valid row", () => {
    expect(ok(run({}))).toEqual({
      source: "awin",
      sourceProductId: "1",
      merchantId: "awin-501",
      merchantName: "Musterhaus Möbel",
      country: "DE",
      name: "Samtsofa Oslo",
      category: "sofa",
      images: ["https://shop.example/p.jpg"],
      priceMinor: 89900,
      originalPriceMinor: null,
      currency: "EUR",
      widthCm: null,
      depthCm: null,
      heightCm: null,
      colour: null,
      availability: "unknown",
      deliveryCostMinor: null,
      productUrl: "https://shop.example/p",
      affiliateUrl: "https://aff.example/p",
    });
  });

  it("rejects with each reason code", () => {
    expect(run({ sourceProductId: " " })).toEqual({ line: 7, sourceProductId: null, reason: "missing-id" });
    expect(reasonOf(run({ name: "  " }))).toBe("missing-name");
    expect(reasonOf(run({ currency: "GBP" }))).toBe("wrong-currency");
    expect(reasonOf(run({ productUrl: "http://shop.example/p" }))).toBe("bad-link");
    expect(reasonOf(run({ imageUrl: null }))).toBe("no-image");
    expect(reasonOf(run({ imageUrl: "http://shop.example/p.jpg" }))).toBe("no-image");
    expect(reasonOf(run({ categoryTexts: ["Kitchen"], name: "Fridge" }))).toBe("unmapped-category");
  });

  it.each(["0", "-5", "1.299,00", "1,299.00", "12.345", "", "abc", "499,00"])("rejects price %j", (price) => {
    expect(reasonOf(run({ price }))).toBe("bad-price");
  });

  it("reads 499.9 as 49990", () => {
    expect(ok(run({ price: "499.9" })).priceMinor).toBe(49990);
  });

  it("drops a non-https affiliate link but keeps the row", () => {
    expect(ok(run({ affiliateUrl: "http://aff.example/p" })).affiliateUrl).toBeNull();
  });

  it("keeps an original price only when it is higher", () => {
    expect(ok(run({ originalPrice: "999.00" })).originalPriceMinor).toBe(99900);
    expect(ok(run({ originalPrice: "899.00" })).originalPriceMinor).toBeNull();
    expect(ok(run({ originalPrice: "799.00" })).originalPriceMinor).toBeNull();
    expect(ok(run({ originalPrice: "n/a" })).originalPriceMinor).toBeNull();
  });

  it.each([
    ["", null],
    ["0", 0],
    ["4.95", 495],
    ["free", null],
  ])("reads delivery %j as %s", (deliveryCost, expected) => {
    expect(ok(run({ deliveryCost })).deliveryCostMinor).toBe(expected);
  });

  it.each([
    [{ inStock: "1" }, "in-stock"],
    [{ inStock: "0" }, "out-of-stock"],
    [{ inStock: "0", stockStatus: "in stock" }, "out-of-stock"],
    [{ stockStatus: "in stock" }, "in-stock"],
    [{ stockStatus: "Auf Lager" }, "in-stock"],
    [{ stockStatus: "out of stock" }, "out-of-stock"],
    [{ stockStatus: "nicht vorrätig" }, "out-of-stock"],
    [{ stockStatus: "maybe" }, "unknown"],
  ] as const)("reads stock %j as %s", (over, expected) => {
    expect(ok(run(over)).availability).toBe(expected);
  });

  it("cuts a long name to 300 characters", () => {
    expect(ok(run({ name: "x".repeat(400) })).name).toHaveLength(300);
  });

  it("reads sizes from the dimensions text", () => {
    const p = ok(run({ dimensions: "W200 x D90 x H80 cm" }));
    expect([p.widthCm, p.depthCm, p.heightCm]).toEqual([200, 90, 80]);
  });
});
