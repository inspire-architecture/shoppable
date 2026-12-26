import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DesignItem } from "@/content/designs";
import { ShopLink } from "./shop-link";

const item: DesignItem = {
  name: "Floor lamp",
  category: "lighting",
  retailer: "Example Retailer",
  price: 150,
  url: "https://retailer.example/floor-lamp",
  match: "exact",
  widthCm: null,
  quantity: 1,
};

describe("ShopLink", () => {
  const LINK_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

  it("renders a sponsored link that opens in a new tab when the item has a URL", () => {
    render(<ShopLink item={item} linkId={LINK_ID} label="View at retailer" />);

    const link = screen.getByRole("link", { name: /View at retailer/ });
    expect(link).toHaveAttribute("rel", "sponsored nofollow noopener");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("links through /go on this site, never straight to the retailer", () => {
    const { container } = render(<ShopLink item={item} linkId={LINK_ID} label="View at retailer" />);

    expect(screen.getByRole("link")).toHaveAttribute("href", `/go/${LINK_ID}`);
    expect(container.innerHTML).not.toContain("retailer.example");
  });

  it("renders no anchor when there is no link id for the item, even with a URL", () => {
    const { container } = render(<ShopLink item={item} linkId={null} label="View at retailer" />);

    expect(container.querySelector("a")).toBeNull();
    expect(container.innerHTML).not.toContain("retailer.example");
  });

  it("renders no anchor and a 'Link coming soon' label when the item has no URL", () => {
    const { container } = render(
      <ShopLink item={{ ...item, url: null }} linkId="cccccccc-cccc-4ccc-8ccc-cccccccccccc" label="View at retailer" />,
    );

    expect(container.querySelector("a")).toBeNull();
    expect(screen.queryByText(/View at retailer/)).toBeNull();
    expect(screen.getByText("Link coming soon")).toBeInTheDocument();
  });

  it("labels the link as an ad right next to it, in the dictionary's words", () => {
    render(<ShopLink item={item} linkId={LINK_ID} label="Bei X ansehen" adLabel="Anzeige" />);

    const link = screen.getByRole("link", { name: /Bei X ansehen/ });
    const tag = screen.getByText("Anzeige");
    expect(link.parentElement).toContainElement(tag);
    expect(link).not.toContainElement(tag);
  });

  it("shows the English ad label by default", () => {
    render(<ShopLink item={item} linkId={LINK_ID} label="View at retailer" />);

    expect(screen.getByText("Ad")).toBeInTheDocument();
  });

  it("shows no ad label when there is no link", () => {
    render(<ShopLink item={item} linkId={null} label="View at retailer" adLabel="Anzeige" />);

    expect(screen.queryByText("Anzeige")).toBeNull();
  });
});
