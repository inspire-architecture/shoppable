import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LocaleNotFound from "./not-found";

let current = "de";
vi.mock("next/root-params", () => ({ locale: async () => current }));

describe("404 page inside a locale", () => {
  it.each(["en", "de"])("links back to the %s home page and to Explore", async (locale) => {
    current = locale;
    render(await LocaleNotFound());

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual([`/${locale}`, `/${locale}/explore`]);
  });

  it("falls back to English for a value that is not a locale", async () => {
    current = "fr";
    render(await LocaleNotFound());

    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/en", "/en/explore"]);
  });
});
