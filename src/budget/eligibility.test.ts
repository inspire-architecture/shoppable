// @vitest-environment node
import { describe, expect, it } from "vitest";
import { screen } from "./eligibility";
import { brief, candidate } from "./test-helpers";
import { categoryGroup, heroCategories } from "./weights";

describe("screen", () => {
  it("excludes products without a price instead of guessing", () => {
    const r = screen([candidate({ productId: "a", priceMinor: null })], brief());
    expect(r.eligible).toEqual([]);
    expect(r.excluded).toEqual([{ productId: "a", reason: "no-price" }]);
  });

  it("excludes another currency rather than converting it", () => {
    expect(screen([candidate({ currency: "GBP" })], brief()).excluded[0].reason).toBe("currency");
  });

  it("excludes products that are out of stock", () => {
    expect(screen([candidate({ availability: "out-of-stock" })], brief()).excluded[0].reason).toBe(
      "out-of-stock",
    );
  });

  it("keeps unknown availability and unknown delivery, adding only known delivery to the cost", () => {
    const [unknown] = screen(
      [candidate({ availability: "unknown", delivery: { kind: "unknown" } })],
      brief(),
    ).eligible;
    expect(unknown.unitCostMinor).toBe(50000);
    expect(unknown.availability).toBe("unknown");
    expect(screen([candidate()], brief()).eligible[0].unitCostMinor).toBe(54900);
    expect(screen([candidate({ delivery: { kind: "free" } })], brief()).eligible[0].unitCostMinor).toBe(
      50000,
    );
  });

  it("checks width only against a measured wall and only for wall pieces", () => {
    const measured = brief({ wallLengthCm: 200 });
    expect(screen([candidate({ widthCm: 210 })], measured).excluded[0].reason).toBe("too-wide");
    expect(screen([candidate({ widthCm: 200 })], measured).eligible[0].size).toBe("fits");
    expect(screen([candidate({ widthCm: null })], measured).eligible[0].size).toBe("not-checked");
    const lamp = brief({
      wallLengthCm: 200,
      optional: [{ category: "lighting", priority: 1, quantity: 1 }],
    });
    expect(screen([candidate({ category: "lighting", widthCm: 300 })], lamp).eligible[0].size).toBe(
      "not-checked",
    );
    expect(screen([candidate({ widthCm: 210 })], brief()).eligible[0].size).toBe("not-checked");
  });

  it("skips preserved and unrequested categories", () => {
    expect(screen([candidate()], brief({ preserved: ["sofa"] })).excluded[0].reason).toBe("preserved");
    expect(screen([candidate({ category: "rug" })], brief()).excluded[0].reason).toBe("not-requested");
  });

  it("sorts eligible products by category, then id", () => {
    const b = brief({ optional: [{ category: "lighting", priority: 2, quantity: 1 }] });
    const r = screen(
      [
        candidate({ productId: "z-sofa" }),
        candidate({ productId: "lamp", category: "lighting" }),
        candidate({ productId: "a-sofa" }),
      ],
      b,
    );
    expect(r.eligible.map((e) => e.productId)).toEqual(["lamp", "a-sofa", "z-sofa"]);
  });
});

describe("weights", () => {
  it("names the hero pieces of a room", () => {
    expect([...heroCategories("Living room")].sort()).toEqual(["sofa", "table"]);
    expect([...heroCategories("Bedroom")]).toEqual(["bed"]);
    expect(heroCategories("Bathroom").size).toBe(0);
  });

  it("groups categories for the budget breakdown", () => {
    expect(categoryGroup("sofa")).toBe("furniture");
    expect(categoryGroup("rug")).toBe("textiles");
    expect(categoryGroup("lighting")).toBe("lighting");
    expect(categoryGroup("storage")).toBe("storage");
    expect(categoryGroup("decor")).toBe("decor");
  });
});
