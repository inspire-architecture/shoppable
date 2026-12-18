// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { LiveMarket } from "@/catalog/live-markets";
import { siteConfig } from "@/config/site";
import type { LegalBlock, LegalDoc } from "@/content/legal";
import { affiliateDisclosureDe } from "./de/affiliate-disclosure";
import { privacyDe } from "./de/privacy";
import { termsDe } from "./de/terms";
import { affiliateDisclosure } from "./en/affiliate-disclosure";
import { privacy } from "./en/privacy";
import { terms } from "./en/terms";

// The texts as they were before payments existed. With the switch off, every
// document must read exactly as it did.
const saved = JSON.parse(readFileSync("src/content/legal/__fixtures__/payments-off.json", "utf8")) as Record<
  string,
  unknown
>;

const LIVES = [
  ["off", new Set<LiveMarket>()],
  ["DE", new Set<LiveMarket>(["DE"])],
  ["both", new Set<LiveMarket>(["GB", "DE"])],
] as const;

function text(block: LegalBlock): string {
  if (typeof block === "string") return block;
  if (Array.isArray(block)) return block.map((part) => (typeof part === "string" ? part : part.text)).join("");
  if ("type" in block && block.type === "list") return block.items.map((item) => text(item)).join("\n");
  if ("type" in block && block.type === "table") return block.rows.map((row) => row.map(text).join(" | ")).join("\n");
  return JSON.stringify(block);
}

function whole(doc: LegalDoc): string {
  return doc.sections.map((s) => `${s.heading}\n${s.body.map(text).join("\n")}`).join("\n");
}

function section(doc: LegalDoc, heading: string): string {
  const found = doc.sections.find((s) => s.heading === heading);
  if (!found) throw new Error(`no section "${heading}" in ${doc.title}`);
  return found.body.map(text).join("\n");
}

const json = (doc: LegalDoc) => JSON.parse(JSON.stringify(doc)) as unknown;

describe("legal texts while payments are off", () => {
  it.each(LIVES)("terms and affiliate disclosure are unchanged, live catalogue %s", (name, live) => {
    expect(json(terms(siteConfig, live, false))).toEqual(saved[`en/terms/${name}`]);
    expect(json(termsDe(siteConfig, live, false))).toEqual(saved[`de/terms/${name}`]);
    expect(json(affiliateDisclosure(siteConfig, live, false))).toEqual(saved[`en/affiliate-disclosure/${name}`]);
    expect(json(affiliateDisclosureDe(siteConfig, live, false))).toEqual(saved[`de/affiliate-disclosure/${name}`]);
  });

  it("the privacy policy is unchanged", () => {
    expect(json(privacy(siteConfig, false))).toEqual(saved["en/privacy"]);
    expect(json(privacyDe(siteConfig, false))).toEqual(saved["de/privacy"]);
  });

  it("is off by default, as the switch is in tests", () => {
    expect(json(terms(siteConfig, new Set()))).toEqual(saved["en/terms/off"]);
    expect(json(privacy(siteConfig))).toEqual(saved["en/privacy"]);
  });
});

describe("legal texts while payments are on", () => {
  const live = new Set<LiveMarket>(["DE"]);
  const en = terms(siteConfig, live, true);
  const de = termsDe(siteConfig, live, true);

  it("the terms describe the paid packages, and keep the date of the reviewed text", () => {
    const packages = section(en, "Free allowance and paid packages");
    expect(packages).toContain("Basic");
    expect(packages).toContain("Smart Shopping");
    expect(packages).toContain("Complete Home");
    expect(packages).toMatch(/include VAT/);
    expect(packages).toContain("Stripe");
    expect(packages).toMatch(/furniture/);
    expect(en.updated).toBe(saved["en/terms/off"] && (saved["en/terms/off"] as LegalDoc).updated);
    expect(section(de, "Kostenloses Kontingent und kostenpflichtige Pakete")).toContain("Stripe");
  });

  it("the terms explain the right to cancel with the consent wording", () => {
    const cancel = section(en, "Your right to cancel");
    expect(cancel).toContain("14 days");
    expect(cancel).toContain(
      "I want my package to start immediately. I understand that once it starts I lose my right to cancel within 14 days.",
    );
    const widerruf = section(de, "Ihr Widerrufsrecht");
    expect(widerruf).toContain(
      "Ich möchte, dass mein Paket sofort beginnt. Mir ist bekannt, dass ich mit Beginn mein Widerrufsrecht von 14 Tagen verliere.",
    );
  });

  it("the terms keep statutory rights for paid packages", () => {
    expect(whole(en)).toContain(
      "The free service is provided as it is. For paid packages your statutory rights as a consumer apply.",
    );
    expect(whole(en)).not.toContain("it is free, unfinished and provided as it is");
  });

  it("the privacy policy names Stripe and Resend and says what an order keeps, and for how long", () => {
    const doc = privacy(siteConfig, true);
    const processors = section(doc, "Who processes data for us");
    expect(processors).toContain("Stripe");
    expect(processors).toContain("Resend");
    const orders = section(doc, "Orders and payments");
    expect(orders).toMatch(/10 years/);
    expect(orders).toMatch(/card/);
    expect(section(doc, "What is not active yet")).not.toMatch(/^Payments/m);
    const docDe = privacyDe(siteConfig, true);
    expect(section(docDe, "Wer Daten für uns verarbeitet")).toContain("Stripe");
    expect(section(docDe, "Bestellungen und Zahlungen")).toMatch(/10 Jahre/);
  });

  it("no text says that there are no payments", () => {
    const texts = [
      whole(en),
      whole(de),
      whole(privacy(siteConfig, true)),
      whole(privacyDe(siteConfig, true)),
      whole(affiliateDisclosure(siteConfig, live, true)),
      whole(affiliateDisclosureDe(siteConfig, live, true)),
    ];
    for (const t of texts) {
      expect(t).not.toMatch(/There are no payments|takes no payments|keine Zahlungen|is free to use and is meant|ist kostenlos und soll/);
    }
  });

  it("the affiliate disclosure says the site has free and paid parts", () => {
    expect(whole(affiliateDisclosure(siteConfig, live, true))).toContain("has free and paid parts");
    expect(whole(affiliateDisclosure(siteConfig, live, true))).toContain("retailer links may earn us a commission");
  });
});
