import { render, screen, within } from "@testing-library/react";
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

// The same design with the price of the chairs unknown.
const incomplete: Design = {
  ...design,
  items: [design.items[0], { ...design.items[1], price: null }],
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

    // The total follows the metadata in the card.
    expect(screen.getByRole("link")).toHaveTextContent(/ · 1 piece(?!s)/);
  });

  it("shows thirteen pieces and the full total for the dining room example", () => {
    render(<DesignCard design={getDesign("dining-room-makeover")!} locale="en" />);

    const card = screen.getByRole("link");
    expect(card).toHaveTextContent("13 pieces");
    expect(card).toHaveTextContent("€5,162");
  });

  it("prefixes the total with 'from' when a price is missing", () => {
    render(<DesignCard design={incomplete} locale="en" />);

    const card = screen.getByRole("link");
    expect(card).toHaveTextContent("from €599");
    expect(within(card).getByText("from")).toBeInTheDocument();
  });

  it("shows the total without 'from' when every price is known", () => {
    render(<DesignCard design={design} locale="en" />);

    const card = screen.getByRole("link");
    expect(card).toHaveTextContent("€1,195");
    expect(card).not.toHaveTextContent("from");
    expect(within(card).queryByText("from")).toBeNull();
  });
});

describe("DesignCard on a German page", () => {
  it("links to the German design page and writes the total the German way", () => {
    render(<DesignCard design={design} locale="de" />);

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/de/explore/test-room");
    // 599 + 4 × 149, with a non-breaking space before the euro sign.
    expect(link.textContent).toContain("1.195\u00a0€");
    expect(within(link).getByText("Beispiel")).toBeInTheDocument();
    expect(link.textContent).toContain("5\u00a0Teile");
  });
});
