import { existsSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getAllDesigns, getDesign } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import { Hero } from "./hero";

const design = getDesign("empty-flat-living-room");
const rooms = getAllDesigns();

function renderHero(locale: "en" | "de" = "en") {
  const dictionary = getDictionary(locale);
  render(<Hero locale={locale} dictionary={dictionary} design={design} rooms={rooms} />);
  return { dictionary, stage: screen.getByTestId("hero-stage") };
}

describe("Hero", () => {
  it("sets the title beside a bento of rooms led by the example render, labelled as one", () => {
    const { dictionary, stage } = renderHero();

    const photo = within(stage).getByRole("img", { name: dictionary.landing.hero.photoAlt });
    expect(photo.getAttribute("src")).toContain(encodeURIComponent("/landing/hero.jpg"));
    expect(within(stage).getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(within(stage).getByText(dictionary.landing.hero.photoNote)).toBeInTheDocument();
    expect(existsSync(path.join(process.cwd(), "public/landing/hero.jpg"))).toBe(true);
  });

  it("counts the example rooms in a stat tile", () => {
    const { dictionary, stage } = renderHero();

    const tile = within(stage).getByTestId("hero-stat");
    expect(tile).toHaveTextContent(String(rooms.length));
    expect(tile).toHaveTextContent(dictionary.landing.hero.bento.roomsStat);
  });

  it("links two more example rooms to their design pages", () => {
    const { stage } = renderHero();

    const links = within(stage)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))
      .filter((href) => href?.startsWith("/en/explore/"));
    expect(links).toHaveLength(2);
    for (const href of links) {
      expect(rooms.map((room) => `/en/explore/${room.slug}`)).toContain(href);
    }
  });

  it("promises the budget and the labels as things the tool will do", () => {
    const { bento } = getDictionary("en").landing.hero;
    expect(bento.budgetBody).toMatch(/\bwill\b/);
    expect(bento.labelsBody).toMatch(/\bwill\b/);
    const de = getDictionary("de").landing.hero.bento;
    expect(de.budgetBody).toMatch(/\bwird\b|\bwerden\b/);
  });

  it("says in German too that the photo is an example made with AI", () => {
    const { hero } = getDictionary("de").landing;
    expect(hero.photoNote).toMatch(/KI/);
    expect(getDictionary("en").landing.hero.photoNote).toMatch(/AI/);
  });

  it("keeps the product demo below the bento", () => {
    const { dictionary, stage } = renderHero();
    const demo = screen.getByRole("figure", { name: dictionary.demo.title });
    expect(stage.contains(demo)).toBe(false);
  });
});
