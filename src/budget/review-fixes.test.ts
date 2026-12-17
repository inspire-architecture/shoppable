// @vitest-environment node
import { describe, expect, it } from "vitest";
import { money } from "./money";
import { optimize } from "./optimize";
import { replace } from "./replace";
import { brief, candidate } from "./test-helpers";

const free = { kind: "free" } as const;

describe("final review fixes", () => {
  it("finds a fee-free package when a merchant fee pushes the favourite over the limit", () => {
    // Spendable 950.00. A: 900.00 + a 150.00 merchant fee does not fit; B: 940.00 does.
    const candidates = [
      candidate({ productId: "a", merchantId: "m", priceMinor: 90000, delivery: free, merchantFeeMinor: 15000, styleScore: 90, qualityScore: 90 }),
      candidate({ productId: "b", merchantId: "n", priceMinor: 94000, delivery: free, styleScore: 80, qualityScore: 80 }),
    ];
    const r = optimize(candidates, brief({ budget: money(100000, "EUR") }));
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.packages.balanced?.lines.map((l) => l.productId)).toEqual(["b"]);
    expect(r.packages.premium?.lines.map((l) => l.productId)).toEqual(["b"]);
    expect(r.packages["best-value"]?.lines.map((l) => l.productId)).toEqual(["b"]);
  });

  it("reports the true cheapest total when fees make every option too dear", () => {
    const candidates = [
      candidate({ productId: "a", merchantId: "m", priceMinor: 90000, delivery: free, merchantFeeMinor: 15000 }),
      candidate({ productId: "b", merchantId: "n", priceMinor: 99000, delivery: free }),
    ];
    const r = optimize(candidates, brief({ budget: money(100000, "EUR") }));
    expect(r.status).toBe("insufficient");
    if (r.status !== "insufficient") return;
    expect(r.cheapestTotal?.minor).toBe(99000);
    expect(r.shortfall?.minor).toBe(4000);
  });

  it("gives Best Value a total exactly equal to a spendable with cents", () => {
    // Budget 1234.00 → reserve 61.70 → spendable 1172.30.
    const r = optimize(
      [candidate({ productId: "s", priceMinor: 117230, delivery: free, styleScore: 90, qualityScore: 90 })],
      brief({ budget: money(123400, "EUR") }),
    );
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.packages["best-value"]?.total.minor).toBe(117230);
  });

  it("rounds a line up once, not each piece, so a fitting better package is found", () => {
    // Spendable 950.00. Sofa 549.00 + 4 chairs at 100.01 = 949.04 fits. Rounding
    // each chair up counted 549 + 4 × 101 = 953 and missed it; one line is 401.
    const candidates = [
      candidate({ productId: "sofa-good", category: "sofa", priceMinor: 54900, delivery: free, styleScore: 90, qualityScore: 90 }),
      candidate({ productId: "sofa-plain", category: "sofa", priceMinor: 40000, delivery: free, styleScore: 50, qualityScore: 50 }),
      candidate({ productId: "chair", category: "chair", priceMinor: 10001, delivery: free }),
    ];
    const r = optimize(
      candidates,
      brief({
        budget: money(100000, "EUR"),
        required: [
          { category: "sofa", priority: 1, quantity: 1 },
          { category: "chair", priority: 2, quantity: 4 },
        ],
      }),
    );
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.packages.premium?.lines.map((l) => l.productId)).toEqual(["sofa-good", "chair"]);
    expect(r.packages.premium?.total.minor).toBe(94904);
  });
});

describe("replace checks the selection it is given", () => {
  const candidates = [
    candidate({ productId: "s1", category: "sofa", priceMinor: 30000, delivery: free }),
    candidate({ productId: "s2", category: "sofa", priceMinor: 35000, delivery: free }),
    candidate({ productId: "c1", category: "chair", priceMinor: 5000, delivery: free }),
  ];
  const b = brief({
    budget: money(200000, "EUR"),
    required: [
      { category: "sofa", priority: 1, quantity: 1 },
      { category: "chair", priority: 2, quantity: 4 },
    ],
  });

  it("refuses a selection that labels a product with another category", () => {
    const r = replace([{ category: "sofa", productId: "s1" }, { category: "lighting", productId: "c1" }], "sofa", "s2", candidates, b);
    expect(r).toEqual({ status: "invalid", reason: "category-mismatch" });
  });

  it("refuses a selection that repeats a category or product", () => {
    const r = replace(
      [{ category: "sofa", productId: "s1" }, { category: "chair", productId: "c1" }, { category: "chair", productId: "c1" }],
      "sofa", "s2", candidates, b,
    );
    expect(r).toEqual({ status: "invalid", reason: "duplicate-selection" });
  });

  it("refuses a selection with a category the brief does not ask for", () => {
    const extra = [...candidates, candidate({ productId: "r1", category: "rug", priceMinor: 1000, delivery: free })];
    const r = replace([{ category: "sofa", productId: "s1" }, { category: "rug", productId: "r1" }], "sofa", "s2", extra, b);
    expect(r).toEqual({ status: "invalid", reason: "category-not-requested" });
  });

  it("still counts the brief's quantity for a valid selection", () => {
    const r = replace([{ category: "sofa", productId: "s1" }, { category: "chair", productId: "c1" }], "sofa", "s2", candidates, b);
    expect(r.status).toBe("ok");
    if (r.status === "ok") expect(r.package.total.minor).toBe(35000 + 4 * 5000);
  });
});
