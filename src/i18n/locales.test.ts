import { describe, expect, it } from "vitest";
import { getDictionary } from "./get-dictionary";
import { isLocale } from "./locales";

describe("isLocale", () => {
  it("accepts a supported locale", () => {
    expect(isLocale("en")).toBe(true);
  });

  it("rejects an unsupported locale", () => {
    expect(isLocale("fr")).toBe(false);
  });

  it("rejects look-alikes and inherited property names", () => {
    expect(isLocale("EN")).toBe(false);
    expect(isLocale("")).toBe(false);
    expect(isLocale("toString")).toBe(false);
  });
});

describe("getDictionary", () => {
  it("returns the English copy with a label for the explore link", () => {
    const label = getDictionary("en").nav.explore;
    expect(typeof label).toBe("string");
    expect(label.length).toBeGreaterThan(0);
  });
});
