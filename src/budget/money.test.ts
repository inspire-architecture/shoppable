// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  add,
  compare,
  formatMoney,
  money,
  multiply,
  parseMajor,
  reserveOf,
  subtract,
  sum,
  wholeUnitsDown,
  wholeUnitsUp,
} from "./money";

describe("money", () => {
  it("parses decimal strings without floating point", () => {
    expect(parseMajor("1299.99", "EUR")).toEqual({ minor: 129999, currency: "EUR" });
    expect(parseMajor("12", "EUR").minor).toBe(1200);
    expect(parseMajor("12.5", "EUR").minor).toBe(1250);
    expect(parseMajor("0.1", "GBP").minor + parseMajor("0.2", "GBP").minor).toBe(30);
    for (const bad of ["12.505", "1e3", "-1", "", "12,50", "abc", "01", " 12"]) {
      expect(() => parseMajor(bad, "EUR")).toThrow();
    }
  });

  it("refuses to mix currencies", () => {
    expect(() => add(money(1, "EUR"), money(1, "GBP"))).toThrow(TypeError);
    expect(() => subtract(money(1, "EUR"), money(1, "USD"))).toThrow(TypeError);
    expect(() => compare(money(1, "EUR"), money(1, "GBP"))).toThrow(TypeError);
    expect(() => sum([money(1, "EUR"), money(1, "GBP")], "EUR")).toThrow(TypeError);
  });

  it("adds, subtracts, multiplies and compares in minor units", () => {
    expect(add(money(150, "EUR"), money(250, "EUR"))).toEqual(money(400, "EUR"));
    expect(subtract(money(150, "EUR"), money(250, "EUR"))).toEqual(money(-100, "EUR"));
    expect(sum([], "GBP")).toEqual(money(0, "GBP"));
    expect(multiply(money(10400, "EUR"), 4)).toEqual(money(41600, "EUR"));
    expect(() => multiply(money(1, "EUR"), 1.5)).toThrow(RangeError);
    expect(() => multiply(money(1, "EUR"), -1)).toThrow(RangeError);
    expect(compare(money(1, "EUR"), money(2, "EUR"))).toBe(-1);
    expect(compare(money(2, "EUR"), money(2, "EUR"))).toBe(0);
    expect(compare(money(3, "EUR"), money(2, "EUR"))).toBe(1);
  });

  it("rounds the reserve up so spendable never grows", () => {
    expect(reserveOf(money(1, "EUR"), 500).minor).toBe(1);
    expect(reserveOf(money(999, "EUR"), 500).minor).toBe(50);
    expect(reserveOf(money(260000, "GBP"), 500).minor).toBe(13000);
    expect(reserveOf(money(260000, "GBP"), 0).minor).toBe(0);
    expect(reserveOf(money(0, "EUR"), 500).minor).toBe(0);
  });

  it("converts to whole units conservatively", () => {
    expect(wholeUnitsUp(money(129901, "EUR"))).toBe(1300);
    expect(wholeUnitsUp(money(129900, "EUR"))).toBe(1299);
    expect(wholeUnitsDown(money(129999, "EUR"))).toBe(1299);
  });

  it("rejects unsafe or fractional amounts", () => {
    expect(() => money(Number.MAX_SAFE_INTEGER + 1, "EUR")).toThrow(RangeError);
    expect(() => money(1.5, "EUR")).toThrow(RangeError);
    expect(() => add(money(Number.MAX_SAFE_INTEGER, "EUR"), money(1, "EUR"))).toThrow(RangeError);
  });

  it("formats for a locale", () => {
    expect(formatMoney(money(129999, "EUR"), "de-DE")).toMatch(/1\.299,99\s?€/);
    expect(formatMoney(money(254500, "GBP"), "en-GB")).toBe("£2,545.00");
  });
});
