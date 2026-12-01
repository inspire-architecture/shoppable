import { describe, expect, it } from "vitest";
import { getDictionary } from "./get-dictionary";
import { isLocale, localeNames, localeTags, pathInLocale } from "./locales";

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

  it("has a site description that leads with the tool being in development", () => {
    const { description } = getDictionary("en").meta;

    expect(description).toMatch(/^[^.]*\bin development\./);
    expect(description).toMatch(/shows example designs/);
    expect(description).not.toMatch(/\bupload\b/i);
    expect(description.length).toBeLessThan(160);
  });
});

describe("German", () => {
  it("is a locale", () => {
    expect(isLocale("de")).toBe(true);
    expect(isLocale("DE")).toBe(false);
    expect(isLocale("de-DE")).toBe(false);
  });

  it("is written for Germany, as English is for the United Kingdom", () => {
    expect(localeTags).toEqual({ en: "en-GB", de: "de-DE" });
    expect(localeNames).toEqual({ en: "English", de: "Deutsch" });
  });
});

describe("pathInLocale", () => {
  it.each([
    ["/en", "de", "/de"],
    ["/de", "en", "/en"],
    ["/en/explore/dining-room-makeover", "de", "/de/explore/dining-room-makeover"],
    ["/de/legal/privacy", "en", "/en/legal/privacy"],
    ["/de/account/settings", "de", "/de/account/settings"],
    ["/en/admin", "de", "/de"],
    ["/en/admin/users/abc", "de", "/de"],
    ["/en/admin", "en", "/en/admin"],
    ["/en/administration", "de", "/de/administration"],
  ] as const)("turns %s, in %s, into %s", (path, target, expected) => {
    expect(pathInLocale(path, target)).toBe(expected);
  });
});
