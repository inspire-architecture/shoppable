import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getAllDesigns } from "@/content/designs";
import DesignPage, { generateMetadata, generateStaticParams } from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

function params(slug: string, locale = "en") {
  return { params: Promise.resolve({ locale, slug }) };
}

describe("design page", () => {
  it("calls notFound() for an unknown slug", async () => {
    const { notFound } = await import("next/navigation");

    await expect(DesignPage(params("nope"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });

  it("calls notFound() for an unknown locale", async () => {
    await expect(
      DesignPage(params("empty-flat-living-room", "fr")),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("shows the design title as the only h1 and labels an example as an example", async () => {
    render(await DesignPage(params("empty-flat-living-room")));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { level: 1, name: "Empty flat living room" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Example design").length).toBeGreaterThan(0);
  });

  it("renders the shopping list with one row per item", async () => {
    const design = getAllDesigns().find(
      (d) => d.slug === "empty-flat-living-room",
    )!;
    render(await DesignPage(params(design.slug)));

    for (const item of design.items) {
      expect(screen.getByText(item.name)).toBeInTheDocument();
    }
  });

  it("generates one static page per design", () => {
    expect(generateStaticParams().map((p) => p.slug)).toEqual(
      getAllDesigns().map((d) => d.slug),
    );
  });

  it("uses the design title as the page title", async () => {
    const metadata = await generateMetadata(params("empty-flat-living-room"));

    expect(metadata.title).toBe("Empty flat living room");
  });

  it("shows the German title, room, style and item names on a German page, with German prices", async () => {
    const { container } = render(await DesignPage(params("dining-room-makeover", "de")));

    expect(
      screen.getByRole("heading", { level: 1, name: "Ein modern-klassisches Esszimmer für den Altbau" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Esszimmer")).toBeInTheDocument();
    expect(screen.getAllByText("Moderne Klassik").length).toBeGreaterThan(0);
    expect(screen.getByText("Ovaler Esstisch aus Walnuss für acht Personen")).toBeInTheDocument();
    expect(screen.getAllByText("Beispielentwurf").length).toBeGreaterThan(0);
    // 1290 + 8 × 189 + 420 + 1090 + 260 + 590.
    expect(container.textContent).toContain("5.162\u00a0€");
    const metadata = await generateMetadata(params("dining-room-makeover", "de"));
    expect(metadata.title).toBe("Ein modern-klassisches Esszimmer für den Altbau");
    expect(metadata.description).toMatch(/^Beispielentwurf: Ein modern-klassisches/);
  });
});
