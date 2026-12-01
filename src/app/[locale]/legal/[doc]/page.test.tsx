import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LegalDocument } from "@/components/legal-document";
import { type SiteConfig, siteConfig } from "@/config/site";
import { getLegalDoc } from "@/content/legal";
import LegalPage, { generateStaticParams } from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

function params(doc: string, locale = "en") {
  return { params: Promise.resolve({ locale, doc }) };
}

const titles: Record<string, string> = {
  privacy: "Privacy policy",
  terms: "Terms of use",
  "affiliate-disclosure": "Affiliate disclosure",
  imprint: "Imprint",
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

  it("generates a static page for each of the four documents", () => {
    expect(generateStaticParams().map((p) => p.doc)).toEqual(
      Object.keys(titles),
    );
  });

  it("calls notFound() for an unknown document", async () => {
    const { notFound } = await import("next/navigation");

    await expect(LegalPage(params("cookies"))).rejects.toThrow("NEXT_NOT_FOUND");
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

  it("gives the company's details on the imprint, with the address in both forms", async () => {
    const { container } = render(await LegalPage(params("imprint")));
    const text = container.textContent ?? "";

    expect(text).toContain("Крафтбилд1 ООД");
    expect(text).toContain("Kraftbuild1 Ltd");
    expect(text).toContain("ul. Asen Yordanov 12, Krastova Vada, Sofia, Bulgaria");
    expect(text).toContain("ул. „Асен Йорданов“ 12, Кръстова Вада, София, България");
    expect(text).toContain("208377507");
    expect(text).toContain("BG208377507");
    expect(text).not.toMatch(/To be added before launch/);
    expect(text).not.toMatch(/null|undefined/);
  });

  it.each(["imprint", "privacy"])("gives the contact address on %s as a mailto link", async (doc) => {
    render(await LegalPage(params(doc)));

    const links = screen.getAllByRole("link", { name: "hello@kraftbuild1.com" });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link).toHaveAttribute("href", "mailto:hello@kraftbuild1.com");
    }
  });

  it("would show 'To be added before launch' for a company detail that is not known", () => {
    const unknown: SiteConfig = {
      ...siteConfig,
      company: {
        ...siteConfig.company,
        legalNameLatin: null,
        registrationNumber: null,
        vatNumber: null,
        contactEmail: null,
      },
    };

    const { container } = render(
      <LegalDocument doc={getLegalDoc("en", "imprint", unknown)} />,
    );

    expect(screen.getAllByText(/To be added before launch/)).toHaveLength(4);
    expect(container.textContent).not.toMatch(/null|undefined/);
    expect(container.textContent).toContain(siteConfig.company.legalName);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("states the commission and that it does not change the price", async () => {
    const { container } = render(await LegalPage(params("affiliate-disclosure")));

    expect(container.textContent).toMatch(/commission/);
    expect(container.textContent).toMatch(/qualifying purchase/);
    expect(container.textContent).toMatch(/does not change the price/);
  });

  it("says which cookies the site sets and that none is for analytics or advertising", async () => {
    const { container } = render(await LegalPage(params("privacy")));

    expect(container.textContent).not.toMatch(/sets no cookies|no accounts|No account is created/);
    expect(container.textContent).toMatch(/only cookies .* keep you signed in/);
    expect(container.textContent).toMatch(/strictly necessary/);
    expect(container.textContent).toMatch(/no third-party analytics, no advertising and no tracking scripts/);
    expect(container.textContent).toMatch(/server logs/);
  });

  it("says how the site counts page views, and that the IP address is not stored", async () => {
    const { container } = render(await LegalPage(params("privacy")));
    const text = container.textContent ?? "";

    expect(text).toMatch(/counts page views itself/);
    expect(text).toMatch(/no cookie or other identifier is stored in your browser/);
    expect(text).toMatch(/only its host name/);
    expect(text).toMatch(/changes every day/);
    expect(text).toMatch(/The IP address itself is not stored/);
    expect(text).toMatch(/Do Not Track or Global Privacy Control/);
  });

  it("says that the tools need an account, what is recorded when they are used, and that link clicks are recorded", async () => {
    const { container } = render(await LegalPage(params("privacy")));
    const text = container.textContent ?? "";

    expect(text).not.toMatch(/access code/i);
    expect(text).toMatch(/work only for a signed-in account/);
    expect(text).toMatch(/what the use cost us/);
    expect(text).toMatch(/records that the link was followed/);
  });

  it("says what an account stores, and no longer calls the text a draft", async () => {
    const { container } = render(await LegalPage(params("privacy")));
    const text = container.textContent ?? "";

    expect(text).toMatch(/your email address/);
    expect(text).toMatch(/your name/);
    expect(text).toMatch(/salted hash/);
    expect(text).toMatch(/the room photo you uploaded/);
    expect(text).toMatch(/the picture that was made from it/);
    expect(text).toMatch(/Deleting the account deletes your profile, every design/);
    expect(text).not.toMatch(/draft/i);
    expect(text).not.toMatch(/reviewed by a lawyer/);
  });

  it("never prints a missing value as 'null' on any document", async () => {
    for (const doc of Object.keys(titles)) {
      const { container, unmount } = render(await LegalPage(params(doc)));
      expect(container.textContent).not.toMatch(/null|undefined/);
      unmount();
    }
  });
});
