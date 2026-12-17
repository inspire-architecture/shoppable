// @vitest-environment node
import { describe, expect, it } from "vitest";
import { countries, getCountry, isValidPostalCode } from "./countries";

describe("countries", () => {
  it("lists the eight markets, none covered yet", () => {
    expect(countries.map((c) => c.code)).toEqual(["DE", "FR", "GB", "US", "IT", "ES", "NL", "BG"]);
    expect(countries.every((c) => c.coverage === "not-covered")).toBe(true);
  });

  it("prices Bulgaria in euro and the US before tax", () => {
    expect(getCountry("BG")?.currency).toBe("EUR");
    expect(getCountry("US")).toMatchObject({
      currency: "USD",
      vatBasisPoints: null,
      shelfPricesIncludeTax: false,
    });
    expect(getCountry("DE")).toMatchObject({ currency: "EUR", vatBasisPoints: 1900, shelfPricesIncludeTax: true });
    expect(getCountry("GB")?.currency).toBe("GBP");
  });

  it("records where each VAT rate came from", () => {
    for (const c of countries) {
      expect(c.vatSource.length).toBeGreaterThan(0);
      expect(c.vatAsOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("checks postal codes per country", () => {
    expect(isValidPostalCode("DE", "10115")).toBe(true);
    expect(isValidPostalCode("GB", "sw1a 1aa")).toBe(true);
    expect(isValidPostalCode("GB", "M1 1AE")).toBe(true);
    expect(isValidPostalCode("NL", "1012AB")).toBe(true);
    expect(isValidPostalCode("NL", "1012 ab")).toBe(true);
    expect(isValidPostalCode("US", "94105-1234")).toBe(true);
    expect(isValidPostalCode("BG", "1000")).toBe(true);
    expect(isValidPostalCode("DE", "1011")).toBe(false);
    expect(isValidPostalCode("BG", "10000")).toBe(false);
  });

  it("returns undefined for unknown codes", () => {
    expect(getCountry("XX")).toBeUndefined();
  });
});
