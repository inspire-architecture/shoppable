import { describe, expect, it } from "vitest";
import { formatDate, formatPrice } from "./format";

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

describe("formatDate", () => {
  it("formats an ISO date as a long British date", () => {
    expect(formatDate("2026-11-29", "en")).toBe("29 November 2026");
    expect(formatDate("2027-01-01", "en")).toBe("1 January 2027");
  });
});
