import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { AgentEvent } from "@/agent/events";
import { getDictionary } from "@/i18n/get-dictionary";
import { RenderResult } from "./render-result";

const labels = getDictionary("en").tools.workspace.result;

type RenderEvent = Extract<AgentEvent, { type: "render" }>;

const IMAGE = "https://v3.fal.media/files/b/render.jpg";
const PROXIED = `/api/media?url=${encodeURIComponent(IMAGE)}`;

const event: RenderEvent = {
  type: "render",
  imageUrl: IMAGE,
  items: [
    {
      productId: "navy-velvet-sofa-gb",
      name: "Navy velvet three-seater sofa",
      price: 899,
      quantity: 1,
      illustrative: true,
    },
    {
      productId: "rust-velvet-dining-chair-gb",
      name: "Rust velvet dining chair with walnut legs",
      price: 149,
      quantity: 4,
      illustrative: true,
    },
  ],
  total: 1495,
  currency: "GBP",
};

function setup(
  patch: Partial<RenderEvent> = {},
  before: string | null = null,
  extra: { budget?: number | null; onVariation?: (() => void) | null } = {},
) {
  return render(
    <RenderResult
      render={{ ...event, ...patch }}
      budget={extra.budget ?? null}
      onVariation={extra.onVariation ?? null}
      before={before}
      aspect={{ width: 4032, height: 3024 }}
      toolName="AI Interior Design"
      locale="en"
      labels={labels}
    />,
  );
}

describe("RenderResult", () => {
  it("links to the saved design when the render carries its id, and not otherwise", () => {
    const first = setup({ designId: "99999999-9999-4999-8999-999999999999" });
    expect(screen.getByRole("link", { name: "Saved to My designs" })).toHaveAttribute(
      "href",
      "/en/account/designs/99999999-9999-4999-8999-999999999999",
    );
    first.unmount();

    setup();
    expect(screen.queryByRole("link", { name: "Saved to My designs" })).toBeNull();
  });

  it("shows the picture through the site's own image proxy, never from the image host", () => {
    setup();

    const picture = screen.getByRole("img", { name: "The room after AI Interior Design" });
    expect(picture).toHaveAttribute("src", PROXIED);
    for (const img of screen.getAllByRole("img")) {
      expect(img.getAttribute("src")).not.toMatch(/^https?:/);
    }
  });

  it("keeps the photo's proportions for the picture", () => {
    setup();

    const picture = screen.getByRole("img", { name: "The room after AI Interior Design" });
    expect(picture).toHaveAttribute("width", "4032");
    expect(picture).toHaveAttribute("height", "3024");
  });

  it("lists the products with their quantities, unit prices and line prices", () => {
    setup();

    const list = screen.getByRole("list", { name: "Shopping list" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("Navy velvet three-seater sofa")).toBeInTheDocument();
    expect(within(rows[0]).getByText("£899")).toBeInTheDocument();
    expect(within(rows[0]).queryByText(/×/)).toBeNull();
    expect(within(rows[1]).getByText("Rust velvet dining chair with walnut legs")).toBeInTheDocument();
    expect(within(rows[1]).getByText("× 4")).toBeInTheDocument();
    expect(within(rows[1]).getByText("£149 each")).toBeInTheDocument();
    expect(within(rows[1]).getByText("£596")).toBeInTheDocument();
    expect(screen.getByText("5 pieces")).toBeInTheDocument();
  });

  it("labels every product as illustrative and says that none is on sale", () => {
    setup();

    const rows = within(screen.getByRole("list", { name: "Shopping list" })).getAllByRole("listitem");
    for (const row of rows) {
      expect(within(row).getByText("Illustrative")).toBeInTheDocument();
    }
    expect(screen.getByText(labels.note)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /retailer|buy|shop/i })).toBeNull();
  });

  it("shows the total in the currency of the render", () => {
    setup();
    expect(screen.getByTestId("render-total")).toHaveTextContent("£1,495");
  });

  it("says how much of the budget is left when the pieces fit it", () => {
    setup({}, null, { budget: 2000 });
    expect(screen.getByTestId("render-budget")).toHaveTextContent(
      "Within your budget of £2,000 · £505 left",
    );
    expect(screen.getByTestId("render-budget")).toHaveTextContent("Pieces only, delivery not included.");
  });

  it("says by how much the pieces go over the budget, counted in pence", () => {
    setup({ total: 2000.1 }, null, { budget: 1999.99 });
    expect(screen.getByTestId("render-budget")).toHaveTextContent("£0.11 over your budget of £1,999.99");
    expect(screen.getByTestId("render-budget")).toHaveAttribute("data-over", "true");
  });

  it("shows no budget line without a budget or without pieces", () => {
    setup();
    expect(screen.queryByTestId("render-budget")).toBeNull();
    setup({ items: [], total: 0 }, null, { budget: 500 });
    expect(screen.queryByTestId("render-budget")).toBeNull();
  });

  it("offers a variation only when the chat allows one", () => {
    const first = setup();
    expect(screen.queryByRole("button", { name: labels.variation })).toBeNull();
    first.unmount();
    let asked = 0;
    setup({}, null, { onVariation: () => (asked += 1) });
    fireEvent.click(screen.getByRole("button", { name: labels.variation }));
    expect(asked).toBe(1);
  });

  it("formats euro prices for the German market", () => {
    setup({ currency: "EUR", total: 1749.5 });

    expect(screen.getByTestId("render-total")).toHaveTextContent("€1,749.50");
  });

  it("uses the packshot of a demo product it knows, from this site", () => {
    const { container } = setup({
      items: [
        {
          productId: "oak-bedside-table-gb",
          name: "Oak bedside table with drawer and open shelf",
          price: 89,
          quantity: 2,
          illustrative: true,
        },
      ],
      total: 178,
    });

    const thumb = container.querySelector('img[src*="oak-bedside-table"]');
    expect(thumb).not.toBeNull();
    expect(thumb!.getAttribute("src")).not.toMatch(/^https?:/);
  });

  it("has no shopping list when the render placed no products", () => {
    setup({ items: [], total: 0 });

    expect(screen.queryByRole("list", { name: "Shopping list" })).toBeNull();
    expect(screen.queryByTestId("render-total")).toBeNull();
    expect(screen.getByRole("img", { name: "The room after AI Interior Design" })).toBeInTheDocument();
  });

  it("has no before and after toggle without a photo to compare with", () => {
    setup();

    expect(screen.queryByRole("button", { name: "Before" })).toBeNull();
    expect(screen.queryByRole("button", { name: "After" })).toBeNull();
  });

  it("switches between the photo and the render with the before and after toggle", () => {
    setup({}, "blob:photo-preview");

    const before = screen.getByRole("button", { name: "Before" });
    const after = screen.getByRole("button", { name: "After" });
    expect(after).toHaveAttribute("aria-pressed", "true");
    expect(before).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(before);

    expect(before).toHaveAttribute("aria-pressed", "true");
    expect(after).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("img", { name: "Your photo of the room" })).toHaveAttribute(
      "src",
      "blob:photo-preview",
    );

    fireEvent.click(after);
    expect(screen.getByRole("img", { name: "The room after AI Interior Design" })).toHaveAttribute(
      "src",
      PROXIED,
    );
  });

  it("links to the picture on this site, opening in a new tab", () => {
    setup();

    const link = screen.getByRole("link", { name: labels.open });
    expect(link).toHaveAttribute("href", PROXIED);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("does not load a picture from a host the proxy does not serve, and says so", () => {
    setup({ imageUrl: "https://fal.media.evil.com/render.jpg" });

    expect(screen.queryByRole("img", { name: "The room after AI Interior Design" })).toBeNull();
    expect(screen.getByText(labels.blocked)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: labels.open })).toBeNull();
    // The list is still shown.
    expect(screen.getByRole("list", { name: "Shopping list" })).toBeInTheDocument();
  });

  it("says when the picture cannot be loaded and offers to load it again", () => {
    setup();

    fireEvent.error(screen.getByRole("img", { name: "The room after AI Interior Design" }));

    expect(screen.getByText(labels.failed)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: labels.reload }));
    expect(screen.queryByText(labels.failed)).toBeNull();
    expect(screen.getByRole("img", { name: "The room after AI Interior Design" })).toBeInTheDocument();
  });

  it("shows a preview from this site and offers no full-size link for it", () => {
    setup({ imageUrl: "/api/designs/d1/picture?kind=render", preview: true });
    expect(screen.getByRole("img", { name: /AI Interior Design/ })).toHaveAttribute(
      "src",
      "/api/designs/d1/picture?kind=render",
    );
    expect(screen.queryByRole("link", { name: labels.open })).toBeNull();
  });
});

