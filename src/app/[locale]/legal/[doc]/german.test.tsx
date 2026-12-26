import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LegalDocument, sectionId } from "@/components/legal-document";
import { type SiteConfig, siteConfig } from "@/config/site";
import { getLegalDoc, type LegalBlock, type LegalText, legalDocSlugs } from "@/content/legal";
import LegalPage, { generateMetadata } from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

const NOTE = "Diese Übersetzung dient der Information; maßgeblich ist die englische Fassung.";

function params(doc: string, locale = "de") {
  return { params: Promise.resolve({ locale, doc }) };
}

async function textOf(doc: string): Promise<string> {
  const { container } = render(await LegalPage(params(doc)));
  return (container.querySelector("article")?.textContent ?? "").replace(/\s+/g, " ");
}

/** The links of a paragraph, a list item or a cell. */
function links(text: LegalText): string[] {
  return typeof text === "string" ? [] : text.flatMap((part) => (typeof part === "string" ? [] : [part.href]));
}

/**
 * The skeleton of a block: its kind, how many items, rows and columns it has,
 * and where its links go. Two documents with the same skeletons say the same
 * number of things in the same places.
 */
function skeleton(block: LegalBlock): unknown {
  if (typeof block === "string" || !("type" in block)) {
    return { paragraph: links(block) };
  }
  switch (block.type) {
    case "list":
      return { list: block.items.map(links) };
    case "facts":
      return { facts: block.rows.map((row) => links(row.value)) };
    case "table":
      return { table: block.columns.length, rows: block.rows.map((row) => row.map(links)) };
  }
}

const germanTitles = {
  privacy: "Datenschutzerklärung",
  terms: "Nutzungsbedingungen",
  cookies: "Cookie-Richtlinie",
  "affiliate-disclosure": "Hinweis zu Affiliate-Links",
  imprint: "Impressum",
};

describe("German legal pages", () => {
  it.each(Object.entries(germanTitles))("calls %s by its German name, %s", async (doc, title) => {
    render(await LegalPage(params(doc)));

    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    expect((await generateMetadata(params(doc))).title).toBe(title);
  });

  it.each(legalDocSlugs)("follows the English %s section for section, with the same lists, tables and links", (slug) => {
    const english = getLegalDoc("en", slug);
    const german = getLegalDoc("de", slug);

    expect(german.updated).toBe(english.updated);
    expect(german.sections).toHaveLength(english.sections.length);
    german.sections.forEach((section, index) => {
      const toGerman = (value: unknown) => JSON.parse(JSON.stringify(value).replaceAll('"/en/', '"/de/'));
      expect(section.body.map(skeleton), section.heading).toEqual(
        toGerman(english.sections[index].body.map(skeleton)),
      );
    });
  });

  it.each(legalDocSlugs)("opens %s with the note that the English text prevails, which English pages do not carry", async (slug) => {
    render(await LegalPage(params(slug)));

    const note = screen.getByRole("note");
    expect(note).toHaveTextContent(NOTE);
    // At the top: before the first section.
    expect(
      note.compareDocumentPosition(screen.getAllByRole("heading", { level: 2 })[0]) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(getLegalDoc("en", slug).note).toBeUndefined();
  });

  it.each(legalDocSlugs)("writes %s in plain German: Sie, German quotes, no legalese, no English placeholder", async (slug) => {
    const text = await textOf(slug);

    expect(text).not.toMatch(/\b(du|dich|dein|deine|euch)\b/);
    expect(text).not.toMatch(/["!]|To be added before launch|\bnull\b|undefined/);
    expect(text).not.toMatch(/\b(nachfolgend|hiermit|vorstehend|obliegt|nebst|selbige|diesbezüglich)\b/i);
    expect(text).not.toMatch(/claude|sonnet|opus|haiku|seedream|bytedance|gpt|gemini/i);
  });

  it("dates every German page the German way", async () => {
    render(await LegalPage(params("terms")));

    expect(screen.getByText(/Zuletzt aktualisiert/)).toHaveTextContent("Zuletzt aktualisiert am 1. Dezember 2026");
  });

  it("gives every section an anchor of its own, with umlauts spelt out", () => {
    for (const slug of legalDocSlugs) {
      const ids = getLegalDoc("de", slug).sections.map((section) => sectionId(section.heading));
      expect(new Set(ids).size, slug).toBe(ids.length);
      for (const id of ids) {
        expect(id, slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      }
    }
    expect(sectionId("Übermittlung in andere Länder")).toBe("uebermittlung-in-andere-laender");
    expect(sectionId("Wie lange wir Daten aufbewahren")).toBe("wie-lange-wir-daten-aufbewahren");
  });
});

describe("German imprint", () => {
  it("gives the details § 5 DDG asks for, with the managing director still to be added", async () => {
    render(await LegalPage(params("imprint")));

    const facts = (label: string) => (screen.getByText(label).closest("div") as HTMLElement).textContent;
    expect(facts("Eingetragener Name")).toContain("Крафтбилд1 ООД");
    expect(facts("Name in lateinischer Schrift")).toContain("Kraftbuild1 Ltd");
    expect(facts("Eingetragene Anschrift")).toContain("ul. Asen Yordanov 12, Krastova Vada, Sofia, Bulgaria");
    expect(facts("Land")).toContain("Bulgarien");
    expect(facts("Registernummer (EIK)")).toContain("208377507");
    expect(facts("Umsatzsteuer-Identifikationsnummer")).toContain("BG208377507");
    expect(facts("Geschäftsführer")).toContain("Wird vor dem Start ergänzt");
    expect(screen.getByRole("link", { name: "hello@kraftbuild1.com" })).toHaveAttribute(
      "href",
      "mailto:hello@kraftbuild1.com",
    );
  });

  it("names the managing director once the owner has supplied the name", () => {
    const known: SiteConfig = { ...siteConfig, company: { ...siteConfig.company, managingDirector: "Max Muster" } };
    render(<LegalDocument doc={getLegalDoc("de", "imprint", known)} />);

    const row = screen.getByText("Geschäftsführer").closest("div") as HTMLElement;
    expect(within(row).getByText("Max Muster")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("Wird vor dem Start ergänzt");
  });

  it("would show „Wird vor dem Start ergänzt“ for every detail that is not known", () => {
    const unknown: SiteConfig = {
      ...siteConfig,
      company: { ...siteConfig.company, legalNameLatin: null, registrationNumber: null, vatNumber: null, contactEmail: null },
    };
    render(<LegalDocument doc={getLegalDoc("de", "imprint", unknown)} />);

    expect(screen.getAllByText(/Wird vor dem Start ergänzt/)).toHaveLength(5);
  });
});

describe("German privacy policy", () => {
  it("states the same facts: controller, the two laws, the processors, one day, one month, 16", async () => {
    const text = await textOf("privacy");

    expect(text).toContain("Kraftbuild1 Ltd (Крафтбилд1 ООД)");
    expect(text).toMatch(/Verantwortlicher/);
    expect(text).toMatch(/DSGVO/);
    expect(text).toMatch(/UK GDPR/);
    for (const name of ["Supabase", "Vercel", "Anthropic", "fal", "Google"]) {
      expect(text).toContain(name);
    }
    expect(text).toMatch(/einen Tag lang/);
    expect(text).toMatch(/2\.048 Pixeln/);
    expect(text).toMatch(/innerhalb eines Monats/);
    expect(text).toMatch(/unter 16 Jahren/);
    expect(text).toMatch(/Information Commissioner’s Office/);
    expect(text).toMatch(/Behörde Ihres Bundeslandes/);
    expect(text).not.toMatch(/Standardvertragsklauseln|Angemessenheitsbeschluss|Data Privacy Framework/i);
  });

  it("lists what is collected in a table with German column names", async () => {
    render(await LegalPage(params("privacy")));

    const table = screen.getByRole("table", { name: /Was wir erheben/ });
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Daten",
      "Was dazugehört",
      "Wofür wir sie verwenden",
      "Rechtsgrundlage",
    ]);
  });
});

describe("German cookie policy", () => {
  it("lists the same storage, with the real lifetimes", async () => {
    render(await LegalPage(params("cookies")));

    const table = screen.getByRole("table", { name: /Was diese Website in Ihrem Browser speichert/ });
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Name",
      "Zweck",
      "Speicherdauer",
      "Art",
    ]);
    const text = table.textContent ?? "";
    expect(text).toMatch(/400 Tage/);
    expect(text).toMatch(/10 Minuten/);
    expect(text).toContain("rl-cookie-notice");
    expect(text).toContain("rl-market");
    expect(within(table).getAllByText("Unbedingt erforderlich")).toHaveLength(5);
  });
});

describe("German terms", () => {
  it("keeps Bulgarian law, the consumer's own protection and the retailer as the seller", async () => {
    const text = await textOf("terms");

    expect(text).toMatch(/bulgarisches Recht/);
    expect(text).toMatch(/zwingenden Verbraucherschutz/);
    expect(text).toMatch(/Der Händler ist der Verkäufer/);
    expect(text).toMatch(/Messen Sie nach/);
  });
});
