import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { getActiveTools, getTool } from "@/tools/registry";
import type { ControlId, ToolSettings } from "@/tools/types";
import { ControlsPanel } from "./controls-panel";

const labels = getDictionary("en").tools.workspace.brief;

const base: ToolSettings = {
  market: "GB",
  roomType: null,
  style: null,
  budget: { max: 2000 },
  requirements: "",
};

function setup(slug: string, settings: ToolSettings = base) {
  const onChange = vi.fn();
  const view = render(
    <ControlsPanel tool={getTool(slug)!} settings={settings} onChange={onChange} locale="en" labels={labels} />,
  );
  return { onChange, ...view };
}

/** Finds each control by what makes it that control. */
const present: Record<ControlId, () => boolean> = {
  market: () => screen.queryByRole("radiogroup", { name: "Market" }) !== null,
  roomType: () => screen.queryByRole("combobox", { name: "Room type" }) !== null,
  style: () => screen.queryByRole("radiogroup", { name: "Style" }) !== null,
  budget: () => screen.queryByRole("switch", { name: "No limit" }) !== null,
  requirements: () => screen.queryByRole("textbox", { name: "Requirements" }) !== null,
};

describe("ControlsPanel", () => {
  it("renders exactly the controls each tool declares", () => {
    const tools = getActiveTools();
    expect(tools).toHaveLength(19);
    for (const tool of tools) {
      const view = setup(tool.slug);
      for (const control of Object.keys(present) as ControlId[]) {
        expect(present[control](), `${tool.slug}: ${control}`).toBe(tool.controls.includes(control));
      }
      view.unmount();
    }
  });

  it("shows all five for a tool that declares all five, in the tool's order", () => {
    setup("interior-design");

    expect(screen.getAllByTestId("control").map((node) => node.getAttribute("data-control"))).toEqual(
      getTool("interior-design")!.controls,
    );
  });

  it("shows only the requirements box for Wall Texture", () => {
    setup("wall-texture");

    expect(screen.getAllByTestId("control").map((node) => node.getAttribute("data-control"))).toEqual([
      "requirements",
    ]);
  });

  it("changes the market and leaves the budget number as it is", () => {
    const { onChange } = setup("interior-design");
    expect(screen.getByRole("radio", { name: "United Kingdom" })).toBeChecked();

    fireEvent.click(screen.getByRole("radio", { name: "Germany" }));

    expect(onChange).toHaveBeenLastCalledWith({ ...base, market: "DE" });
  });

  it("shows the budget in the currency of the market", () => {
    setup("interior-design", { ...base, market: "DE" });

    expect(screen.getByTestId("budget-figure")).toHaveTextContent("€2,000");
  });

  it("sets and clears the room type", () => {
    const { onChange } = setup("interior-design", { ...base, roomType: "Bedroom" });
    const select = screen.getByRole("combobox", { name: "Room type" });
    expect(select).toHaveValue("Bedroom");

    fireEvent.change(select, { target: { value: "Living room" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...base, roomType: "Living room" });

    fireEvent.change(select, { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...base, roomType: null });
  });

  it("offers only room types the server accepts", () => {
    setup("interior-design");

    const options = screen.getAllByRole("option").map((option) => option.textContent ?? "");
    expect(options[0]).toBe("Not set");
    for (const option of options.slice(1)) {
      expect(option).toMatch(/^[\p{L}\p{N} '&/-]{1,60}$/u);
    }
  });

  it("passes on the style, the budget and the requirements", () => {
    const { onChange } = setup("interior-design");

    fireEvent.click(screen.getByRole("radio", { name: "Japandi" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...base, style: "japandi" });

    fireEvent.click(screen.getByRole("switch", { name: "No limit" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...base, budget: { max: null } });

    fireEvent.change(screen.getByRole("textbox", { name: "Requirements" }), {
      target: { value: "Keep the rug." },
    });
    expect(onChange).toHaveBeenLastCalledWith({ ...base, requirements: "Keep the rug." });
  });
});
