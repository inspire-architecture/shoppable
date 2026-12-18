import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import { getAllDesigns } from "@/content/designs";
import { styles } from "@/tools/styles";
import { demoCatalog } from "./demo";
import type { Product } from "./types";

const publicDir = path.join(process.cwd(), "public");

function all(market: "GB" | "DE"): Product[] {
  return demoCatalog.search({ market, limit: 1000 });
}

const everyProduct = [...all("GB"), ...all("DE")];

describe("demo catalogue data", () => {
  it("offers the same 52 products in both markets", () => {
    expect(all("GB")).toHaveLength(52);
    expect(all("DE")).toHaveLength(52);
    expect(new Set(everyProduct.map((p) => p.id)).size).toBe(104);
    expect(all("GB").map((p) => p.name).sort()).toEqual(
      all("DE").map((p) => p.name).sort(),
    );
  });

  it("labels every product illustrative, with no retailer and no link", () => {
    for (const product of everyProduct) {
      expect(product.illustrative, product.id).toBe(true);
      expect(product.retailer, product.id).toBeNull();
      expect(product.url, product.id).toBeNull();
    }
  });

  it("prices every product in its market's currency, as a whole number above 0", () => {
    for (const product of everyProduct) {
      const market = siteConfig.markets.find((m) => m.country === product.market);
      expect(product.currency, product.id).toBe(market?.currency);
      expect(Number.isInteger(product.price), product.id).toBe(true);
      expect(product.price, product.id).toBeGreaterThan(0);
    }
  });

  it("has a packshot on disk for every product, served from /catalog-demo/", () => {
    for (const product of everyProduct) {
      expect(product.image, product.id).toMatch(/^\/catalog-demo\/[a-z0-9-]+\.jpg$/);
      const file = path.join(publicDir, product.image);
      expect(existsSync(file), `${product.id}: ${file}`).toBe(true);
      // Resized to 1024px on the long side; anything much larger was not.
      expect(statSync(file).size, product.id).toBeLessThan(400_000);
    }
  });

  it("shares one packshot between the two markets and keeps no unused file", () => {
    const used = new Set(everyProduct.map((p) => path.basename(p.image)));
    expect(used.size).toBe(52);
    expect(readdirSync(path.join(publicDir, "catalog-demo")).sort()).toEqual(
      [...used].sort(),
    );
  });

  it("tags every product with at least one known style", () => {
    const known = new Set(styles.map((style) => style.slug));
    for (const product of everyProduct) {
      expect(product.styles.length, product.id).toBeGreaterThanOrEqual(1);
      for (const style of product.styles) {
        expect(known.has(style), `${product.id}: ${style}`).toBe(true);
      }
    }
  });

  it("takes names, categories, prices and widths from the example designs", () => {
    for (const design of getAllDesigns()) {
      for (const item of design.items) {
        const product = all(design.country).find((p) => p.name === item.name);
        expect(product, `${design.slug}: ${item.name}`).toBeDefined();
        expect(product?.category).toBe(item.category);
        expect(product?.price).toBe(item.price);
        expect(product?.widthCm).toBe(item.widthCm);
        expect(product?.currency).toBe(design.currency);
      }
    }
  });

  it("converts the other market's price at 1 GBP = 1.17 EUR, rounded to a whole number", () => {
    // 449 GBP in the bedroom design: 449 × 1.17 = 525.33
    const bedGb = all("GB").find((p) => p.name.startsWith("Double bed"));
    const bedDe = all("DE").find((p) => p.name.startsWith("Double bed"));
    expect(bedGb?.price).toBe(449);
    expect(bedDe?.price).toBe(525);
    expect(bedDe?.currency).toBe("EUR");

    // 599 EUR in the dining room design: 599 ÷ 1.17 = 511.97
    const tableDe = all("DE").find((p) => p.name.startsWith("Oval walnut"));
    const tableGb = all("GB").find((p) => p.name.startsWith("Oval walnut"));
    expect(tableDe?.price).toBe(599);
    expect(tableGb?.price).toBe(512);
    expect(tableGb?.currency).toBe("GBP");
  });

  it("gives the two markets different ids for the same product", () => {
    const sofaGb = all("GB").find((p) => p.name.startsWith("Mustard velvet three-seater sofa with buttoned"));
    const sofaDe = all("DE").find((p) => p.name.startsWith("Mustard velvet three-seater sofa with buttoned"));
    expect(sofaGb?.id).not.toBe(sofaDe?.id);
    expect(sofaGb?.image).toBe(sofaDe?.image);
    // The demo data states a price in both markets for this sofa; neither is converted.
    expect(sofaGb?.price).toBe(1295);
    expect(sofaDe?.price).toBe(1490);
  });
});

describe("demoCatalog.search", () => {
  it("returns only products of the market asked for", () => {
    expect(all("GB").every((p) => p.market === "GB" && p.currency === "GBP")).toBe(true);
    expect(all("DE").every((p) => p.market === "DE" && p.currency === "EUR")).toBe(true);
  });

  it("filters by category", () => {
    const sofas = demoCatalog.search({ market: "GB", category: "sofa" });
    expect(sofas.map((p) => p.name)).toEqual([
      "Navy velvet three-seater sofa with chrome sled legs",
      "Light grey three-seater sofa with oak legs",
      "Mustard velvet three-seater sofa with tufted back",
      "Oak-frame three-seater sofa with cream linen cushions",
      "Mustard velvet three-seater sofa with buttoned back and brass legs",
    ]);
    expect(demoCatalog.search({ market: "GB", category: "decor" }).map((p) => p.name)).toEqual([
      "Round brass-framed wall mirror",
    ]);
  });

  it("filters by maxPrice, including products at exactly that price", () => {
    const cheap = demoCatalog.search({ market: "GB", maxPrice: 89 });
    expect(cheap.length).toBeGreaterThan(0);
    expect(cheap.every((p) => p.price <= 89)).toBe(true);
    expect(cheap.some((p) => p.price === 89)).toBe(true);
    expect(demoCatalog.search({ market: "GB", maxPrice: 88 }).some((p) => p.price === 89)).toBe(
      false,
    );
    expect(demoCatalog.search({ market: "GB", maxPrice: 0 })).toEqual([]);
  });

  it("filters by style", () => {
    const japandi = demoCatalog.search({ market: "DE", style: "japandi", limit: 100 });
    expect(japandi.length).toBeGreaterThan(0);
    expect(japandi.every((p) => p.styles.includes("japandi"))).toBe(true);
    expect(demoCatalog.search({ market: "DE", style: "not-a-style" })).toEqual([]);
  });

  it("filters by text: every word must be in the name, in any letter case", () => {
    const lamps = demoCatalog.search({ market: "GB", text: "Floor LAMP" });
    expect(lamps.map((p) => p.name)).toEqual([
      "Chrome arc floor lamp with navy dome shade and marble base",
      "Arc floor lamp with white marble base and rattan shade",
    ]);
    expect(demoCatalog.search({ market: "GB", text: "floor piano" })).toEqual([]);
    expect(demoCatalog.search({ market: "GB", text: "   " })).toHaveLength(8);
  });

  it("combines filters", () => {
    const found = demoCatalog.search({
      market: "DE",
      category: "lighting",
      style: "mid-century",
      maxPrice: 200,
    });
    expect(found.map((p) => p.name)).toEqual([
      "Terracotta dome pendant light with brass interior",
    ]);
  });

  it("sorts by price, lowest first", () => {
    for (const market of ["GB", "DE"] as const) {
      const prices = all(market).map((p) => p.price);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    }
  });

  it("returns 8 products unless a limit is given", () => {
    expect(demoCatalog.search({ market: "GB" })).toHaveLength(8);
    expect(demoCatalog.search({ market: "GB", limit: 3 })).toHaveLength(3);
    expect(demoCatalog.search({ market: "GB", limit: 3 })).toEqual(
      demoCatalog.search({ market: "GB" }).slice(0, 3),
    );
    expect(demoCatalog.search({ market: "GB", limit: 0 })).toEqual([]);
  });
});

describe("demoCatalog.get", () => {
  it("returns the product with that id", () => {
    const first = all("DE")[0];
    expect(demoCatalog.get(first.id)).toEqual(first);
  });

  it("returns undefined for an unknown id", () => {
    expect(demoCatalog.get("nope")).toBeUndefined();
    expect(demoCatalog.get("")).toBeUndefined();
    expect(demoCatalog.get("constructor")).toBeUndefined();
  });
});
