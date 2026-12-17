import { describe, expect, it } from "vitest";
import type { Dictionary } from "@/i18n/get-dictionary";
import { de } from "./de";
import { en } from "./en";

const { cookieNotice, ...withoutCookieNotice } = de;
// @ts-expect-error A dictionary that lacks a key of the English one does not typecheck.
const lacking: Dictionary = withoutCookieNotice;
// @ts-expect-error Nor does one with a key the English one does not have.
const adding: Dictionary = { ...de, nav: { ...de.nav, extra: "Extra" } };
// @ts-expect-error Nor one whose value has another type.
const mistyped: Dictionary = { ...de, design: { ...de.design, pieces: "Teile" } };
void [cookieNotice, lacking, adding, mistyped];

/** Sample arguments for the dictionary's functions: numbers read well in every template. */
const ARGS = [7, 12, 30];

/**
 * Every string of a dictionary with its path. A function is called with the
 * sample arguments and stands for the string it returns.
 */
function strings(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") {
    return [[path, value]];
  }
  if (typeof value === "function") {
    return [[`${path}()`, String((value as (...args: number[]) => unknown)(...ARGS))]];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => strings(item, `${path}[${index}]`));
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => strings(item, path === "" ? key : `${path}.${key}`));
  }
  return [];
}

/** The shape alone: every path, with the kind of value at it. */
function shape(value: unknown, path = ""): string[] {
  if (Array.isArray(value)) {
    return [`${path}: array(${value.length})`, ...value.flatMap((item, index) => shape(item, `${path}[${index}]`))];
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => shape(item, path === "" ? key : `${path}.${key}`));
  }
  return [`${path}: ${typeof value}`];
}

/**
 * The German values that may read exactly like the English ones: the brand
 * name, units and number formats, proper nouns, and words that are the same
 * in both languages. Each is listed by its path, with the reason.
 */
const SAME_IN_BOTH: Record<string, string> = {
  "cookieNotice.label": "“Cookies” is the German word too",
  "cookieNotice.ok": "OK",
  "tools.workspace.brief.counter": "a number format: “{count} / {max}”",
  "demo.categories.sofa": "“Sofa” is the German word too",
  "shoppingList.categories.sofa": "“Sofa” is the German word too",
  "demo.styleOptions[0]": "the style “Modern” has the same name in German",
  "demo.styleOptions[2]": "“Japandi”, a proper noun",
  "landing.features.tiles.budget.label": "“Budget” is the German word too",
  "demo.budget": "“Budget” is the German word too",
  "tools.controls.budget": "“Budget” is the German word too",
  "tools.workspace.brief.budget": "“Budget” is the German word too",
  "account.overview.name": "“Name” is the German word too",
  "account.settings.name": "“Name” is the German word too",
};

const english = new Map(strings(en));
const german = strings(de);

describe("German dictionary", () => {
  it("has exactly the shape of the English one, down to the length of every list", () => {
    expect(shape(de)).toEqual(shape(en));
  });

  it("translates every value, apart from an explicit list", () => {
    const same = german
      // A legal link names a page by its slug, which is not copy.
      .filter(([path, text]) => english.get(path) === text && !path.endsWith(".legalLink"))
      .map(([path]) => path)
      .filter((path) => !(path in SAME_IN_BOTH));

    expect(same).toEqual([]);
  });

  it("lists only values that really are the same in both", () => {
    const values = new Map(german);
    for (const path of Object.keys(SAME_IN_BOTH)) {
      expect(values.has(path), path).toBe(true);
      expect(values.get(path), path).toBe(english.get(path));
    }
  });

  it("keeps every placeholder of the English value", () => {
    for (const [path, text] of german) {
      const placeholders = (value: string) => (value.match(/\{[a-z]+\}/gi) ?? []).sort();
      expect(placeholders(text), path).toEqual(placeholders(english.get(path) ?? ""));
    }
  });

  it("marks at most one phrase for emphasis, where the English value marks one", () => {
    for (const [path, text] of german) {
      const marks = (value: string) => (value.match(/\*/g) ?? []).length;
      expect(marks(text), path).toBe(marks(english.get(path) ?? ""));
    }
  });

  it("addresses the reader as “Sie”, never as “du”", () => {
    for (const [path, text] of german) {
      expect(text, path).not.toMatch(/\b(du|dich|dir|dein|deine|deinen|deinem|deiner|euch|euer)\b/);
    }
  });

  it("uses German typography: „…“ quotation marks, no straight quotes, no three dots", () => {
    for (const [path, text] of german) {
      expect(text, path).not.toMatch(/["'”]|\.\.\./);
      // Every „ is closed by a “, and a “ never opens.
      expect((text.match(/„/g) ?? []).length, path).toBe((text.match(/“/g) ?? []).length);
    }
    expect(de.landing.features.tiles.budget.body).toContain("„ab“");
  });

  it("uses no exclamation marks", () => {
    for (const [path, text] of german) {
      expect(text, path).not.toMatch(/!/);
    }
  });

  it("does not say that the tool can be used today", () => {
    for (const [path, text] of german) {
      expect(text, path).not.toMatch(
        /\b(jetzt (verfügbar|starten|loslegen|testen|ausprobieren)|gleich loslegen|kostenlos testen|ab sofort)\b/i,
      );
    }
    expect(de.landing.hero.label).toMatch(/In Entwicklung/);
    expect(de.landing.hero.promise).toMatch(/in Entwicklung/);
    expect(de.landing.tools.intro).toMatch(/noch nicht genutzt werden/);
    expect(de.tools.intro).toMatch(/in Entwicklung und lassen sich nur mit einem Konto nutzen/);
    expect(de.meta.description).toMatch(/^[^.]*in Entwicklung befindet\./);
    expect(de.meta.description.length).toBeLessThan(170);
  });

  it("claims no partners, users, ratings or reviews", () => {
    for (const [path, text] of german) {
      expect(text, path).not.toMatch(
        /\b(Partner(?!schaften, die wir nennen)|vertrauen uns|Kunden lieben|Kundenstimmen|Bewertung|bewertet|Sterne|Testimonial|Erfahrungsberichte)\b/i,
      );
    }
  });

  it("never tells a visitor whether an email address has an account", () => {
    for (const [path, text] of strings(de.auth, "auth")) {
      expect(text, path).not.toMatch(
        /bereits registriert|existiert bereits|schon vergeben|kein Konto (mit|für)|nicht registriert|existiert nicht|unbekannte (E-Mail|Adresse)|falsches Passwort/i,
      );
    }
  });

  it("keeps the labels of client components to strings", () => {
    for (const part of [de.demo, de.tools.workspace, de.auth, de.cookieNotice]) {
      expect(JSON.parse(JSON.stringify(part))).toEqual(part);
    }
  });

  it("names the five legal documents as German readers expect them", () => {
    expect(de.footer.legal).toEqual({
      privacy: "Datenschutzerklärung",
      terms: "Nutzungsbedingungen",
      cookies: "Cookie-Richtlinie",
      "affiliate-disclosure": "Hinweis zu Affiliate-Links",
      imprint: "Impressum",
    });
  });
});
