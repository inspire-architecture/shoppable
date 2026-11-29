import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import NotFound, { metadata } from "./not-found";

describe("404 page", () => {
  it("links back to the landing page and to Explore", () => {
    render(<NotFound />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole("link", { name: "Back to the home page" }),
    ).toHaveAttribute("href", "/en");
    expect(
      screen.getByRole("link", { name: /See example designs/ }),
    ).toHaveAttribute("href", "/en/explore");
  });

  it("has a title that no parent title template can extend", () => {
    expect(metadata.title).toEqual({
      absolute: `This page does not exist. · ${siteConfig.name}`,
    });
  });
});
