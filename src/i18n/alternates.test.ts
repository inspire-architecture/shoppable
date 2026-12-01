import { describe, expect, it } from "vitest";
import { languageAlternates, pageAlternates } from "./alternates";

describe("languageAlternates", () => {
  it("names the page in British English, in German and, as the default, in English", () => {
    expect(languageAlternates("/explore")).toEqual({
      "en-GB": "/en/explore",
      "de-DE": "/de/explore",
      "x-default": "/en/explore",
    });
  });

  it("gives the home page without a trailing slash", () => {
    expect(languageAlternates("")).toEqual({ "en-GB": "/en", "de-DE": "/de", "x-default": "/en" });
  });

  it("makes the addresses absolute with a base", () => {
    expect(languageAlternates("/legal/imprint", "https://roomlinq.com")).toEqual({
      "en-GB": "https://roomlinq.com/en/legal/imprint",
      "de-DE": "https://roomlinq.com/de/legal/imprint",
      "x-default": "https://roomlinq.com/en/legal/imprint",
    });
  });
});

describe("pageAlternates", () => {
  it("makes the page's own language canonical and lists both", () => {
    expect(pageAlternates("de", "/tools")).toEqual({
      canonical: "/de/tools",
      languages: { "en-GB": "/en/tools", "de-DE": "/de/tools", "x-default": "/en/tools" },
    });
  });
});
