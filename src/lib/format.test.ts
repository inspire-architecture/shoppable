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

describe("German formatting", () => {
  it("writes prices the German way, with a non-breaking space before the currency sign", () => {
    expect(formatPrice(1840, "EUR", "de")).toBe("1.840\u00a0€");
    expect(formatPrice(699.5, "EUR", "de")).toBe("699,50\u00a0€");
    expect(formatPrice(19.99, "GBP", "de")).toBe("19,99\u00a0£");
    expect(formatPrice(12500, "GBP", "de")).toBe("12.500\u00a0£");
  });

  it("writes dates the German way", () => {
    expect(formatDate("2026-12-01", "de")).toBe("1. Dezember 2026");
    expect(formatDate("2027-03-15", "de")).toBe("15. März 2027");
  });
});
