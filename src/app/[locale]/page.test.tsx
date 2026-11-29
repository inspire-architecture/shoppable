import { render, screen, within } from "@testing-library/react";
import { notFound } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAllDesigns, getDesign } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import LandingPage from "./page";

// The real designs, with a getAllDesigns that a test can override once.
vi.mock("@/content/designs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/content/designs")>();
  return { ...actual, getAllDesigns: vi.fn(actual.getAllDesigns) };
});

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

const dictionary = getDictionary("en");

async function renderLanding() {
  render(await LandingPage({ params: Promise.resolve({ locale: "en" }) }));
}

describe("landing page", () => {
  beforeEach(() => {
    vi.mocked(notFound).mockClear();
  });

  it("calls notFound() for an unknown locale", async () => {
    await expect(
      LandingPage({ params: Promise.resolve({ locale: "fr" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("does not call notFound() for a known locale", async () => {
    await renderLanding();

    expect(notFound).not.toHaveBeenCalled();
  });

  it("renders exactly one h1", async () => {
    await renderLanding();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("links to the example designs", async () => {
    await renderLanding();

    const exploreLinks = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("href") === "/en/explore");
    expect(exploreLinks.length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("link", { name: dictionary.landing.hero.cta }).length,
    ).toBeGreaterThan(0);
  });

  it("shows the three how-it-works steps from the dictionary", async () => {
    await renderLanding();

    const steps = dictionary.landing.howItWorks.steps;
    expect(steps).toHaveLength(3);
    for (const step of steps) {
      expect(
        screen.getByRole("heading", { level: 3, name: step.title }),
      ).toBeInTheDocument();
      expect(screen.getByText(step.body)).toBeInTheDocument();
    }
  });

  it("answers six questions, including how the site makes money", async () => {
    await renderLanding();

    const questions = dictionary.landing.faq.items;
    expect(questions).toHaveLength(6);
    expect(
      screen.getByRole("heading", { level: 3, name: "How do you make money?" }),
    ).toBeInTheDocument();
  });

  it("shows quantities and line totals in the shopping list excerpt", async () => {
    const dining = getDesign("dining-room-makeover")!;
    vi.mocked(getAllDesigns).mockReturnValueOnce([dining]);
    await renderLanding();

    const excerpt = screen
      .getByText(dictionary.landing.different.specimenLabel)
      .closest("figure")!;
    const chairRow = within(excerpt)
      .getByText("Rust velvet dining chair with walnut legs")
      .closest("li")!;
    expect(within(chairRow).getByText("× 4")).toBeInTheDocument();
    expect(within(chairRow).getByText("€596")).toBeInTheDocument();
    expect(within(excerpt).getByText("€2,063")).toBeInTheDocument();
  });
});
