import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import LandingPage from "./page";

const dictionary = getDictionary("en");

async function renderLanding() {
  render(await LandingPage({ params: Promise.resolve({ locale: "en" }) }));
}

describe("landing page", () => {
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
});
