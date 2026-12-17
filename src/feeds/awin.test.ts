// @vitest-environment node
// The sample feed is fictitious: invented merchants and products. Its column
// names follow Awin's product feed format as remembered, and must be checked
// against the first real feed (see the stage 2 design).
import { createReadStream } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { awinAdapter } from "./awin";
import { readCsv } from "./csv";
import { normalizeFeed } from "./normalize";
import type { FeedProduct, Rejection } from "./types";

const SAMPLE = fileURLToPath(new URL("./fixtures/awin-sample.csv", import.meta.url));

async function readSample(market: "DE" | "GB" = "DE") {
  const products: FeedProduct[] = [];
  const rejections: Rejection[] = [];
  for await (const r of normalizeFeed(readCsv(createReadStream(SAMPLE)), awinAdapter, market)) {
    if ("reason" in r) rejections.push(r);
    else products.push(r);
  }
  return { products, rejections };
}

describe("the Awin sample feed", () => {
  it("accepts the valid rows and rejects the rest with reasons", async () => {
    const { products, rejections } = await readSample();
    expect(products.map((p) => p.sourceProductId)).toEqual(["1001", "1002", "1003", "1004", "1017", "1018"]);
    const counts: Record<string, number> = {};
    for (const r of rejections) counts[r.reason] = (counts[r.reason] ?? 0) + 1;
    expect(counts).toEqual({
      "bad-price": 5,
      "wrong-currency": 1,
      "bad-link": 1,
      "no-image": 1,
      "unmapped-category": 1,
      duplicate: 1,
      "missing-id": 1,
      "missing-name": 1,
      "bad-row": 1,
    });
  });

  it("maps the first product exactly", async () => {
    const { products } = await readSample();
    expect(products[0]).toEqual({
      source: "awin",
      sourceProductId: "1001",
      merchantId: "awin-501",
      merchantName: "Musterhaus Möbel",
      country: "DE",
      name: "Samtsofa Oslo",
      category: "sofa",
      images: ["https://musterhaus.example/img/sofa-oslo.jpg"],
      priceMinor: 89900,
      originalPriceMinor: 99900,
      currency: "EUR",
      widthCm: 200,
      depthCm: 90,
      heightCm: 80,
      colour: "Grün",
      availability: "in-stock",
      deliveryCostMinor: 0,
      productUrl: "https://musterhaus.example/sofa-oslo",
      affiliateUrl: "https://www.awin1.example/cread.php?p=1001",
    });
  });

  it("uses the network image when the merchant gives none, and drops an http affiliate link", async () => {
    const chair = (await readSample()).products.find((p) => p.sourceProductId === "1003")!;
    expect(chair.images).toEqual(["https://images.awin.example/1003.jpg"]);
    expect(chair.affiliateUrl).toBeNull();
    expect(chair.category).toBe("chair");
    expect(chair.availability).toBe("in-stock");
    expect(chair.priceMinor).toBe(8950);
  });

  it("rejects the second occurrence of an id as a duplicate", async () => {
    const dup = (await readSample()).rejections.find((r) => r.reason === "duplicate")!;
    expect(dup).toEqual({ line: 15, sourceProductId: "1001", reason: "duplicate" });
  });

  it("rejects every EUR row of a feed imported for the wrong market", async () => {
    const { products, rejections } = await readSample("GB");
    // Only the one GBP row is accepted for GB.
    expect(products.map((p) => p.sourceProductId)).toEqual(["1010"]);
    expect(rejections.filter((r) => r.reason === "wrong-currency").length).toBeGreaterThanOrEqual(6);
  });
});
