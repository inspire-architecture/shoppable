import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import { SiteFooter } from "./site-footer";

const dictionary = getDictionary("en");

describe("SiteFooter", () => {
  it("links to all five legal documents, the cookie policy among them", () => {
    render(<SiteFooter locale="en" />);

    expect(screen.getByRole("link", { name: "Cookie policy" })).toHaveAttribute(
      "href",
      "/en/legal/cookies",
    );
    for (const doc of ["privacy", "terms", "cookies", "affiliate-disclosure", "imprint"]) {
      const links = screen
        .getAllByRole("link")
        .filter((link) => link.getAttribute("href") === `/en/legal/${doc}`);
      expect(links, `link to /en/legal/${doc}`).toHaveLength(1);
    }
  });

  it("states the affiliate note", () => {
    render(<SiteFooter locale="en" />);

    expect(dictionary.footer.affiliateNote).not.toBe("");
    expect(screen.getByText(dictionary.footer.affiliateNote)).toBeInTheDocument();
  });

  it("names the operating company", () => {
    render(<SiteFooter locale="en" />);

    expect(
      screen.getAllByText(siteConfig.company.legalName, { exact: false }).length,
    ).toBeGreaterThan(0);
  });

  it("gives the company's name in Latin script first, then as it is registered", () => {
    render(<SiteFooter locale="en" />);

    expect(screen.getByText("Kraftbuild1 Ltd (Крафтбилд1 ООД)")).toBeInTheDocument();
  });

  it("ends with the language switch", () => {
    render(<SiteFooter locale="en" />);

    const languages = screen.getByRole("navigation", { name: "Language" });
    expect(screen.getByRole("link", { name: "Deutsch" })).toHaveAttribute("href", "/de");
    expect(languages.compareDocumentPosition(screen.getByText(dictionary.footer.affiliateNote))).toBe(
      Node.DOCUMENT_POSITION_PRECEDING,
    );
  });

  it("names the company's country in German on German pages", () => {
    render(<SiteFooter locale="de" />);

    expect(screen.getByText("Betrieben von", { exact: false })).toHaveTextContent(
      "Betrieben von Kraftbuild1 Ltd (Крафтбилд1 ООД), Bulgarien",
    );
  });

  it("links the German footer to German pages", () => {
    render(<SiteFooter locale="de" />);

    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href") ?? "");
    expect(hrefs.filter((href) => !href.startsWith("/de"))).toEqual(["/en"]);
  });

  it("shows no email address: the contact address is on the legal pages only", () => {
    const { container } = render(<SiteFooter locale="en" />);

    expect(container.textContent).not.toContain("@");
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });
});
