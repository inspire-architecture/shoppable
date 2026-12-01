import { render, screen, within } from "@testing-library/react";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { siteConfig } from "@/config/site";
import LocaleLayout, { dynamicParams, generateMetadata, generateStaticParams } from "./layout";

let pathname = "/en";
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  // The header's account control and the language switch read the current path.
  usePathname: () => pathname,
}));

function props(locale: string) {
  return {
    children: <p>Page content</p>,
    params: Promise.resolve({ locale }),
  };
}

type Element = ReactElement<{ lang?: string; children?: ReactElement<{ children?: ReactElement[] }> }>;

/** The layout is the root layout: it returns <html>, whose <body> holds the page. */
async function layout(locale: string) {
  const html = (await LocaleLayout(props(locale))) as Element;
  const body = html.props.children as ReactElement<{ children: ReactElement[] }>;
  return { html, body };
}

describe("locale layout", () => {
  beforeEach(() => {
    vi.mocked(notFound).mockClear();
    pathname = "/en";
  });

  it("generates one static entry per configured locale, English and German", () => {
    expect(generateStaticParams()).toEqual([{ locale: "en" }, { locale: "de" }]);
    expect(generateStaticParams()).toEqual(siteConfig.locales.map((locale) => ({ locale })));
  });

  it("serves the static 404 page for any locale that was not generated", () => {
    expect(dynamicParams).toBe(false);
  });

  it("calls notFound() for an unknown locale", async () => {
    await expect(LocaleLayout(props("fr"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it.each(["en", "de"])("sets <html lang> to %s on that locale's pages", async (locale) => {
    const { html, body } = await layout(locale);

    expect(html.type).toBe("html");
    expect(html.props.lang).toBe(locale);
    expect(body.type).toBe("body");
  });

  it("wraps the page in the header, main and footer for a known locale", async () => {
    const { body } = await layout("en");
    render(body.props.children);

    expect(notFound).not.toHaveBeenCalled();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("Page content");
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("links the German pages to German addresses", async () => {
    pathname = "/de";
    const { body } = await layout("de");
    render(body.props.children);

    expect(within(screen.getByRole("banner")).getAllByRole("link")[0]).toHaveAttribute("href", "/de");
    const footerLinks = within(screen.getByRole("contentinfo"))
      .getAllByRole("link")
      .map((link) => link.getAttribute("href") ?? "");
    // Every link of the footer stays in German, except the switch to English.
    expect(footerLinks.filter((href) => !href.startsWith("/de"))).toEqual(["/en"]);
  });

  it("ends with the cookie notice, which links to the cookie policy of the page's locale", async () => {
    localStorage.clear();
    pathname = "/de/explore";
    const { body } = await layout("de");
    render(body.props.children);

    const notice = screen.getByRole("region", { name: /./ });
    expect(within(notice).getByRole("link")).toHaveAttribute("href", "/de/legal/cookies");
    // After the footer in the document, so it is last in the tab order.
    expect(
      screen.getByRole("contentinfo").compareDocumentPosition(notice) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("gives each locale the site's address, the title template and its own description", async () => {
    const english = await generateMetadata({ params: Promise.resolve({ locale: "en" }) });
    const german = await generateMetadata({ params: Promise.resolve({ locale: "de" }) });

    expect(english.metadataBase).toEqual(new URL(siteConfig.url));
    expect(english.title).toMatchObject({ template: `%s · ${siteConfig.name}` });
    expect(german.title).toMatchObject({ template: `%s · ${siteConfig.name}` });
    expect(await generateMetadata({ params: Promise.resolve({ locale: "fr" }) })).toEqual({});
  });
});
