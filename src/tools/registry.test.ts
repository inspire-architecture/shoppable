import { describe, expect, it } from "vitest";
import { getActiveTools, getAllTools, getTool, toolGroups } from "./registry";
import { styles } from "./styles";
import type { ControlId, ToolGroup } from "./types";

// The 19 wave 1 tools of the addendum, in its order.
const wave1 = [
  "interior-design",
  "virtual-staging",
  "style-transfer",
  "wall-texture",
  "floor-restyle",
  "furniture-changer",
  "interior-plant-design",
  "lighting-design",
  "kitchen-design",
  "bathroom-design",
  "office-design",
  "closet-design",
  "stairs-design",
  "doors-design",
  "windows-design",
  "gallery-wall-layout",
  "layout-boost",
  "add-people-to-photos",
  "photo-to-render",
];

const planned = [
  "image-upscaler",
  "video-walkthrough",
  "3d-interior-design",
  "3d-furniture-generator",
  "floor-plan-creator",
  "floorplan-to-3d",
  "floor-plan-to-room-render",
  "exterior-design",
  "fence-design",
  "garden-design",
];

const knownControls: ControlId[] = [
  "market",
  "roomType",
  "style",
  "budget",
  "requirements",
];

describe("tool registry", () => {
  it("holds 29 tools with unique kebab-case slugs", () => {
    const slugs = getAllTools().map((tool) => tool.slug);
    expect(slugs).toHaveLength(29);
    expect(new Set(slugs).size).toBe(29);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
    expect(slugs).toEqual([...wave1, ...planned]);
  });

  it("returns a copy, so callers cannot change the registry", () => {
    getAllTools().pop();
    expect(getAllTools()).toHaveLength(29);
  });

  it("puts exactly the 19 wave 1 tools on the image-edit pipeline and plans the rest", () => {
    for (const tool of getAllTools()) {
      if (wave1.includes(tool.slug)) {
        expect(tool.pipeline, tool.slug).toBe("image-edit");
        expect(tool.wave, tool.slug).toBe(1);
      } else {
        expect(tool.pipeline, tool.slug).toBe("planned");
        expect(tool.wave, tool.slug).not.toBe(1);
      }
    }
    expect(getActiveTools().map((tool) => tool.slug)).toEqual(wave1);
  });

  it("marks the three outdoor tools as wave 3 in the outdoor group", () => {
    for (const slug of ["exterior-design", "fence-design", "garden-design"]) {
      const tool = getTool(slug);
      expect(tool?.wave, slug).toBe(3);
      expect(tool?.group, slug).toBe("outdoor");
    }
    const others = getAllTools().filter((tool) => tool.group !== "outdoor");
    expect(others.every((tool) => tool.wave !== 3)).toBe(true);
  });

  it("gives every tool a name and a summary, with unique names", () => {
    const names = getAllTools().map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of getAllTools()) {
      expect(tool.name.trim(), tool.slug).not.toBe("");
      expect(tool.summary.trim(), tool.slug).not.toBe("");
    }
  });

  it("gives every active tool a brief: what it does, what it never does and a first message", () => {
    for (const tool of getActiveTools()) {
      expect(tool.brief.does.length, tool.slug).toBeGreaterThanOrEqual(1);
      expect(tool.brief.never.length, tool.slug).toBeGreaterThanOrEqual(1);
      expect(tool.brief.firstMessage.trim(), tool.slug).not.toBe("");
      for (const line of [...tool.brief.does, ...tool.brief.never]) {
        expect(line.trim(), tool.slug).not.toBe("");
      }
    }
  });

  it("lets the right tools place catalogue products", () => {
    for (const slug of [
      "interior-design",
      "virtual-staging",
      "furniture-changer",
      "interior-plant-design",
      "lighting-design",
      "kitchen-design",
      "bathroom-design",
      "office-design",
      "closet-design",
    ]) {
      expect(getTool(slug)?.usesCatalog, slug).toBe(true);
    }
    for (const slug of [
      "wall-texture",
      "floor-restyle",
      "add-people-to-photos",
      "photo-to-render",
    ]) {
      expect(getTool(slug)?.usesCatalog, slug).toBe(false);
    }
    for (const slug of planned) {
      expect(getTool(slug)?.usesCatalog, slug).toBe(false);
    }
  });

  it("shows the budget control exactly on the tools that use the catalogue", () => {
    for (const tool of getAllTools()) {
      expect(tool.controls.includes("budget"), tool.slug).toBe(tool.usesCatalog);
      // A budget is in the market's currency, so it needs the market control.
      if (tool.usesCatalog) {
        expect(tool.controls, tool.slug).toContain("market");
      }
    }
  });

  it("declares only known controls, each at most once", () => {
    for (const tool of getAllTools()) {
      expect(new Set(tool.controls).size, tool.slug).toBe(tool.controls.length);
      for (const control of tool.controls) {
        expect(knownControls, tool.slug).toContain(control);
      }
    }
    for (const tool of getActiveTools()) {
      expect(tool.controls, tool.slug).toContain("requirements");
    }
  });

  it("requires a photo for every active tool and accepts a reference for style transfer", () => {
    for (const tool of getActiveTools()) {
      expect(tool.requiresPhoto, tool.slug).toBe(true);
    }
    expect(getTool("style-transfer")?.acceptsReference).toBe(true);
  });

  it("gives planned tools no controls", () => {
    for (const slug of planned) {
      expect(getTool(slug)?.controls, slug).toEqual([]);
    }
  });

  it("finds a tool by slug and returns undefined for an unknown one", () => {
    expect(getTool("wall-texture")?.name).toBe("Wall Texture");
    expect(getTool("nope")).toBeUndefined();
    expect(getTool("toString")).toBeUndefined();
  });

  it("lists every group once, with outdoor last, and uses no other group", () => {
    const expected: ToolGroup[] = [
      "rooms",
      "surfaces",
      "furniture",
      "presentation",
      "plans-3d",
      "outdoor",
    ];
    expect(toolGroups).toEqual(expected);
    for (const group of toolGroups) {
      expect(getAllTools().some((tool) => tool.group === group), group).toBe(true);
    }
    for (const tool of getAllTools()) {
      expect(toolGroups, tool.slug).toContain(tool.group);
    }
  });
});

describe("styles", () => {
  it("lists 12 styles with unique kebab-case slugs, names and descriptions", () => {
    expect(styles).toHaveLength(12);
    expect(new Set(styles.map((style) => style.slug)).size).toBe(12);
    expect(new Set(styles.map((style) => style.name)).size).toBe(12);
    for (const style of styles) {
      expect(style.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(style.name.trim()).not.toBe("");
      expect(style.description.trim()).not.toBe("");
    }
  });
});
