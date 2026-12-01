import { render, screen } from "@testing-library/react";
import { notFound } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAllDesigns } from "@/content/designs";
import ExplorePage from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

function params(locale: string) {
  return { params: Promise.resolve({ locale }) };
}

describe("explore page", () => {
  beforeEach(() => {
    vi.mocked(notFound).mockClear();
  });

  it("calls notFound() for an unknown locale", async () => {
    await expect(ExplorePage(params("fr"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("links to every design for a known locale", async () => {
    render(await ExplorePage(params("en")));

    expect(notFound).not.toHaveBeenCalled();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const hrefs = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(
      getAllDesigns().map((design) => `/en/explore/${design.slug}`),
    );
  });

  it("is in German on the German page, with German links", async () => {
    render(await ExplorePage(params("de")));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Beispielentwürfe");
    for (const link of screen.getAllByRole("link")) {
      expect(link.getAttribute("href")).toMatch(/^\/de\/explore\//);
    }
  });
});
