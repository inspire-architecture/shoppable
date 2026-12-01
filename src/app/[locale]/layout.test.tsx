import { render, screen, within } from "@testing-library/react";
import { notFound } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { siteConfig } from "@/config/site";
import LocaleLayout, { dynamicParams, generateStaticParams } from "./layout";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  // The header's account control reads the current path.
  usePathname: () => "/en",
}));

function props(locale: string) {
  return {
    children: <p>Page content</p>,
    params: Promise.resolve({ locale }),
  };
}

describe("locale layout", () => {
  beforeEach(() => {
    vi.mocked(notFound).mockClear();
  });

  it("generates one static entry per configured locale", () => {
    expect(generateStaticParams()).toEqual(
      siteConfig.locales.map((locale) => ({ locale })),
    );
  });

  it("serves the static 404 page for any locale that was not generated", () => {
    expect(dynamicParams).toBe(false);
  });

  it("calls notFound() for an unknown locale", async () => {
    await expect(LocaleLayout(props("fr"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("wraps the page in the header, main and footer for a known locale", async () => {
    render(await LocaleLayout(props("en")));

    expect(notFound).not.toHaveBeenCalled();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("Page content");
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("ends with the cookie notice, which links to the cookie policy", async () => {
    localStorage.clear();
    render(await LocaleLayout(props("en")));

    const notice = screen.getByRole("region", { name: "Cookies" });
    expect(within(notice).getByRole("link", { name: "Cookie policy" })).toHaveAttribute(
      "href",
      "/en/legal/cookies",
    );
    // After the footer in the document, so it is last in the tab order.
    expect(
      screen.getByRole("contentinfo").compareDocumentPosition(notice) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
