import { describe, expect, it } from "vitest";
import { negotiateLocale } from "./negotiate";

describe("negotiateLocale", () => {
  it.each([
    ["de-DE", "de"],
    ["de", "de"],
    ["de-AT,de;q=0.9,en;q=0.8", "de"],
    ["DE-de", "de"],
    ["en-GB", "en"],
    ["en-US,en;q=0.9", "en"],
    ["en-GB,de;q=0.9", "en"],
    ["de;q=0.5,en;q=0.9", "en"],
    ["fr-FR,fr;q=0.9,de;q=0.8", "de"],
    ["fr-FR,fr;q=0.9,en;q=0.8,de;q=0.7", "en"],
  ])("sends %j to %s", (header, locale) => {
    expect(negotiateLocale(header)).toBe(locale);
  });

  it.each([null, undefined, "", "*", "fr", "es-ES,it;q=0.5", "de;q=0", "garbage;;;", "deutsch"])(
    "falls back to English for %j",
    (header) => {
      expect(negotiateLocale(header)).toBe("en");
    },
  );
});
