// @vitest-environment node
import { describe, expect, it } from "vitest";
import { money } from "./money";
import { type EngineInsufficient, optimize } from "./optimize";
import { brief, candidate, livingRoom, livingRoomCandidates } from "./test-helpers";

function insufficient(result: ReturnType<typeof optimize>): EngineInsufficient {
  if (result.status !== "insufficient") throw new Error(`expected insufficient, got ${result.status}`);
  return result;
}

describe("insufficient budgets", () => {
  it("explains a budget that is too small and never fabricates a package", () => {
    const r = insufficient(optimize(livingRoomCandidates(), livingRoom({ budget: money(20000, "EUR") })));
    expect(r).not.toHaveProperty("packages");
    // Cheapest sofa (299.00, below the style floor but allowed) plus cheapest table (79.00).
    expect(r.cheapestTotal).toEqual(money(37800, "EUR"));
    expect(r.shortfall).toEqual(money(37800 - 19000, "EUR"));
    expect(r.unmet).toEqual([
      { category: "sofa", reason: "budget" },
      { category: "table", reason: "budget" },
    ]);
    expect(r.reducedScope).toBeNull();
  });

  it("offers a reduced scope by dropping the least important category first", () => {
    const b = livingRoom({
      budget: money(42000, "EUR"),
      required: [
        { category: "sofa", priority: 1, quantity: 1 },
        { category: "rug", priority: 3, quantity: 1 },
        { category: "table", priority: 2, quantity: 1 },
      ],
      optional: [],
    });
    const r = insufficient(optimize(livingRoomCandidates(), b));
    expect(r.reducedScope!.dropped).toEqual(["rug"]);
    expect(r.reducedScope!.package.total.minor).toBeLessThanOrEqual(r.spendable.minor);
    expect(r.reducedScope!.package.lines.map((l) => l.category)).toEqual(["sofa", "table"]);
  });

  it("names categories that have no usable product", () => {
    const r = insufficient(
      optimize(
        [candidate({ category: "table", priceMinor: null })],
        brief({ required: [{ category: "table", priority: 1, quantity: 1 }] }),
      ),
    );
    expect(r.unmet).toEqual([{ category: "table", reason: "no-eligible-product" }]);
    expect(r.cheapestTotal).toBeNull();
    expect(r.shortfall).toBeNull();
    expect(r.reducedScope).toBeNull();
    expect(r.excluded).toEqual([{ productId: "sofa-a", reason: "no-price" }]);
  });

  it("treats a zero budget as insufficient", () => {
    expect(optimize(livingRoomCandidates(), livingRoom({ budget: money(0, "EUR") })).status).toBe(
      "insufficient",
    );
  });

  it("does not call a budget insufficient when the exact total fits but rounding would not", () => {
    // 475.01 + 474.99 = 950.00 = spendable, though each rounds up to whole euros.
    const r = optimize(
      [
        candidate({ productId: "s", category: "sofa", priceMinor: 47501, delivery: { kind: "free" } }),
        candidate({ productId: "t", category: "table", priceMinor: 47499, delivery: { kind: "free" } }),
      ],
      livingRoom({ budget: money(100000, "EUR"), optional: [] }),
    );
    expect(r.status).toBe("ok");
    if (r.status === "ok") expect(r.packages.balanced!.total.minor).toBe(95000);
  });
});
