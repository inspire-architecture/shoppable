// @vitest-environment node
import { describe, expect, it } from "vitest";
import { money } from "./money";
import { replace, type Selection } from "./replace";
import { livingRoom, livingRoomCandidates } from "./test-helpers";

const sel: Selection = [
  { category: "sofa", productId: "sofa-mid" },
  { category: "table", productId: "table-oak" },
  { category: "lighting", productId: "lamp-arc" },
];

// table-oak 249.00 + 15.00 delivery, lamp-arc 189.00, all other delivery free.
const REST = 24900 + 1500 + 18900;

describe("replace", () => {
  it("recalculates the total when a product is swapped", () => {
    const r = replace(sel, "sofa", "sofa-cheap", livingRoomCandidates(), livingRoom());
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.package.total).toEqual(money(39900 + REST, "EUR"));
    expect(r.package.lines.map((l) => l.productId)).toEqual(["sofa-cheap", "table-oak", "lamp-arc"]);
    expect(r.package.kind).toBe("balanced");
  });

  it("refuses a swap that breaks the budget and offers ones that fit", () => {
    // budget 1 500.00 → spendable 1 425.00; the luxury sofa makes it 2 352.00
    const r = replace(sel, "sofa", "sofa-luxury", livingRoomCandidates(), livingRoom({ budget: money(150000, "EUR") }));
    expect(r.status).toBe("over-budget");
    if (r.status !== "over-budget") return;
    expect(r.overage).toEqual(money(189900 + REST - 142500, "EUR"));
    expect(r.alternatives.map((a) => a.productId)).toEqual(["sofa-mid", "sofa-cheap", "sofa-ugly"]);
    for (const alt of r.alternatives) expect(alt.lineTotalMinor + REST).toBeLessThanOrEqual(142500);
  });

  it("allows a swap whose total lands exactly on the limit", () => {
    const limit = 39900 + REST;
    const budget = Math.ceil((limit * 10000) / 9500);
    const r = replace(sel, "sofa", "sofa-cheap", livingRoomCandidates(), livingRoom({ budget: money(budget, "EUR") }));
    expect(r.status).toBe("ok");
  });

  it("rejects products that are unknown, ineligible or in another category", () => {
    const c = livingRoomCandidates();
    expect(replace(sel, "sofa", "nope", c, livingRoom())).toEqual({ status: "invalid", reason: "unknown-product" });
    expect(replace(sel, "sofa", "table-marble", c, livingRoom())).toEqual({
      status: "invalid",
      reason: "category-mismatch",
    });
    expect(replace(sel, "sofa", "sofa-no-price", c, livingRoom())).toEqual({ status: "invalid", reason: "not-eligible" });
    expect(replace(sel, "rug", "rug-jute", c, livingRoom())).toEqual({
      status: "invalid",
      reason: "category-not-selected",
    });
  });

  it("rejects a selection holding a product the catalogue no longer has", () => {
    const stale: Selection = [{ category: "sofa", productId: "gone" }, ...sel.slice(1)];
    expect(replace(stale, "table", "table-pine", livingRoomCandidates(), livingRoom())).toEqual({
      status: "invalid",
      reason: "unknown-product",
    });
  });
});
