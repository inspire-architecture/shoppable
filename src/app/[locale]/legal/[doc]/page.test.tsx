import { DEFAULT_COOKIE_OPTIONS } from "@supabase/ssr";
import { render, screen, within } from "@testing-library/react";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { UPLOAD_LIFETIME_SECONDS } from "@/agent/storage";
import { hasAuthCookie, RETURN_COOKIE, returnCookieOptions } from "@/auth/cookies";
import { LegalDocument } from "@/components/legal-document";
import { type SiteConfig, siteConfig } from "@/config/site";
import { getAllDesigns } from "@/content/designs";
import { getLegalDoc, legalDocSlugs } from "@/content/legal";
import { COOKIE_NOTICE_KEY } from "@/lib/cookie-notice";
import { MARKET_CHOICE_KEY } from "@/lib/market-choice";
import LegalPage, { generateMetadata, generateStaticParams } from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

function params(doc: string, locale = "en") {
  return { params: Promise.resolve({ locale, doc }) };
}

/** The text of a rendered document, with runs of white space made one space. */
async function textOf(doc: string): Promise<string> {
  const { container } = render(await LegalPage(params(doc)));
  return (container.querySelector("article")?.textContent ?? "").replace(/\s+/g, " ");
}

const titles: Record<string, string> = {
  privacy: "Privacy policy",
  terms: "Terms of use",
  cookies: "Cookie policy",
  "affiliate-disclosure": "Affiliate disclosure",
  imprint: "Imprint",
};

const unknownCompany: SiteConfig = {
  ...siteConfig,
  company: {
    ...siteConfig.company,
    legalNameLatin: null,
    registrationNumber: null,
    vatNumber: null,
    contactEmail: null,
  },
};

describe("legal page", () => {
  it.each(Object.entries(titles))(
    "renders the %s document with its title",
    async (doc, title) => {
      render(await LegalPage(params(doc)));

      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(
        screen.getByRole("heading", { level: 1, name: title }),
      ).toBeInTheDocument();
    },
  );

  it("generates a static page for each of the five documents", () => {
    expect(generateStaticParams().map((p) => p.doc)).toEqual(
      Object.keys(titles),
    );
    expect([...legalDocSlugs]).toEqual(Object.keys(titles));
  });

  it.each(["en", "de"])("names the page in both languages, with its %s address as canonical", async (locale) => {
    const metadata = await generateMetadata(params("imprint", locale));

    expect(metadata.alternates).toEqual({
      canonical: `/${locale}/legal/imprint`,
      languages: { "en-GB": "/en/legal/imprint", "de-DE": "/de/legal/imprint", "x-default": "/en/legal/imprint" },
    });
  });

  it("calls notFound() for an unknown document", async () => {
    const { notFound } = await import("next/navigation");

    await expect(LegalPage(params("refunds"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });

  it("calls notFound() for an unknown locale", async () => {
    await expect(LegalPage(params("privacy", "fr"))).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });

  it.each(Object.keys(titles))(
    "shows no draft banner on %s, now that the owner has approved the legal copy",
    async (doc) => {
      expect(siteConfig.legalStatus).toBe("owner-approved");
      render(await LegalPage(params(doc)));

      expect(screen.queryByText("Draft, pending legal review")).not.toBeInTheDocument();
    },
  );

  it.each(Object.keys(titles))("says on %s when the text was last updated", async (doc) => {
    render(await LegalPage(params(doc)));

    const line = screen.getByText(/Last updated/);
    expect(line).toHaveTextContent("Last updated 1 December 2026");
    expect(line.querySelector("time")).toHaveAttribute("datetime", "2026-12-01");
  });

  it("dates a German page the German way and lists the documents under their German names", async () => {
    render(await LegalPage(params("privacy", "de")));

    const line = screen.getByText(/Zuletzt aktualisiert/);
    expect(line).toHaveTextContent("Zuletzt aktualisiert am 1. Dezember 2026");
    const nav = screen.getByRole("navigation", { name: "Rechtliche Dokumente" });
    expect(within(nav).getByRole("link", { name: "Impressum" })).toHaveAttribute("href", "/de/legal/imprint");
    expect(within(nav).getByText("Datenschutzerklärung")).toHaveAttribute("aria-current", "page");
  });

  it.each(Object.keys(titles))("links from %s to the other four documents", async (doc) => {
    render(await LegalPage(params(doc)));

    const nav = screen.getByRole("navigation", { name: "Legal documents" });
    for (const other of Object.keys(titles)) {
      const link = within(nav).queryByRole("link", { name: titles[other] });
      if (other === doc) {
        expect(link).not.toBeInTheDocument();
        expect(within(nav).getByText(titles[other])).toHaveAttribute("aria-current", "page");
      } else {
        expect(link).toHaveAttribute("href", `/en/legal/${other}`);
      }
    }
  });

  it.each(["privacy", "terms"])("opens %s with a list of its sections", async (doc) => {
    render(await LegalPage(params(doc)));

    const contents = screen.getByRole("navigation", { name: "On this page" });
    const links = within(contents).getAllByRole("link");
    const headings = screen.getAllByRole("heading", { level: 2 }).filter((h) => h.id !== "legal-contents");
    expect(links.map((link) => link.textContent)).toEqual(headings.map((h) => h.textContent));
    for (const link of links) {
      const id = (link.getAttribute("href") ?? "").slice(1);
      expect(id).not.toBe("");
      expect(document.getElementById(id)?.tagName).toBe("H2");
    }
    expect(new Set(headings.map((h) => h.id)).size).toBe(headings.length);
  });

  it.each(["cookies", "affiliate-disclosure", "imprint"])(
    "has no list of sections on %s, which is short",
    async (doc) => {
      render(await LegalPage(params(doc)));

      expect(screen.queryByRole("navigation", { name: "On this page" })).not.toBeInTheDocument();
    },
  );

  it.each(Object.keys(titles))(
    "never prints a missing value, a placeholder or a draft note on %s",
    async (doc) => {
      const text = await textOf(doc);

      expect(text).not.toMatch(/\bnull\b|undefined|\[object|NaN/);
      // The managing director is the one detail not known yet; only the imprint names it.
      expect(text.match(/To be added before launch/g) ?? []).toHaveLength(doc === "imprint" ? 1 : 0);
      expect(text).not.toMatch(/\bdraft\b|reviewed by a lawyer|lorem|TODO|TBD/i);
    },
  );

  it.each(Object.keys(titles))("names no AI model on %s, only the companies", async (doc) => {
    const text = await textOf(doc);

    expect(text).not.toMatch(/claude|sonnet|opus|haiku|seedream|bytedance|gpt|gemini/i);
  });

  it.each(Object.keys(titles))("uses no exclamation marks and no legalese padding on %s", async (doc) => {
    const text = await textOf(doc);

    expect(text).not.toMatch(/!/);
    expect(text).not.toMatch(
      /\b(hereinafter|herein|hereby|aforementioned|notwithstanding|pursuant to|shall)\b/i,
    );
  });

  it.each(["privacy", "terms", "cookies", "imprint"])(
    "gives the contact address on %s as a mailto link",
    async (doc) => {
      render(await LegalPage(params(doc)));

      const links = screen.getAllByRole("link", { name: "hello@kraftbuild1.com" });
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) {
        expect(link).toHaveAttribute("href", "mailto:hello@kraftbuild1.com");
      }
    },
  );
});

describe("privacy policy", () => {
  it("says who the controller is, with the address in both forms and the contact address", async () => {
    const text = await textOf("privacy");

    expect(text).toContain("Kraftbuild1 Ltd (Крафтбилд1 ООД)");
    expect(text).toMatch(/controller/);
    expect(text).toContain("208377507");
    expect(text).toContain("ul. Asen Yordanov 12, Krastova Vada, Sofia, Bulgaria");
    expect(text).toContain("ул. „Асен Йорданов“ 12, Кръстова Вада, София, България");
    expect(text).toContain("hello@kraftbuild1.com");
  });

  it("lists what is collected, why, and the lawful basis of each", async () => {
    render(await LegalPage(params("privacy")));

    const table = screen.getByRole("table", { name: /What we collect/ });
    const rows = within(table).getAllByRole("row").slice(1);
    const basisOf = (pattern: RegExp) => {
      const row = rows.find((candidate) => pattern.test(candidate.textContent ?? ""));
      expect(row, String(pattern)).toBeDefined();
      return within(row as HTMLElement).getAllByRole("cell").at(-1)?.textContent ?? "";
    };

    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Data",
      "What it includes",
      "Why we use it",
      "Lawful basis",
    ]);
    expect(basisOf(/email address.*password/i)).toMatch(/Contract/);
    expect(basisOf(/room photos.*messages/i)).toMatch(/Contract/);
    expect(basisOf(/Saved designs/i)).toMatch(/Contract/);
    expect(basisOf(/Usage and cost records/i)).toMatch(/Legitimate interests/);
    expect(basisOf(/Page views/i)).toMatch(/Legitimate interests/);
    expect(basisOf(/link clicks/i)).toMatch(/Legitimate interests/);
  });

  it("says what an account stores and that the password is kept as a hash we cannot read", async () => {
    const text = await textOf("privacy");

    expect(text).toMatch(/email address/);
    expect(text).toMatch(/name/);
    expect(text).toMatch(/market/);
    expect(text).toMatch(/hash/);
    expect(text).toMatch(/cannot read/);
  });

  it("says how page views are counted: no cookie, no stored IP address, a code that changes daily", async () => {
    const text = await textOf("privacy");

    expect(text).toMatch(/counts page views itself/);
    expect(text).toMatch(/no cookie or other identifier is stored in your browser/);
    expect(text).toMatch(/only its host name/);
    expect(text).toMatch(/different every day/);
    expect(text).toMatch(/The IP address itself is not stored/);
    expect(text).toMatch(/Do Not Track or Global Privacy Control/);
  });

  it("says what happens to photos and messages, and what is kept with a design", async () => {
    const text = await textOf("privacy");

    expect(UPLOAD_LIFETIME_SECONDS).toBe(24 * 60 * 60);
    expect(text).toMatch(/only when you are signed in/);
    expect(text).toMatch(/for one day/);
    expect(text).toMatch(/camera's metadata/);
    expect(text).toMatch(/conversation itself is not stored by us/);
    expect(text).toMatch(/written requirements/);
    expect(text).toMatch(/private storage/);
  });

  it("names the companies that process data for us and what each one handles", async () => {
    render(await LegalPage(params("privacy")));

    const table = screen.getByRole("table", { name: /Who processes/ });
    const rowOf = (name: string) => {
      const header = within(table).getByRole("rowheader", { name });
      return header.closest("tr")?.textContent ?? "";
    };

    expect(rowOf("Supabase")).toMatch(/sign-in/i);
    expect(rowOf("Supabase")).toMatch(/database/);
    expect(rowOf("Supabase")).toMatch(/file storage/);
    expect(rowOf("Vercel")).toMatch(/hosting/i);
    expect(rowOf("Vercel")).toMatch(/request logs/);
    expect(rowOf("Anthropic")).toMatch(/messages/);
    expect(rowOf("Anthropic")).toMatch(/room photo/);
    expect(rowOf("fal")).toMatch(/room photo/);
    expect(rowOf("fal")).toMatch(/product pictures/);
    expect(rowOf("fal")).toMatch(/one day/);
    expect(rowOf("Google")).toMatch(/only if you choose/i);
  });

  it("speaks of international transfers in general terms and names no mechanism it cannot verify", async () => {
    const text = await textOf("privacy");

    expect(text).toMatch(/outside the United Kingdom and the European Economic Area/);
    expect(text).toMatch(/safeguards those providers offer/);
    expect(text).not.toMatch(/standard contractual clauses|adequacy decision|Data Privacy Framework|binding corporate rules/i);
  });

  it("says how long data is kept and what deleting the account does", async () => {
    const text = await textOf("privacy");

    expect(text).toMatch(/until you delete the account/);
    expect(text).toMatch(/Deleting the account deletes your profile, every design/);
    expect(text).toMatch(/without anything that links them to you/);
    expect(text).toMatch(/no fixed date/);
  });

  it("sets out the rights under both laws and how to use them", async () => {
    const text = await textOf("privacy");

    expect(text).toMatch(/UK GDPR/);
    expect(text).toMatch(/EU GDPR/);
    for (const right of [/access/i, /correct/i, /delet/i, /restrict/i, /portab|copy of your data/i, /object/i]) {
      expect(text).toMatch(right);
    }
    expect(text).toMatch(/within one month/);
  });

  it("says where to complain: the ICO, the local EU authority, or the Bulgarian commission", async () => {
    const text = await textOf("privacy");

    expect(text).toMatch(/Information Commissioner's Office/);
    expect(text).toMatch(/authority of the country where you live/);
    expect(text).toMatch(/Commission for Personal Data Protection/);
  });

  it("says the service is not directed at children under 16", async () => {
    expect(await textOf("privacy")).toMatch(/not directed at anyone under 16/);
  });

  it("says what is planned and not active: payments and affiliate network tracking", async () => {
    const text = await textOf("privacy");

    expect(text).toMatch(/no payments/i);
    expect(text).toMatch(/No affiliate network is connected/);
    expect(text).toMatch(/updated before/);
  });

  it("claims no advertising and no third-party analytics, and points to the cookie policy", async () => {
    render(await LegalPage(params("privacy")));
    const text = (document.querySelector("article")?.textContent ?? "").replace(/\s+/g, " ");

    expect(text).toMatch(/no advertising/i);
    expect(text).toMatch(/no third-party analytics/i);
    expect(text).not.toMatch(/sets no cookies|no accounts|access code/i);
    expect(
      within(document.querySelector("article") as HTMLElement).getAllByRole("link", {
        name: /cookie policy/i,
      })[0],
    ).toHaveAttribute("href", "/en/legal/cookies");
  });
});

describe("terms of use", () => {
  it("says the service is in development and may change or pause", async () => {
    const text = await textOf("terms");

    expect(text).toMatch(/in development/);
    expect(text).toMatch(/change|pause/);
    expect(text).toMatch(/free allowance/);
  });

  it("sets out acceptable use", async () => {
    const text = await textOf("terms");

    expect(text).toMatch(/right to upload/);
    expect(text).toMatch(/other people's private spaces/);
    expect(text).toMatch(/unlawful/);
    expect(text).toMatch(/get round the limits/);
  });

  it("says the photos stay the user's and the pictures are AI-generated illustrations", async () => {
    const text = await textOf("terms");

    expect(text).toMatch(/Your photos stay yours/);
    expect(text).toMatch(/for your own purposes/);
    expect(text).toMatch(/AI-generated illustrations/);
    expect(text).toMatch(/Measure before you buy/);
    expect(text).toMatch(/illustrative/);
  });

  it("says the retailer is the seller and handles delivery and returns", async () => {
    const text = await textOf("terms");

    expect(text).toMatch(/third-party shops/);
    expect(text).toMatch(/The retailer is the seller/);
    expect(text).toMatch(/delivery/);
    expect(text).toMatch(/returns/);
  });

  it("limits liability only as far as the law allows, and keeps consumer protections", async () => {
    const text = await textOf("terms");

    expect(text).toMatch(/Nothing in these terms limits/);
    expect(text).toMatch(/death or personal injury/);
    expect(text).toMatch(/law of Bulgaria/);
    expect(text).toMatch(/mandatory consumer protection/);
    expect(text).toMatch(/country where you live/);
  });
});

describe("affiliate disclosure", () => {
  it("states the commission, that it does not change the price, and how products are chosen", async () => {
    const text = await textOf("affiliate-disclosure");

    expect(text).toMatch(/commission/);
    expect(text).toMatch(/qualifying purchase/);
    expect(text).toMatch(/does not change the price/);
    expect(text).toMatch(/not by what a retailer pays/);
  });

  it("says where things stand, switching on whether any design links to a retailer", async () => {
    const text = await textOf("affiliate-disclosure");
    const linked = getAllDesigns().some((design) => design.items.some((item) => item.url !== null));

    expect(linked).toBe(false);
    expect(text).toMatch(/No retailer links are live yet/);
  });
});

describe("imprint", () => {
  it("gives the company's details, with the address in both forms", async () => {
    const text = await textOf("imprint");

    expect(text).toContain("Крафтбилд1 ООД");
    expect(text).toContain("Kraftbuild1 Ltd");
    expect(text).toContain("ul. Asen Yordanov 12, Krastova Vada, Sofia, Bulgaria");
    expect(text).toContain("ул. „Асен Йорданов“ 12, Кръстова Вада, София, България");
    expect(text).toContain("Bulgaria");
    expect(text).toContain("208377507");
    expect(text).toContain("BG208377507");
    expect(text).toMatch(/Responsible for the content/);
  });

  it("says that the managing director will be added before launch, while it is not known", async () => {
    render(await LegalPage(params("imprint")));

    expect(siteConfig.company.managingDirector).toBeNull();
    const row = screen.getByText("Managing director").closest("div") as HTMLElement;
    expect(within(row).getByText("To be added before launch")).toBeInTheDocument();
  });

  it("would show 'To be added before launch' for a company detail that is not known", () => {
    const { container } = render(
      <LegalDocument doc={getLegalDoc("en", "imprint", unknownCompany)} />,
    );

    expect(screen.getAllByText(/To be added before launch/)).toHaveLength(5);
    expect(container.textContent).not.toMatch(/\bnull\b|undefined/);
    expect(container.textContent).toContain(siteConfig.company.legalName);
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it.each(["privacy", "terms", "cookies"] as const)(
    "would not print 'null' on %s either while the details are unknown",
    (slug) => {
      const { container } = render(
        <LegalDocument doc={getLegalDoc("en", slug, unknownCompany)} />,
      );

      expect(container.textContent).not.toMatch(/\bnull\b|undefined/);
      expect(container.textContent).toMatch(/To be added before launch/);
    },
  );
});

describe("cookie policy", () => {
  async function rows() {
    render(await LegalPage(params("cookies")));
    const table = screen.getByRole("table", { name: /What this site stores in your browser/ });
    return {
      table,
      rowOf(name: RegExp): HTMLElement {
        const header = within(table)
          .getAllByRole("rowheader")
          .find((cell) => name.test(cell.textContent ?? ""));
        expect(header, String(name)).toBeDefined();
        return (header as HTMLElement).closest("tr") as HTMLElement;
      },
    };
  }

  it("has a column for the name, the purpose, the duration and the type", async () => {
    const { table } = await rows();

    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Name", "Purpose", "How long it lasts", "Type"]);
  });

  it("lists the session cookie under the name the code recognises, with its real lifetime", async () => {
    const { rowOf } = await rows();
    const row = rowOf(/auth-token$/);

    expect(hasAuthCookie([{ name: "sb-abcdefghijklmnop-auth-token" }])).toBe(true);
    expect(row.textContent).toMatch(/sb-<project>-auth-token/);
    expect(row.textContent).toMatch(/keeps you signed in/i);
    expect(DEFAULT_COOKIE_OPTIONS.maxAge).toBe(400 * 24 * 60 * 60);
    expect(row.textContent).toMatch(/400 days/);
    expect(row.textContent).toMatch(/sign out/);
    expect(row.textContent).toMatch(/Strictly necessary/);
  });

  it("lists the short-lived cookies of a sign-in that is under way", async () => {
    const { rowOf } = await rows();

    const verifier = rowOf(/code-verifier/);
    expect(verifier.textContent).toMatch(/Strictly necessary/);

    const back = rowOf(new RegExp(RETURN_COOKIE));
    expect(returnCookieOptions().maxAge).toBe(600);
    expect(back.textContent).toMatch(/10 minutes/);
    expect(back.textContent).toMatch(/Strictly necessary/);
  });

  it("lists the cookie notice's own entry in local storage", async () => {
    const { rowOf } = await rows();
    const row = rowOf(new RegExp(COOKIE_NOTICE_KEY));

    expect(COOKIE_NOTICE_KEY).toBe("rl-cookie-notice");
    expect(row.textContent).toMatch(/local storage/);
    expect(row.textContent).toMatch(/cookie notice/);
    expect(row.textContent).toMatch(/until you clear/i);
    expect(row.textContent).toMatch(/Strictly necessary/);
  });

  it("lists the visitor's chosen market in local storage", async () => {
    const { rowOf } = await rows();
    const row = rowOf(new RegExp(MARKET_CHOICE_KEY));

    expect(MARKET_CHOICE_KEY).toBe("rl-market");
    expect(row.textContent).toMatch(/local storage/);
    expect(row.textContent).toMatch(/market/);
    expect(row.textContent).toMatch(/until you clear/i);
    expect(row.textContent).toMatch(/Strictly necessary/);
  });

  it("lists everything: only the notice's and the market's modules touch browser storage", () => {
    const touching: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(path);
        } else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
          const code = readFileSync(path, "utf8")
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .replace(/^\s*\/\/.*$/gm, "");
          if (/\b(localStorage|sessionStorage|indexedDB)\b|document\.cookie/.test(code)) {
            touching.push(path.replaceAll("\\", "/"));
          }
        }
      }
    };
    walk(join(process.cwd(), "src"));

    expect(touching.map((path) => path.slice(path.indexOf("src/"))).sort()).toEqual([
      "src/lib/cookie-notice.ts",
      "src/lib/market-choice.ts",
    ]);
  });

  it("explains in the privacy policy how the visitor's country picks the market, and that it is not stored", async () => {
    const text = await textOf("privacy");

    expect(text).toMatch(/Your country and the shops you see/);
    expect(text).toMatch(/derived from your IP address/);
    expect(text).toMatch(/not stored/);
    expect(text).toContain(MARKET_CHOICE_KEY);
  });

  it("says plainly that there are no advertising or analytics cookies and how page views are counted", async () => {
    const text = await textOf("cookies");

    expect(text).toMatch(/no advertising cookies and no analytics cookies/);
    expect(text).toMatch(/counted without cookies/);
  });

  it("says how to clear cookies, and that consent will be asked before any non-essential cookie", async () => {
    const text = await textOf("cookies");

    expect(text).toMatch(/settings of your browser/);
    expect(text).toMatch(/signs you out/);
    expect(text).toMatch(/ask for your consent first/);
    expect(text).toMatch(/this page will change/i);
  });
});
