import { existsSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getDesign } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import { Hero } from "./hero";

const design = getDesign("empty-flat-living-room");

describe("Hero", () => {
  it("sets the title over a full-width example render, labelled as one", () => {
    const dictionary = getDictionary("en");
    render(<Hero locale="en" dictionary={dictionary} design={design} />);

    const stage = screen.getByTestId("hero-stage");
    const photo = within(stage).getByRole("img", { name: dictionary.landing.hero.photoAlt });
    expect(photo.getAttribute("src")).toContain(encodeURIComponent("/landing/hero.jpg"));
    expect(within(stage).getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(within(stage).getByText(dictionary.landing.hero.photoNote)).toBeInTheDocument();
    expect(existsSync(path.join(process.cwd(), "public/landing/hero.jpg"))).toBe(true);
  });

  it("says in German too that the photo is an example made with AI", () => {
    const { hero } = getDictionary("de").landing;
    expect(hero.photoNote).toMatch(/KI/);
    expect(getDictionary("en").landing.hero.photoNote).toMatch(/AI/);
    expect(hero.photoAlt.length).toBeGreaterThan(10);
  });

  it("keeps the product demo below the photo", () => {
    const dictionary = getDictionary("en");
    render(<Hero locale="en" dictionary={dictionary} design={design} />);

    const stage = screen.getByTestId("hero-stage");
    const demo = screen.getByRole("figure", { name: dictionary.demo.title });
    expect(stage.contains(demo)).toBe(false);
  });
});
