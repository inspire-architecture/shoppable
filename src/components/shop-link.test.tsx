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
  it("renders a sponsored link that opens in a new tab when the item has a URL", () => {
    render(<ShopLink item={item} label="View at retailer" />);

    const link = screen.getByRole("link", { name: /View at retailer/ });
    expect(link).toHaveAttribute("href", "https://retailer.example/floor-lamp");
    expect(link).toHaveAttribute("rel", "sponsored nofollow noopener");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("renders no anchor and a 'Link coming soon' label when the item has no URL", () => {
    const { container } = render(
      <ShopLink item={{ ...item, url: null }} label="View at retailer" />,
    );

    expect(container.querySelector("a")).toBeNull();
    expect(screen.queryByText(/View at retailer/)).toBeNull();
    expect(screen.getByText("Link coming soon")).toBeInTheDocument();
  });
});
