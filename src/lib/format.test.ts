import { describe, expect, it } from "vitest";
import { formatPrice } from "./format";

describe("formatPrice", () => {
  it("formats whole amounts without decimals", () => {
    expect(formatPrice(1840, "GBP", "en")).toBe("£1,840");
    expect(formatPrice(2930, "EUR", "en")).toBe("€2,930");
  });

  it("formats fractional amounts with two decimals", () => {
    expect(formatPrice(699.5, "EUR", "en")).toBe("€699.50");
    expect(formatPrice(19.99, "GBP", "en")).toBe("£19.99");
  });
});
