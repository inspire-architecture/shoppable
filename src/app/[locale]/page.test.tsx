import { render, screen, within } from "@testing-library/react";
import { notFound } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { paymentsEnabled } from "@/billing/config";
import { getAllDesigns } from "@/content/designs";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { getDictionary } from "@/i18n/get-dictionary";
import { hasToolPageRoute } from "@/lib/routes";
import { getActiveTools } from "@/tools/registry";
import LandingPage from "./page";

// The real tools, with a getActiveTools that a test can override once.
vi.mock("@/tools/registry", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/tools/registry")>();
  return { ...actual, getActiveTools: vi.fn(actual.getActiveTools) };
});

vi.mock("@/lib/routes", () => ({
  hasToolsRoute: vi.fn(() => false),
  hasToolPageRoute: vi.fn(() => false),
}));

vi.mock("@/billing/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/billing/config")>();
  return { ...actual, paymentsEnabled: vi.fn(() => false) };
});

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

const dictionary = getDictionary("en");
const { landing } = dictionary;

function plain(text: string): string {
  return text.replaceAll("*", "");
}

function allowMotion() {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

async function renderLanding() {
  return render(await LandingPage({ params: Promise.resolve({ locale: "en" }) }));
}

describe("landing page", () => {
  beforeEach(() => {
    vi.mocked(notFound).mockClear();
    vi.mocked(hasToolPageRoute).mockReturnValue(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows no packages while payments are off", async () => {
    await renderLanding();
    expect(screen.queryByRole("region", { name: plain(getBillingCopy("en").home.title) })).toBeNull();
    expect(screen.queryByRole("link", { name: getBillingCopy("en").home.cta })).toBeNull();
  });

  it("presents the three packages, without prices, and links to the prices once payments are on", async () => {
    vi.mocked(paymentsEnabled).mockReturnValueOnce(true);
    const copy = getBillingCopy("en");
    await renderLanding();

    const section = screen.getByRole("region", { name: plain(copy.home.title) });
    for (const name of ["Basic", "Smart Shopping", "Complete Home"]) {
      expect(within(section).getByRole("heading", { name })).toBeInTheDocument();
    }
    expect(within(section).getByText("Up to 5 rooms")).toBeInTheDocument();
    expect(within(section).queryByText(/[€£]\s?\d/)).toBeNull();
    expect(within(section).getByRole("link", { name: copy.home.cta })).toHaveAttribute("href", "/en/pricing");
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

  it("renders exactly one h1, with one emphasised phrase", async () => {
    await renderLanding();

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(plain(landing.hero.title));
    expect(headings[0].querySelectorAll("em.t-em")).toHaveLength(1);
  });

  it("has the call to action and the product demo in the hero", async () => {
    await renderLanding();

    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(within(hero).getByRole("link", { name: landing.hero.cta })).toHaveAttribute(
      "href",
      "/en/explore",
    );
    const demo = within(hero).getByRole("figure", { name: dictionary.demo.title });
    expect(within(demo).getByText("Example")).toBeInTheDocument();
    expect(within(demo).getByRole("list", { name: dictionary.demo.listTitle })).toBeInTheDocument();
  });

  it("says in the hero that the product is in development", async () => {
    await renderLanding();

    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(within(hero).getByText(landing.hero.promise)).toBeInTheDocument();
    expect(landing.hero.promise).toMatch(/in development/);
    expect(landing.hero.promise).toMatch(/\bwill\b/);
  });

  it("renders the scroll story as an ordered list of four steps with headings", async () => {
    await renderLanding();

    const section = document.getElementById("how-it-works")!;
    const list = within(section).getByRole("list", { name: landing.howItWorks.stepsLabel });
    expect(list.tagName).toBe("OL");
    const steps = within(list)
      .getAllByRole("listitem")
      .filter((item) => item.parentElement === list);
    expect(landing.howItWorks.steps).toHaveLength(4);
    expect(steps).toHaveLength(4);
    landing.howItWorks.steps.forEach((step, index) => {
      expect(
        within(steps[index]).getByRole("heading", { level: 3, name: step.title }),
      ).toBeInTheDocument();
      expect(within(steps[index]).getByText(step.body)).toBeInTheDocument();
      // Every step brings its own picture, so it reads without JavaScript.
      expect(within(steps[index]).getByRole("figure")).toBeInTheDocument();
    });
  });

  it("explains the three things a shopping list will tell", async () => {
    await renderLanding();

    for (const tile of Object.values(landing.features.tiles)) {
      expect(
        screen.getByRole("heading", { level: 3, name: plain(tile.title) }),
      ).toBeInTheDocument();
      expect(screen.getByText(tile.body)).toBeInTheDocument();
    }
  });

  it("lists every active tool in the tool row, none of them as a link", async () => {
    await renderLanding();

    const tools = getActiveTools();
    expect(tools.length).toBeGreaterThan(0);
    const list = screen.getByRole("list", { name: landing.tools.listLabel });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(tools.length);
    tools.forEach((tool, index) => {
      expect(within(items[index]).getByText(tool.name)).toBeInTheDocument();
      expect(within(items[index]).getByText(tool.summary)).toBeInTheDocument();
      expect(
        within(items[index]).getByText(landing.tools.groups[tool.group]),
      ).toBeInTheDocument();
    });
    expect(within(list).queryByRole("link")).toBeNull();
    expect(landing.tools.intro).toMatch(/cannot be used yet/);
  });

  it("links each tool to its page once the tool pages exist", async () => {
    vi.mocked(hasToolPageRoute).mockReturnValue(true);
    await renderLanding();

    const list = screen.getByRole("list", { name: landing.tools.listLabel });
    const hrefs = within(list)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(getActiveTools().map((tool) => `/en/tools/${tool.slug}`));
  });

  it("has a pause button for the moving tool row", async () => {
    allowMotion();
    await renderLanding();

    const pause = screen.getByRole("button", { name: landing.tools.pause });
    expect(pause).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: landing.tools.previous })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: landing.tools.next })).toBeInTheDocument();
  });

  it("leaves the tool row out when there are no active tools", async () => {
    vi.mocked(getActiveTools).mockReturnValueOnce([]);
    await renderLanding();

    expect(screen.queryByRole("list", { name: landing.tools.listLabel })).toBeNull();
    expect(
      screen.queryByRole("heading", { level: 2, name: plain(landing.tools.title) }),
    ).toBeNull();
  });

  it("links to every example design", async () => {
    await renderLanding();

    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    for (const design of getAllDesigns()) {
      expect(hrefs).toContain(`/en/explore/${design.slug}`);
    }
    expect(hrefs.filter((href) => href === "/en/explore").length).toBeGreaterThan(1);
  });

  it("answers six questions, including how the site makes money", async () => {
    await renderLanding();

    const questions = landing.faq.items;
    expect(questions).toHaveLength(6);
    for (const item of questions) {
      expect(
        screen.getByRole("heading", { level: 3, name: item.question }),
      ).toBeInTheDocument();
    }
    expect(
      screen.getByRole("heading", { level: 3, name: "How do you make money?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Affiliate disclosure" })).toHaveAttribute(
      "href",
      "/en/legal/affiliate-disclosure",
    );
  });

  it("gives every section heading at most one emphasised phrase", async () => {
    await renderLanding();

    for (const heading of screen.getAllByRole("heading")) {
      expect(heading.querySelectorAll("em.t-em").length).toBeLessThanOrEqual(1);
    }
  });
});
