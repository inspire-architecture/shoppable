// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { WritePlan } from "./plan";
import type { FeedProduct } from "./types";
import { applyPlan, type FeedDb, toProductRow } from "./writer";

function product(i: number): FeedProduct {
  return {
    source: "awin",
    sourceProductId: `p${i}`,
    merchantId: "awin-1",
    merchantName: "Shop",
    country: "DE",
    name: `P${i}`,
    category: "sofa",
    images: ["https://s.example/i.jpg"],
    priceMinor: 100 + i,
    originalPriceMinor: null,
    currency: "EUR",
    widthCm: null,
    depthCm: null,
    heightCm: null,
    colour: null,
    availability: "in-stock",
    deliveryCostMinor: null,
    productUrl: "https://s.example/p",
    affiliateUrl: null,
  };
}

function recordingDb() {
  const calls: { op: string; size: number }[] = [];
  const prices: { product_id: string; price_minor: number }[] = [];
  const db: FeedDb = {
    async loadStored() {
      return [];
    },
    async knownMerchants() {
      return new Set();
    },
    async insertMerchants(rows) {
      calls.push({ op: "merchants", size: rows.length });
    },
    async upsertProducts(rows) {
      calls.push({ op: "upsert", size: rows.length });
      return rows.map((r) => ({ id: `id-${r.source_product_id}`, sourceProductId: r.source_product_id }));
    },
    async insertPrices(rows) {
      calls.push({ op: "prices", size: rows.length });
      prices.push(...rows);
    },
    async deactivate(ids) {
      calls.push({ op: "deactivate", size: ids.length });
    },
  };
  return { db, calls, prices };
}

describe("applyPlan", () => {
  it("writes merchants first, then products and prices in batches of at most 500, then deactivations", async () => {
    const upserts = Array.from({ length: 1201 }, (_, i) => product(i));
    const plan: WritePlan = {
      merchants: [{ id: "awin-1", name: "Shop", country: "DE", currency: "EUR" }],
      upserts,
      priceRows: upserts.map((p) => ({ sourceProductId: p.sourceProductId, priceMinor: p.priceMinor, currency: "EUR", availability: "in-stock" })),
      deactivate: ["x", "y"],
      guarded: [],
      counts: { new: 1201, updated: 0, unchanged: 0, priceChanges: 0 },
    };
    const { db, calls, prices } = recordingDb();
    await applyPlan(db, plan, new Date("2026-12-17T10:00:00Z"));
    expect(prices[0]).toMatchObject({ product_id: "id-p0", price_minor: 100 });
    expect(prices[1200]).toMatchObject({ product_id: "id-p1200", price_minor: 1300 });
    expect(calls).toEqual([
      { op: "merchants", size: 1 },
      { op: "upsert", size: 500 },
      { op: "upsert", size: 500 },
      { op: "upsert", size: 201 },
      { op: "prices", size: 500 },
      { op: "prices", size: 500 },
      { op: "prices", size: 201 },
      { op: "deactivate", size: 2 },
    ]);
  });

  it("skips empty steps", async () => {
    const { db, calls } = recordingDb();
    await applyPlan(db, { merchants: [], upserts: [], priceRows: [], deactivate: [], guarded: [], counts: { new: 0, updated: 0, unchanged: 0, priceChanges: 0 } }, new Date());
    expect(calls).toEqual([]);
  });
});

describe("toProductRow", () => {
  it("maps every column and marks the product active, real and verified now", () => {
    const now = new Date("2026-12-17T10:00:00Z");
    expect(toProductRow(product(1), now)).toEqual({
      merchant_id: "awin-1",
      country: "DE",
      source: "awin",
      source_product_id: "p1",
      name: "P1",
      category: "sofa",
      images: ["https://s.example/i.jpg"],
      price_minor: 101,
      original_price_minor: null,
      currency: "EUR",
      width_cm: null,
      depth_cm: null,
      height_cm: null,
      colour: null,
      availability: "in-stock",
      delivery_cost_minor: null,
      product_url: "https://s.example/p",
      affiliate_url: null,
      illustrative: false,
      active: true,
      last_verified_at: "2026-12-17T10:00:00.000Z",
      updated_at: "2026-12-17T10:00:00.000Z",
    });
  });
});
