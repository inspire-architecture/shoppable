import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { siteConfig } from "@/config/site";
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
    "shows the draft banner on %s while the legal copy is unreviewed",
    async (doc) => {
      expect(siteConfig.legalReviewed).toBe(false);
      render(await LegalPage(params(doc)));

      expect(screen.getByText("Draft, pending legal review")).toBeInTheDocument();
    },
  );

  it("shows 'To be added before launch' for each unknown company field on the imprint", async () => {
    const unknown = Object.values(siteConfig.company).filter(
      (value) => value === null,
    );
    expect(unknown).toHaveLength(5);

    const { container } = render(await LegalPage(params("imprint")));

    expect(screen.getAllByText(/To be added before launch/)).toHaveLength(5);
    expect(container.textContent).not.toMatch(/null|undefined/);
    expect(container.textContent).toContain(siteConfig.company.legalName);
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

  it("says what an account stores and that the text is a draft", async () => {
    const { container } = render(await LegalPage(params("privacy")));
    const text = container.textContent ?? "";

    expect(text).toMatch(/your email address/);
    expect(text).toMatch(/your name/);
    expect(text).toMatch(/salted hash/);
    expect(text).toMatch(/the room photo you uploaded/);
    expect(text).toMatch(/the picture that was made from it/);
    expect(text).toMatch(/Deleting the account deletes your profile, every design/);
    expect(text).toMatch(/draft/);
    expect(text).toMatch(/has not been reviewed by a lawyer/);
  });

  it("never prints a missing value as 'null' on any document", async () => {
    for (const doc of Object.keys(titles)) {
      const { container, unmount } = render(await LegalPage(params(doc)));
      expect(container.textContent).not.toMatch(/null|undefined/);
      unmount();
    }
  });
});
