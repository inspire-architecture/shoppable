import { render, screen, within } from "@testing-library/react";
import { notFound } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { getAllTools, toolGroups } from "@/tools/registry";
import ToolsPage, { generateMetadata } from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

const { tools: t, landing } = getDictionary("en");

function params(locale: string) {
  return { params: Promise.resolve({ locale }) };
}

describe("tools directory", () => {
  beforeEach(() => {
    vi.mocked(notFound).mockClear();
  });

  it("calls notFound() for an unknown locale", async () => {
    await expect(ToolsPage(params("fr"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("has one h1 and one section per group, in the order of the registry", async () => {
    render(await ToolsPage(params("en")));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(
      toolGroups.map((group) => landing.tools.groups[group]),
    );
  });

  it("lists every tool under its group, with its name and summary", async () => {
    render(await ToolsPage(params("en")));

    const all = getAllTools();
    expect(all).toHaveLength(29);
    for (const group of toolGroups) {
      const section = screen.getByRole("region", { name: landing.tools.groups[group] });
      const names = within(section)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent);
      const expected = all.filter((tool) => tool.group === group);
      expect(names).toEqual(expected.map((tool) => tool.name));
      for (const tool of expected) {
        expect(within(section).getByText(tool.summary)).toBeInTheDocument();
      }
    }
  });

  it("links each active tool to its page", async () => {
    render(await ToolsPage(params("en")));

    const active = getAllTools().filter((tool) => tool.pipeline !== "planned");
    expect(active).toHaveLength(19);
    for (const tool of active) {
      const link = screen.getByRole("link", { name: new RegExp(`^${tool.name}\\b`) });
      expect(link).toHaveAttribute("href", `/en/tools/${tool.slug}`);
      expect(within(link).queryByText(t.planned)).toBeNull();
    }
  });

  it("marks each planned tool as planned and does not link it", async () => {
    render(await ToolsPage(params("en")));

    const planned = getAllTools().filter((tool) => tool.pipeline === "planned");
    expect(planned).toHaveLength(10);
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    for (const tool of planned) {
      const card = screen.getByRole("heading", { level: 3, name: tool.name }).closest("li")!;
      expect(within(card).getByText(t.planned)).toBeInTheDocument();
      expect(within(card).queryByRole("link")).toBeNull();
      expect(hrefs).not.toContain(`/en/tools/${tool.slug}`);
    }
  });

  it("says that the tools are in development and need an access code for now", async () => {
    render(await ToolsPage(params("en")));

    expect(screen.getByText(/in development and need an access code for now/)).toBeInTheDocument();
  });

  it("has a title and a description that says the tools are in development", async () => {
    const metadata = await generateMetadata(params("en"));

    expect(metadata.title).toBe(t.title);
    expect(metadata.description).toMatch(/in development/);
  });
});
