import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { siteConfig } from "@/config/site";
import GlobalNotFound, { metadata } from "./global-not-found";

vi.mock("next/navigation", () => ({ usePathname: () => "/fr" }));

describe("global 404 page", () => {
  it("is a whole English document, with the header and the footer", () => {
    const page = GlobalNotFound();

    expect(page.type).toBe("html");
    expect(page.props.lang).toBe("en");
    render(page.props.children.props.children[0]);
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("links back to the landing page and to Explore", () => {
    render(GlobalNotFound().props.children.props.children[0]);

    const main = screen.getByRole("main");
    expect(within(main).getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(within(main).getByRole("link", { name: "Back to the home page" })).toHaveAttribute(
      "href",
      "/en",
    );
    expect(within(main).getByRole("link", { name: /See example designs/ })).toHaveAttribute(
      "href",
      "/en/explore",
    );
  });

  it("repeats the news in German, with a link to the German home page", () => {
    render(GlobalNotFound().props.children.props.children[0]);

    const german = screen.getByText(/Diese Seite gibt es nicht\./);
    expect(german).toHaveAttribute("lang", "de");
    expect(within(german).getByRole("link", { name: "Zur deutschen Startseite" })).toHaveAttribute("href", "/de");
  });

  it("has a title with the brand and asks not to be indexed", () => {
    expect(metadata.title).toBe(`This page does not exist. · ${siteConfig.name}`);
    expect(metadata.robots).toEqual({ index: false });
  });
});
