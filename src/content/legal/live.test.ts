// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { LiveMarket } from "@/catalog/live-markets";
import { siteConfig } from "@/config/site";
import type { LegalBlock, LegalDoc } from "@/content/legal";
import { affiliateDisclosureDe } from "./de/affiliate-disclosure";
import { termsDe } from "./de/terms";
import { affiliateDisclosure } from "./en/affiliate-disclosure";
import { terms } from "./en/terms";

const OFF = new Set<LiveMarket>();
const DE = new Set<LiveMarket>(["DE"]);
const BOTH = new Set<LiveMarket>(["GB", "DE"]);

function text(block: LegalBlock): string {
  if (typeof block === "string") return block;
  if (Array.isArray(block)) return block.map((part) => (typeof part === "string" ? part : part.text)).join("");
  if ("type" in block && block.type === "list") return block.items.map((item) => text(item)).join("\n");
  return JSON.stringify(block);
}

function section(doc: LegalDoc, heading: string): string {
  const found = doc.sections.find((s) => s.heading === heading);
  if (!found) throw new Error(`no section "${heading}" in ${doc.title}`);
  return found.body.map(text).join("\n");
}

function whole(doc: LegalDoc): string {
  return doc.sections.map((s) => `${s.heading}\n${s.body.map(text).join("\n")}`).join("\n");
}

const EN_LIVE = [
  "In Germany, the products the tools place are real offers from the retailers named with them, reached through affiliate links.",
  "The retailer is the seller, and its own website is what counts: name, price, stock and delivery are as the retailer last reported them and can change before you buy.",
  "We never buy anything on your behalf.",
];
const EN_GB_STILL_DEMO =
  "In the United Kingdom, the products remain illustrative: they are not offers, no retailer sells them through this site, and they have no links.";
const DE_LIVE = [
  "In Deutschland sind die Produkte, die die Werkzeuge platzieren, echte Angebote der jeweils genannten Händler, erreichbar über Affiliate-Links.",
  "Verkäufer ist der Händler, und es gilt seine eigene Website: Name, Preis, Verfügbarkeit und Lieferung entsprechen dem zuletzt vom Händler gemeldeten Stand und können sich vor dem Kauf ändern.",
  "Wir kaufen niemals etwas in Ihrem Namen.",
];
const DE_GB_STILL_DEMO =
  "Im Vereinigten Königreich bleiben die Produkte illustrativ: Sie sind keine Angebote, kein Händler verkauft sie über diese Website, und sie haben keine Links.";

describe("legal texts with no market switched on", () => {
  it("are today's texts", () => {
    expect(terms(siteConfig, OFF)).toEqual(terms(siteConfig));
    expect(section(terms(siteConfig, OFF), "Example designs and demo products")).toContain("come from a demo catalogue");
    expect(whole(terms(siteConfig, OFF))).toContain("No retailer links are live yet.");
    expect(section(termsDe(siteConfig, OFF), "Beispielentwürfe und Demo-Produkte")).toContain("Demo-Katalog");
    expect(whole(affiliateDisclosure(siteConfig, OFF))).toContain("No retailer links are live yet.");
    expect(whole(affiliateDisclosureDe(siteConfig, OFF))).toContain("Es sind noch keine Links zu Händlern aktiv.");
    for (const doc of [terms(siteConfig, OFF), termsDe(siteConfig, OFF)]) {
      expect(whole(doc)).not.toContain(EN_LIVE[2]);
      expect(whole(doc)).not.toContain(DE_LIVE[2]);
    }
  });
});

describe("terms with a market switched on", () => {
  it("English, Germany on: real offers there, illustrative in the United Kingdom", () => {
    const doc = terms(siteConfig, DE);
    const body = section(doc, "Example designs and products");
    expect(body).toContain("Germany");
    for (const sentence of [...EN_LIVE, EN_GB_STILL_DEMO]) expect(body).toContain(sentence);
    expect(whole(doc)).not.toContain("demo catalogue");
    expect(whole(doc)).not.toContain("No retailer links are live yet");
    expect(whole(doc)).not.toContain("When links to shops are added");
  });

  it("English, both markets on: no market left illustrative", () => {
    const body = section(terms(siteConfig, BOTH), "Example designs and products");
    expect(body).toContain("Germany");
    expect(body).toContain("United Kingdom");
    expect(body).toContain(EN_LIVE[1]);
    expect(body).not.toContain("remain illustrative");
  });

  it("German, Germany on: the same structure", () => {
    const doc = termsDe(siteConfig, DE);
    const body = section(doc, "Beispielentwürfe und Produkte");
    for (const sentence of [...DE_LIVE, DE_GB_STILL_DEMO]) expect(body).toContain(sentence);
    expect(whole(doc)).not.toContain("Demo-Katalog");
    expect(whole(doc)).not.toContain("Es sind noch keine Links zu Händlern aktiv");
    expect(whole(doc)).not.toContain("Sobald es Links zu Shops gibt");
  });

  it("German, both markets on: no market left illustrative", () => {
    const body = section(termsDe(siteConfig, BOTH), "Beispielentwürfe und Produkte");
    expect(body).toContain(DE_LIVE[1]);
    expect(body).not.toContain("bleiben die Produkte illustrativ");
  });

  it("the English and German texts have the same sections", () => {
    for (const live of [OFF, DE, BOTH]) {
      expect(termsDe(siteConfig, live).sections.length).toBe(terms(siteConfig, live).sections.length);
    }
  });
});

describe("affiliate disclosure with a market switched on", () => {
  it("says that links are live, in both languages", () => {
    expect(whole(affiliateDisclosure(siteConfig, DE))).toContain(
      "Some of the designs on this site link to retailers. Those links are affiliate links as described above.",
    );
    expect(whole(affiliateDisclosure(siteConfig, DE))).not.toContain("No retailer links are live yet.");
    expect(whole(affiliateDisclosureDe(siteConfig, DE))).toContain(
      "Einige Entwürfe auf dieser Website verlinken auf Händler.",
    );
  });
});
