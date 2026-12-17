import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { siteConfig } from "@/config/site";
import { hasToolsRoute } from "@/lib/routes";
import { SiteHeader } from "./site-header";

vi.mock("@/lib/routes", () => ({
  hasToolsRoute: vi.fn(() => false),
  hasToolPageRoute: vi.fn(() => false),
}));

/** The links of the main navigation, without the language switch at the end of its menu. */
function navLinks() {
  const nav = screen.getByRole("navigation", { name: "Main" });
  return within(nav.querySelector(".nav-list") as HTMLElement)
    .getAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);
}

describe("SiteHeader", () => {
  beforeEach(() => {
    vi.mocked(hasToolsRoute).mockReturnValue(false);
  });

  it("is the banner and links the wordmark to the home page", () => {
    render(<SiteHeader locale="en" />);

    const banner = screen.getByRole("banner");
    const home = within(banner).getByRole("link", {
      name: `${siteConfig.name} home page`,
    });
    expect(home).toHaveAttribute("href", "/en");
    expect(home).toHaveTextContent(siteConfig.name);
  });

  it("renders a navigation landmark with links to Explore, How it works and Questions", () => {
    render(<SiteHeader locale="en" />);

    expect(navLinks()).toEqual([
      ["Explore", "/en/explore"],
      ["How it works", "/en#how-it-works"],
      ["Questions", "/en#questions"],
    ]);
  });

  it("leaves out the Tools link while the tools route does not exist", () => {
    render(<SiteHeader locale="en" />);

    expect(screen.queryByRole("link", { name: "Tools" })).toBeNull();
  });

  it("links to Tools, after Explore, once the tools route exists", () => {
    vi.mocked(hasToolsRoute).mockReturnValue(true);
    render(<SiteHeader locale="en" />);

    expect(navLinks()).toEqual([
      ["Explore", "/en/explore"],
      ["Tools", "/en/tools"],
      ["How it works", "/en#how-it-works"],
      ["Questions", "/en#questions"],
    ]);
  });

  it("says that the product is in development", () => {
    render(<SiteHeader locale="en" />);

    expect(within(screen.getByRole("banner")).getByText("In development")).toBeInTheDocument();
  });

  it("offers Sign in outside the main navigation, after the status", () => {
    render(<SiteHeader locale="en" />);

    const banner = screen.getByRole("banner");
    const account = within(banner).getByRole("navigation", { name: "Account" });
    const signIn = within(account).getByRole("link", { name: "Sign in" });
    expect(signIn).toHaveAttribute("href", "/en/sign-in");
    expect(
      within(banner).getByText("In development").compareDocumentPosition(signIn) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(navLinks().map(([label]) => label)).not.toContain("Sign in");
  });

  it("has a language switch in the bar, before the account control, and one at the end of the menu", () => {
    render(<SiteHeader locale="en" />);

    const banner = screen.getByRole("banner");
    // The stylesheet shows the one in the bar from 768px and the one in the menu below that.
    const [inMenu, inBar] = within(banner).getAllByRole("navigation", { name: "Language" });
    expect(inBar).toHaveClass("lang-switch-bar");
    expect(inMenu).toHaveClass("lang-switch-panel");
    expect(inMenu.closest(".nav-panel")).not.toBeNull();
    for (const languages of [inMenu, inBar]) {
      expect(within(languages).getByRole("link", { name: "Deutsch" })).toHaveAttribute("href", "/de");
    }
    expect(
      inBar.compareDocumentPosition(within(banner).getByRole("navigation", { name: "Account" })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(navLinks().map(([label]) => label)).not.toContain("Deutsch");
  });

  it("links the German header to German pages", () => {
    vi.mocked(hasToolsRoute).mockReturnValue(true);
    render(<SiteHeader locale="de" />);

    const nav = screen.getByRole("navigation", { name: "Hauptmenü" });
    expect(
      within(nav.querySelector(".nav-list") as HTMLElement)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Entdecken", "/de/explore"],
      ["Werkzeuge", "/de/tools"],
      ["So funktioniert’s", "/de#how-it-works"],
      ["Fragen", "/de#questions"],
    ]);
    for (const languages of screen.getAllByRole("navigation", { name: "Sprache" })) {
      expect(within(languages).getByRole("link", { name: "English" })).toHaveAttribute("href", "/en");
    }
    expect(within(screen.getByRole("banner")).getByText("In Entwicklung")).toBeInTheDocument();
  });

  it("opens and closes the menu of the compact bar with its button", () => {
    render(<SiteHeader locale="en" />);

    const button = screen.getByRole("button", { name: "Open menu" });
    const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("data-open", "false");

    fireEvent.click(button);

    expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(panel).toHaveAttribute("data-open", "true");

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(panel).toHaveAttribute("data-open", "false");
  });

  it("closes the menu when a link in it is followed", () => {
    render(<SiteHeader locale="en" />);

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.click(screen.getByRole("link", { name: "Questions" }));

    expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});
