import { afterEach, describe, expect, it, vi } from "vitest";
import { MARKET_CHOICE_KEY, readMarketChoice, rememberMarketChoice } from "./market-choice";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("market choice", () => {
  it("keeps the visitor's market under its own key", () => {
    rememberMarketChoice("DE");

    expect(MARKET_CHOICE_KEY).toBe("rl-market");
    expect(localStorage.getItem(MARKET_CHOICE_KEY)).toBe("DE");
    expect(readMarketChoice()).toBe("DE");
  });

  it("reads nothing when no market was chosen", () => {
    expect(readMarketChoice()).toBeNull();
  });

  it("ignores a stored value that is not a market", () => {
    localStorage.setItem(MARKET_CHOICE_KEY, "FR");

    expect(readMarketChoice()).toBeNull();
  });

  it("does not throw where storage cannot be used", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(readMarketChoice()).toBeNull();
    expect(() => rememberMarketChoice("GB")).not.toThrow();
  });
});
