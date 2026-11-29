import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import NotFound from "./not-found";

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
});
