import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { getTool } from "@/tools/registry";
import { ToolCard } from "./tool-card";

const labels = {
  planned: "Planned",
  controls: {
    market: "Market",
    roomType: "Room type",
    style: "Style",
    budget: "Budget",
    requirements: "Requirements",
  },
};

describe("ToolCard", () => {
  it("is a link to the tool's page for an active tool", () => {
    const tool = getTool("interior-design")!;
    render(<ToolCard tool={tool} number={1} href="/en/tools/interior-design" labels={labels} />);

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/en/tools/interior-design");
    expect(within(link).getByRole("heading", { level: 3, name: tool.name })).toBeInTheDocument();
    expect(within(link).getByText(tool.summary)).toBeInTheDocument();
    expect(link).toHaveAttribute("data-state", "active");
    expect(screen.queryByText("Planned")).toBeNull();
  });

  it("names the controls an active tool offers, in the tool's order", () => {
    const tool = getTool("interior-design")!;
    render(<ToolCard tool={tool} number={1} href="/en/tools/interior-design" labels={labels} />);

    expect(screen.getByText("Market · Room type · Style · Budget · Requirements")).toBeInTheDocument();
  });

  it("is not a link and carries the Planned label for a planned tool", () => {
    const tool = getTool("garden-design")!;
    render(<ToolCard tool={tool} number={29} href={null} labels={labels} />);

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("heading", { level: 3, name: tool.name })).toBeInTheDocument();
    expect(screen.getByText(tool.summary)).toBeInTheDocument();
    expect(screen.getByText("Planned")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3 }).closest("[data-state]")).toHaveAttribute(
      "data-state",
      "planned",
    );
  });

  it("shows its number with two digits", () => {
    render(<ToolCard tool={getTool("wall-texture")!} number={4} href="/en/tools/wall-texture" labels={labels} />);

    expect(screen.getByText("04")).toBeInTheDocument();
  });
});
