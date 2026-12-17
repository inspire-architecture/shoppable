import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Design } from "@/content/designs";
import { ShoppingList, type ShoppingListDesign } from "./shopping-list";

const SOFA_LINK = "cccccccc-cccc-4ccc-8ccc-cccccccccc01";
const RUG_LINK = "cccccccc-cccc-4ccc-8ccc-cccccccccc03";

// A saved design: each item with a URL carries the id its link goes by.
const design: ShoppingListDesign = {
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
      quantity: 1,
      linkId: SOFA_LINK,
    },
    {
      name: "Floor lamp",
      category: "lighting",
      retailer: null,
      price: 150.5,
      url: null,
      match: "similar",
      widthCm: null,
      quantity: 1,
    },
    {
      name: "Wool rug",
      category: "rug",
      retailer: "Example Retailer",
      price: null,
      url: "https://retailer.example/rug",
      match: "similar",
      widthCm: 160,
      quantity: 1,
      linkId: RUG_LINK,
    },
  ],
};

const complete: ShoppingListDesign = {
  ...design,
  items: design.items.filter((item) => item.price !== null),
};

// Four chairs at £149 and two lamps at £150.50, next to a single sofa.
const withQuantities: ShoppingListDesign = {
  ...design,
  items: [
    design.items[0],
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
    { ...design.items[1], quantity: 2 },
  ],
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

  it("sends every retailer link through /go on this site, by the item's id", () => {
    const { container } = render(<ShoppingList design={design} locale="en" />);

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([`/go/${SOFA_LINK}`, `/go/${RUG_LINK}`]);
    for (const link of links) {
      expect(link).toHaveAttribute("rel", "sponsored nofollow noopener");
    }
    expect(container.innerHTML).not.toContain("retailer.example");
  });

  it("offers no link for an item of a saved design that has a URL but no link id", () => {
    const withoutId = { ...design, items: [{ ...design.items[0], linkId: null }] };
    const { container } = render(<ShoppingList design={withoutId} locale="en" />);

    expect(container.querySelector("a")).toBeNull();
  });

  it("links an example design's item by the design's slug and the item's place", () => {
    const example: Design = { ...(design as Design), isExample: true };
    const { container } = render(<ShoppingList design={example} locale="en" />);

    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/go/example.test-room.0",
      "/go/example.test-room.2",
    ]);
    expect(container.innerHTML).not.toContain("retailer.example");
  });

  it("shows the quantity next to the name when there is more than one", () => {
    render(<ShoppingList design={withQuantities} locale="en" />);

    const rows = screen.getAllByRole("listitem");
    expect(within(rows[1]).getByText("Dining chair")).toBeInTheDocument();
    expect(within(rows[1]).getByText("× 4")).toBeInTheDocument();
    expect(within(rows[2]).getByText("× 2")).toBeInTheDocument();
    expect(rows[0]).not.toHaveTextContent("×");
  });

  it("shows the line total as the price and the unit price beside the details", () => {
    render(<ShoppingList design={withQuantities} locale="en" />);

    const rows = screen.getAllByRole("listitem");
    expect(within(rows[1]).getByText("£596")).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent("50 cm wide · £149 each");
    expect(within(rows[2]).getByText("£301")).toBeInTheDocument();
    expect(rows[2]).toHaveTextContent("£150.50 each");
  });

  it("shows only the price for a single piece", () => {
    render(<ShoppingList design={withQuantities} locale="en" />);

    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]).getByText("£1,200")).toBeInTheDocument();
    expect(rows[0]).not.toHaveTextContent("each");
  });

  it("does not show a unit price when the price is missing", () => {
    const unpriced: Design = {
      ...design,
      items: [{ ...design.items[2], quantity: 2 }],
    };
    render(<ShoppingList design={unpriced} locale="en" />);

    const row = screen.getByRole("listitem");
    expect(within(row).getByText("× 2")).toBeInTheDocument();
    expect(within(row).getByText("See price at retailer")).toBeInTheDocument();
    expect(row).not.toHaveTextContent("each");
  });

  it("multiplies by the quantity in the total", () => {
    render(<ShoppingList design={withQuantities} locale="en" />);

    expect(screen.getByTestId("shopping-list-total")).toHaveTextContent(
      /^£2,097$/,
    );
  });

  it("counts pieces, not lines, in the header", () => {
    render(<ShoppingList design={withQuantities} locale="en" />);

    const header = screen.getByRole("heading", { name: "Shopping list" })
      .parentElement!;
    expect(within(header).getByText("7 pieces")).toBeInTheDocument();
  });

  it("uses the singular for a single piece", () => {
    const single: Design = { ...design, items: [design.items[0]] };
    render(<ShoppingList design={single} locale="en" />);

    expect(screen.getByText("1 piece")).toBeInTheDocument();
  });

  describe("with illustrative products in a user's own design", () => {
    const own = {
      ...design,
      items: [
        {
          name: "Navy velvet three-seater sofa with chrome sled legs",
          category: "sofa" as const,
          retailer: null,
          price: 683,
          url: null,
          match: "exact" as const,
          widthCm: null,
          quantity: 1,
          illustrative: true,
        },
        design.items[0],
      ],
    };

    it("labels the product as illustrative instead of exact or similar", () => {
      render(<ShoppingList design={own} locale="en" />);

      const [illustrative, real] = screen.getAllByRole("listitem");
      expect(within(illustrative).getByText("Illustrative")).toBeInTheDocument();
      expect(within(illustrative).queryByText("Exact")).toBeNull();
      expect(within(real).getByText("Exact")).toBeInTheDocument();
    });

    it("shows its packshot and offers no link, not even a coming one", () => {
      const { container } = render(<ShoppingList design={own} locale="en" />);

      const [illustrative] = screen.getAllByRole("listitem");
      expect(illustrative.querySelector("img")).not.toBeNull();
      expect(within(illustrative).queryByRole("link")).toBeNull();
      expect(within(illustrative).queryByText("Link coming soon")).toBeNull();
      expect(container.querySelectorAll("a")).toHaveLength(1);
    });

    it("says under the total that these products are not sold by a retailer", () => {
      render(<ShoppingList design={own} locale="en" />);

      expect(screen.getByText(/illustrative products from a demo catalogue/)).toBeInTheDocument();
      expect(screen.queryByText(/This is an example/)).toBeNull();
    });

    it("says nothing of the kind when no product is illustrative", () => {
      render(<ShoppingList design={design} locale="en" />);

      expect(screen.queryByText(/demo catalogue/)).toBeNull();
    });
  });
});
