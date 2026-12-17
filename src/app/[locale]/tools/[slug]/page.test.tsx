import { render, screen, within } from "@testing-library/react";
import { notFound } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { getActiveTools, getAllTools, getTool } from "@/tools/registry";
import type { ToolDefinition } from "@/tools/types";
import ToolPage, { dynamicParams, generateMetadata, generateStaticParams } from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

// The workspace is a client component with its own tests. Here it only has
// to be on the page, for the right tool.
vi.mock("@/components/workspace/workspace", () => ({
  Workspace: ({ tool }: { tool: ToolDefinition }) => (
    <div data-testid="workspace" data-tool={tool.slug} data-name={tool.name} data-first={tool.brief.firstMessage} />
  ),
}));

const { tools: t } = getDictionary("en");

function params(slug: string, locale = "en") {
  return { params: Promise.resolve({ locale, slug }) };
}

describe("tool page", () => {
  beforeEach(() => {
    vi.mocked(notFound).mockClear();
  });

  it("calls notFound() for an unknown slug", async () => {
    await expect(ToolPage(params("nope"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("calls notFound() for the slug of a planned tool", async () => {
    const planned = getAllTools().find((tool) => tool.pipeline === "planned")!;

    await expect(ToolPage(params(planned.slug))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("calls notFound() for an unknown locale", async () => {
    await expect(ToolPage(params("wall-texture", "fr"))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("shows the tool's name as the only h1, with its summary", async () => {
    const tool = getTool("wall-texture")!;
    render(await ToolPage(params(tool.slug)));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: tool.name })).toBeInTheDocument();
    expect(screen.getByText(tool.summary)).toBeInTheDocument();
  });

  it("lists what the tool does and what it never does", async () => {
    const tool = getTool("wall-texture")!;
    render(await ToolPage(params(tool.slug)));

    const does = screen.getByRole("list", { name: t.page.does });
    expect(within(does).getAllByRole("listitem").map((item) => item.textContent)).toEqual(
      tool.brief.does,
    );
    const never = screen.getByRole("list", { name: t.page.never });
    expect(within(never).getAllByRole("listitem").map((item) => item.textContent)).toEqual(
      tool.brief.never,
    );
  });

  it("shows the workspace of that tool", async () => {
    render(await ToolPage(params("interior-design")));

    expect(screen.getByTestId("workspace")).toHaveAttribute("data-tool", "interior-design");
  });

  it("says that the tool is in development and needs an account to use", async () => {
    render(await ToolPage(params("interior-design")));

    expect(screen.getAllByText(/in development/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/needs an account to use/)).toBeInTheDocument();
  });

  it("links back to the directory", async () => {
    render(await ToolPage(params("interior-design")));

    const breadcrumb = screen.getByRole("navigation", { name: t.page.breadcrumb });
    expect(within(breadcrumb).getByRole("link", { name: t.title })).toHaveAttribute(
      "href",
      "/en/tools",
    );
  });

  it("generates one static page per active tool and no others", () => {
    expect(generateStaticParams().map((entry) => entry.slug)).toEqual(
      getActiveTools().map((tool) => tool.slug),
    );
    expect(dynamicParams).toBe(false);
  });

  it("uses the tool's name as the page title and says it is in development", async () => {
    const metadata = await generateMetadata(params("wall-texture"));

    expect(metadata.title).toBe("Wall Texture");
    expect(metadata.description).toMatch(/in development/);
  });

  it("has no metadata for a planned tool", async () => {
    expect(await generateMetadata(params("garden-design"))).toEqual({});
  });

  it("is in German on a German page: name, summary, brief and the workspace's first message", async () => {
    render(await ToolPage(params("wall-texture", "de")));

    expect(screen.getByRole("heading", { level: 1, name: "Wandgestaltung" })).toBeInTheDocument();
    expect(screen.getByText(/Die Wände verändern/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Was es tut" })).toBeInTheDocument();
    expect(screen.getByText(/Ändert die Oberfläche der Wände/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Werkzeuge" })).toHaveAttribute("href", "/de/tools");
    const workspace = screen.getByTestId("workspace");
    expect(workspace).toHaveAttribute("data-tool", "wall-texture");
    expect(workspace).toHaveAttribute("data-name", "Wandgestaltung");
    expect(workspace.getAttribute("data-first")).toMatch(/^Laden Sie ein Foto des Raums hoch/);
    expect((await generateMetadata(params("wall-texture", "de"))).title).toBe("Wandgestaltung");
  });
});
