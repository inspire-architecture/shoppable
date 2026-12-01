import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageSwitch } from "./language-switch";

let pathname: string | null = "/en";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

function links() {
  const nav = screen.getByRole("navigation", { name: "Language" });
  return within(nav).queryAllByRole("link");
}

describe("LanguageSwitch", () => {
  beforeEach(() => {
    pathname = "/en";
  });

  it.each([
    ["/en", "/de"],
    ["/en/explore", "/de/explore"],
    ["/en/explore/compact-living-room", "/de/explore/compact-living-room"],
    ["/en/tools/wall-texture", "/de/tools/wall-texture"],
    ["/en/legal/imprint", "/de/legal/imprint"],
    ["/en/account/designs", "/de/account/designs"],
  ])("on %s links German to %s, the same page", (path, target) => {
    pathname = path;
    render(<LanguageSwitch locale="en" label="Language" />);

    expect(links()).toHaveLength(1);
    expect(links()[0]).toHaveAttribute("href", target);
  });

  it("links English from a German page to the same English page", () => {
    pathname = "/de/tools";
    render(<LanguageSwitch locale="de" label="Language" />);

    expect(links()[0]).toHaveAttribute("href", "/en/tools");
    expect(links()[0]).toHaveAttribute("hreflang", "en");
  });

  it("shows EN and DE, reads out each language's own name and marks the current one", () => {
    render(<LanguageSwitch locale="en" label="Language" />);

    const nav = screen.getByRole("navigation", { name: "Language" });
    expect(nav).toHaveTextContent(/EN.*DE/);
    const current = within(nav).getByText("English").parentElement as HTMLElement;
    expect(current).toHaveAttribute("aria-current", "true");
    expect(current).toHaveAttribute("lang", "en");
    expect(within(nav).getByRole("link", { name: "Deutsch" })).toHaveAttribute("lang", "de");
  });

  it("sends the English-only admin panel's German link to the German home page", () => {
    pathname = "/en/admin/traffic";
    render(<LanguageSwitch locale="en" label="Language" />);

    expect(links()[0]).toHaveAttribute("href", "/de");
  });

  it("falls back to the home pages when the path is not known", () => {
    pathname = null;
    render(<LanguageSwitch locale="de" label="Language" />);

    expect(links()[0]).toHaveAttribute("href", "/en");
  });
});
