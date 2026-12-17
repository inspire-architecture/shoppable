// @vitest-environment node
import { describe, expect, it } from "vitest";
import { planWrites, type StoredProduct } from "./plan";
import type { FeedProduct } from "./types";

function product(id: string, over: Partial<FeedProduct> = {}): FeedProduct {
  return {
    source: "awin",
    sourceProductId: id,
    merchantId: "awin-1",
    merchantName: "Shop One",
    country: "DE",
    name: `Product ${id}`,
    category: "sofa",
    images: ["https://shop.example/i.jpg"],
    priceMinor: 10000,
    originalPriceMinor: null,
    currency: "EUR",
    widthCm: null,
    depthCm: null,
    heightCm: null,
    colour: null,
    availability: "in-stock",
    deliveryCostMinor: null,
    productUrl: "https://shop.example/p",
    affiliateUrl: null,
    ...over,
  };
}

function stored(id: string, over: Partial<StoredProduct> = {}): StoredProduct {
  return {
    id: `uuid-${id}`,
    source: "awin",
    sourceProductId: id,
    merchantId: "awin-1",
    country: "DE",
    priceMinor: 10000,
    currency: "EUR",
    availability: "in-stock",
    active: true,
    ...over,
  };
}

const known = new Set(["awin-1"]);
const noForce = { force: false };

describe("planWrites", () => {
  it("new product: upsert and a price row", () => {
    const plan = planWrites([product("a")], [], known, noForce);
    expect(plan.upserts.map((p) => p.sourceProductId)).toEqual(["a"]);
    expect(plan.priceRows).toEqual([{ sourceProductId: "a", priceMinor: 10000, currency: "EUR", availability: "in-stock" }]);
    expect(plan.counts).toEqual({ new: 1, updated: 0, unchanged: 0, priceChanges: 0 });
  });

  it("same price and stock: upsert, no price row, counted unchanged", () => {
    const plan = planWrites([product("a")], [stored("a")], known, noForce);
    expect(plan.upserts).toHaveLength(1);
    expect(plan.priceRows).toEqual([]);
    expect(plan.counts).toEqual({ new: 0, updated: 0, unchanged: 1, priceChanges: 0 });
  });

  it("price changed: a price row, counted updated and a price change", () => {
    const plan = planWrites([product("a", { priceMinor: 9000 })], [stored("a")], known, noForce);
    expect(plan.priceRows).toEqual([{ sourceProductId: "a", priceMinor: 9000, currency: "EUR", availability: "in-stock" }]);
    expect(plan.counts).toEqual({ new: 0, updated: 1, unchanged: 0, priceChanges: 1 });
  });

  it("availability changed: a price row, counted updated, not a price change", () => {
    const plan = planWrites([product("a", { availability: "out-of-stock" })], [stored("a")], known, noForce);
    expect(plan.priceRows).toHaveLength(1);
    expect(plan.counts).toEqual({ new: 0, updated: 1, unchanged: 0, priceChanges: 0 });
  });

  it("product missing from the feed: deactivated", () => {
    const plan = planWrites([product("a")], [stored("a"), stored("b")], known, noForce);
    expect(plan.deactivate).toEqual(["uuid-b"]);
  });

  it("an already inactive missing product is not listed again", () => {
    const plan = planWrites([product("a")], [stored("a"), stored("b", { active: false })], known, noForce);
    expect(plan.deactivate).toEqual([]);
  });

  it("an inactive product back in the feed is upserted with a price row", () => {
    const plan = planWrites([product("a")], [stored("a", { active: false })], known, noForce);
    expect(plan.upserts).toHaveLength(1);
    expect(plan.priceRows).toHaveLength(1);
    expect(plan.counts.updated).toBe(1);
  });

  describe("the 50 % guard", () => {
    const ten = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"].map((i) => stored(i));
    const rows = (n: number) => ten.slice(0, n).map((s) => product(s.sourceProductId));

    it("keeps everything when fewer than half the products remain", () => {
      const plan = planWrites(rows(4), ten, known, noForce);
      expect(plan.deactivate).toEqual([]);
      expect(plan.guarded).toEqual([{ merchantId: "awin-1", valid: 4, active: 10 }]);
    });

    it("deactivates when half remain", () => {
      const plan = planWrites(rows(5), ten, known, noForce);
      expect(plan.deactivate).toEqual(["uuid-5", "uuid-6", "uuid-7", "uuid-8", "uuid-9"]);
      expect(plan.guarded).toEqual([]);
    });

    it("deactivates anyway with force", () => {
      expect(planWrites(rows(4), ten, known, { force: true }).deactivate).toHaveLength(6);
    });
  });

  it("a wrong-market feed with no valid products plans nothing", () => {
    const plan = planWrites([], [stored("a"), stored("b")], known, noForce);
    expect(plan).toEqual({
      merchants: [],
      upserts: [],
      priceRows: [],
      deactivate: [],
      guarded: [],
      counts: { new: 0, updated: 0, unchanged: 0, priceChanges: 0 },
    });
  });

  it("does not deactivate another merchant's products", () => {
    const plan = planWrites([product("a")], [stored("a"), stored("z", { merchantId: "awin-2" })], known, noForce);
    expect(plan.deactivate).toEqual([]);
  });

  it("lists a merchant not yet stored once", () => {
    const plan = planWrites(
      [product("a", { merchantId: "awin-9", merchantName: "New Shop" }), product("b", { merchantId: "awin-9", merchantName: "New Shop" })],
      [],
      known,
      noForce,
    );
    expect(plan.merchants).toEqual([{ id: "awin-9", name: "New Shop", country: "DE", currency: "EUR" }]);
  });

  it("output order is stable", () => {
    const a = planWrites([product("c"), product("a"), product("b")], [stored("y"), stored("x")], known, { force: true });
    expect(a.upserts.map((p) => p.sourceProductId)).toEqual(["a", "b", "c"]);
    expect(a.priceRows.map((r) => r.sourceProductId)).toEqual(["a", "b", "c"]);
    expect(a.deactivate).toEqual(["uuid-x", "uuid-y"]);
  });
});
