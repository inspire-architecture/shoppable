// @vitest-environment node
import { describe, expect, it } from "vitest";
import { liveMarkets, maxAgeDays } from "./live-markets";

describe("liveMarkets", () => {
  it("reads GB and DE in any case and spacing, and nothing else", () => {
    expect([...liveMarkets({ LIVE_CATALOG_MARKETS: "de, GB ,FR" })].sort()).toEqual(["DE", "GB"]);
  });

  it("is empty when unset or blank", () => {
    expect(liveMarkets({}).size).toBe(0);
    expect(liveMarkets({ LIVE_CATALOG_MARKETS: " , " }).size).toBe(0);
  });
});

describe("maxAgeDays", () => {
  it("defaults to 7 and accepts whole days from 1 to 365", () => {
    expect(maxAgeDays({})).toBe(7);
    expect(maxAgeDays({ LIVE_CATALOG_MAX_AGE_DAYS: "14" })).toBe(14);
    for (const bad of ["0", "x", "400", "1.5", "-3"]) {
      expect(maxAgeDays({ LIVE_CATALOG_MAX_AGE_DAYS: bad })).toBe(7);
    }
  });
});
