// @vitest-environment node
import { describe, expect, it } from "vitest";
import { currencyOf, defaultMarket, isValidAmountMinor, offersFor, type PackagePrice } from "./offers";
import { PACKAGES } from "./packages";

function price(packageCode: PackagePrice["packageCode"], amountMinor: number, active = true): PackagePrice {
  return { packageCode, currency: "EUR", amountMinor, active, updatedAt: "2026-12-17T00:00:00Z", updatedBy: null };
}
const SEED = [price("complete", 2490), price("basic", 490), price("smart", 990)];

describe("offersFor", () => {
  it("sells only BASIC in a market without the live catalogue", () => {
    expect(offersFor("DE", SEED, new Set())).toEqual([
      { code: "basic", rights: PACKAGES.basic, amountMinor: 490, currency: "EUR" },
    ]);
  });

  it("sells all three, in order, where the live catalogue is on", () => {
    expect(offersFor("DE", SEED, new Set(["DE"])).map((o) => [o.code, o.amountMinor])).toEqual([
      ["basic", 490],
      ["smart", 990],
      ["complete", 2490],
    ]);
  });

  it("sells nothing in a market whose currency has no prices", () => {
    expect(offersFor("GB", SEED, new Set(["GB", "DE"]))).toEqual([]);
  });

  it("leaves out an inactive price", () => {
    expect(offersFor("DE", [price("basic", 490, false), price("smart", 990)], new Set(["DE"])).map((o) => o.code)).toEqual([
      "smart",
    ]);
  });
});

describe("markets and amounts", () => {
  it("maps markets to currencies and locales to markets", () => {
    expect(currencyOf("GB")).toBe("GBP");
    expect(currencyOf("DE")).toBe("EUR");
    expect(defaultMarket("en")).toBe("GB");
    expect(defaultMarket("de")).toBe("DE");
  });

  it("accepts whole minor amounts from 50 to 100000", () => {
    expect(isValidAmountMinor(49)).toBe(false);
    expect(isValidAmountMinor(50)).toBe(true);
    expect(isValidAmountMinor(100000)).toBe(true);
    expect(isValidAmountMinor(100001)).toBe(false);
    expect(isValidAmountMinor(4.9)).toBe(false);
    expect(isValidAmountMinor("490")).toBe(false);
  });
});
