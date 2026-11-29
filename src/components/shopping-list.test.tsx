import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Design } from "@/content/designs";
import { ShoppingList } from "./shopping-list";

const design: Design = {
  slug: "test-room",
  title: "Test room",
  roomType: "Living room",
  style: "Warm mid-century",
  country: "GB",
  currency: "GBP",
  beforeImage: "/designs/test-room/before.jpg",
  afterImage: "/designs/test-room/after.jpg",
  isExample: false,
  items: [
    {
      name: "Three-seater sofa",
      category: "sofa",
      retailer: "Example Retailer",
      price: 1200,
      url: "https://retailer.example/sofa",
      match: "exact",
      widthCm: 210,
    },
    {
      name: "Floor lamp",
      category: "lighting",
      retailer: null,
      price: 150.5,
      url: null,
      match: "similar",
      widthCm: null,
    },
    {
      name: "Wool rug",
      category: "rug",
      retailer: "Example Retailer",
      price: null,
      url: "https://retailer.example/rug",
      match: "similar",
      widthCm: 160,
    },
  ],
};

const complete: Design = {
  ...design,
  items: design.items.filter((item) => item.price !== null),
};

describe("ShoppingList", () => {
  it("shows one row per item with its exact or similar badge", () => {
    render(<ShoppingList design={design} locale="en" />);

    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText("Three-seater sofa")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Exact")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Floor lamp")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Similar")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Similar")).toBeInTheDocument();
  });

  it("shows prices in the design's currency", () => {
    render(<ShoppingList design={design} locale="en" />);

    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]).getByText("£1,200")).toBeInTheDocument();
    expect(within(rows[1]).getByText("£150.50")).toBeInTheDocument();
  });

  it("shows 'See price at retailer' for an item without a price", () => {
    render(<ShoppingList design={design} locale="en" />);

    const rows = screen.getAllByRole("listitem");
    expect(within(rows[2]).getByText("See price at retailer")).toBeInTheDocument();
    expect(within(rows[0]).queryByText("See price at retailer")).toBeNull();
  });

  it("excludes missing prices from the total and prefixes it with 'from'", () => {
    render(<ShoppingList design={design} locale="en" />);

    expect(screen.getByTestId("shopping-list-total")).toHaveTextContent(
      /^from £1,350\.50$/,
    );
  });

  it("shows a plain total when every price is known", () => {
    render(<ShoppingList design={complete} locale="en" />);

    expect(screen.getByTestId("shopping-list-total")).toHaveTextContent(
      /^£1,350\.50$/,
    );
  });

  it("links only the items that have a URL", () => {
    render(<ShoppingList design={design} locale="en" />);

    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]).getByRole("link")).toHaveAttribute(
      "rel",
      "sponsored nofollow noopener",
    );
    expect(within(rows[1]).queryByRole("link")).toBeNull();
    expect(within(rows[1]).getByText("Link coming soon")).toBeInTheDocument();
  });
});
