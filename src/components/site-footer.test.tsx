import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import { SiteFooter } from "./site-footer";

const dictionary = getDictionary("en");

describe("SiteFooter", () => {
  it("links to all four legal documents", () => {
    render(<SiteFooter locale="en" />);

    for (const doc of ["privacy", "terms", "affiliate-disclosure", "imprint"]) {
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
});
