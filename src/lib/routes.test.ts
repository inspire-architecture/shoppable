import { render, screen, within } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { SiteHeader } from "@/components/site-header";
import { hasToolPageRoute, hasToolsRoute } from "./routes";

// Not mocked here: these read the source tree, as the build does.
describe("routes", () => {
  it("finds the tools directory and the tool pages", () => {
    expect(hasToolsRoute()).toBe(true);
    expect(hasToolPageRoute()).toBe(true);
  });

  it("puts the Tools link in the header now that the route exists", () => {
    render(createElement(SiteHeader, { locale: "en" }));

    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Tools" })).toHaveAttribute("href", "/en/tools");
  });
});
