import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { type Design, getDesign } from "@/content/designs";
import { DesignCard } from "./design-card";

const design: Design = {
  slug: "test-room",
  title: "Test room",
  roomType: "Dining room",
  style: "Warm mid-century",
  country: "DE",
  currency: "EUR",
  beforeImage: "/designs/test-room/before.jpg",
  afterImage: "/designs/test-room/after.jpg",
  isExample: true,
  items: [
    {
      name: "Dining table",
      category: "table",
      retailer: null,
      price: 599,
      url: null,
      match: "exact",
      widthCm: 200,
      quantity: 1,
    },
    {
      name: "Dining chair",
      category: "chair",
      retailer: null,
      price: 149,
      url: null,
      match: "exact",
      widthCm: 50,
      quantity: 4,
    },
  ],
};

describe("DesignCard", () => {
  it("links to the design page", () => {
    render(<DesignCard design={design} locale="en" />);

    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/en/explore/test-room",
    );
  });

  it("counts pieces including quantities", () => {
    render(<DesignCard design={design} locale="en" />);

    expect(screen.getByRole("link")).toHaveTextContent(
      "Dining room · Warm mid-century · 5 pieces",
    );
  });

  it("uses the singular for a design with one piece", () => {
    render(
      <DesignCard design={{ ...design, items: [design.items[0]] }} locale="en" />,
    );

    expect(screen.getByRole("link")).toHaveTextContent(/ · 1 piece$/);
  });

  it("shows seven pieces and the full total for the dining room example", () => {
    render(<DesignCard design={getDesign("dining-room-makeover")!} locale="en" />);

    const card = screen.getByRole("link");
    expect(card).toHaveTextContent("7 pieces");
    expect(card).toHaveTextContent("€2,063");
  });
});
