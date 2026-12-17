// @vitest-environment node
import { describe, expect, it } from "vitest";
import { money } from "./money";
import { type EngineOk, optimize } from "./optimize";
import {
  brief,
  candidate,
  heroSpend,
  livingRoom,
  livingRoomCandidates,
  shuffle,
  twoItemsSameMerchant,
} from "./test-helpers";

function ok(result: ReturnType<typeof optimize>): EngineOk {
  if (result.status !== "ok") throw new Error(`expected packages, got ${result.status}`);
  return result;
}

describe("optimize", () => {
  it("never returns a package above spendable", () => {
    for (const budget of [70000, 100000, 150000, 300000, 450000]) {
      const r = ok(optimize(livingRoomCandidates(), livingRoom({ budget: money(budget, "EUR") })));
      const spendable = budget - Math.ceil((budget * 500) / 10000);
      expect(r.spendable.minor).toBe(spendable);
      for (const p of Object.values(r.packages)) {
        if (p) expect(p.total.minor).toBeLessThanOrEqual(spendable);
      }
    }
  });

  it("accepts a total exactly equal to spendable", () => {
    const r = ok(
      optimize(
        [candidate({ productId: "s", priceMinor: 95000, delivery: { kind: "free" } })],
        brief({ budget: money(100000, "EUR") }),
      ),
    );
    expect(r.packages.balanced?.total.minor).toBe(95000);
  });

  it("orders the three packages by intent", () => {
    const r = ok(optimize(livingRoomCandidates(), livingRoom({ budget: money(300000, "EUR") })));
    const { "best-value": bestValue, balanced, premium } = r.packages;
    expect(bestValue).not.toBeNull();
    expect(balanced).not.toBeNull();
    expect(premium).not.toBeNull();
    expect(bestValue!.total.minor).toBeLessThanOrEqual(balanced!.total.minor);
    expect(heroSpend(premium!)).toBeGreaterThanOrEqual(heroSpend(balanced!));
  });

  it("keeps Best Value to required pieces that meet the style floor", () => {
    const r = ok(optimize(livingRoomCandidates(), livingRoom({ budget: money(300000, "EUR") })));
    const lines = r.packages["best-value"]!.lines;
    expect(lines.map((l) => l.productId)).toEqual(["sofa-cheap", "table-pine"]);
  });

  it("is independent of input order", () => {
    const c = livingRoomCandidates();
    const b = livingRoom({ budget: money(250000, "EUR") });
    const expected = optimize(c, b);
    expect(optimize([...c].reverse(), b)).toEqual(expected);
    expect(optimize(shuffle(c, 42), b)).toEqual(expected);
    expect(optimize(shuffle(c, 7), b)).toEqual(expected);
  });

  it("multiplies price and delivery by quantity", () => {
    const b = brief({
      roomType: "Dining room",
      required: [{ category: "chair", priority: 1, quantity: 4 }],
    });
    const r = ok(
      optimize(
        [candidate({ category: "chair", priceMinor: 9900, delivery: { kind: "known", minor: 500 } })],
        b,
      ),
    );
    const line = r.packages.balanced!.lines[0];
    expect(line.quantity).toBe(4);
    expect(line.deliveryMinor).toBe(2000);
    expect(r.packages.balanced!.total.minor).toBe(4 * 10400);
  });

  it("marks totals with unknown delivery as minimums", () => {
    const r = ok(optimize([candidate({ delivery: { kind: "unknown" } })], brief()));
    expect(r.packages.balanced!.totalIsMinimum).toBe(true);
    const known = ok(optimize([candidate()], brief()));
    expect(known.packages.balanced!.totalIsMinimum).toBe(false);
  });

  it("adds a merchant fee once and still respects the limit", () => {
    const b = livingRoom({ optional: [], budget: money(100000, "EUR") });
    const r = ok(optimize(twoItemsSameMerchant({ feeMinor: 5000 }), b));
    expect(r.packages.balanced!.merchantFeesMinor).toBe(5000);
    expect(r.packages.balanced!.total.minor).toBe(95000);
  });

  it("re-solves when a merchant fee would break the limit", () => {
    const b = livingRoom({ optional: [], budget: money(100000, "EUR") });
    const r = ok(optimize(twoItemsSameMerchant({ feeMinor: 6000 }), b));
    const p = r.packages.balanced!;
    expect(p.total.minor).toBeLessThanOrEqual(95000);
    expect(p.lines.map((l) => l.productId)).toEqual(["n-sofa", "m-table"]);
    expect(p.merchantFeesMinor).toBe(6000);
  });

  it("breaks the total down by category and group", () => {
    const r = ok(optimize(livingRoomCandidates(), livingRoom({ budget: money(300000, "EUR") })));
    const p = r.packages.balanced!;
    const lines = p.lines.reduce((s, l) => s + l.lineTotalMinor, 0);
    expect(Object.values(p.byCategory).reduce((a, b) => a + b, 0)).toBe(lines);
    expect(Object.values(p.byGroup).reduce((a, b) => a + b, 0)).toBe(lines);
    expect(p.total.minor).toBe(lines + p.merchantFeesMinor);
    expect(p.remainingOfBudget.minor).toBe(300000 - p.total.minor);
    expect(p.remainingOfSpendable.minor).toBe(r.spendable.minor - p.total.minor);
  });

  it("says prices exclude tax in the US and include it in Germany", () => {
    const us = ok(
      optimize([candidate({ currency: "USD" })], brief({ country: "US", budget: money(100000, "USD") })),
    );
    expect(us.packages.balanced!.taxNote).toBe("not-included");
    expect(ok(optimize([candidate()], brief())).packages.balanced!.taxNote).toBe("included");
  });

  it("flags illustrative products and unknown availability", () => {
    const r = ok(optimize([candidate({ illustrative: true, availability: "unknown" })], brief()));
    expect(r.packages.balanced!.flags).toEqual({ unknownAvailability: true, illustrative: true });
  });

  it("reports why Best Value is missing when nothing meets the style floor", () => {
    const r = ok(optimize([candidate({ styleScore: 40 })], brief()));
    expect(r.packages["best-value"]).toBeNull();
    expect(r.missingReasons["best-value"]).toBeDefined();
    expect(r.packages.balanced).not.toBeNull();
  });
});
