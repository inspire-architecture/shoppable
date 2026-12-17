import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { toolsDe } from "./de";
import { localizedToolName, localizeTool } from "./localize";
import { getActiveTools, getAllTools, getTool } from "./registry";
import { roomTypeLabel, roomTypes } from "./room-types";
import { getLocalizedStyle, getStyle, localizedStyles, styles } from "./styles";

/** Every string of a value, with its path. */
function strings(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") {
    return [[path, value]];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => strings(item, `${path}[${index}]`));
  }
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => strings(item, `${path}.${key}`));
  }
  return [];
}

describe("German tools", () => {
  it("has an entry for every tool of the registry, and for nothing else", () => {
    expect(Object.keys(toolsDe).sort()).toEqual(getAllTools().map((tool) => tool.slug).sort());
  });

  it("gives every tool with an agent a German brief with as many lines as the English one", () => {
    for (const tool of getActiveTools()) {
      const brief = toolsDe[tool.slug].brief;
      expect(brief, tool.slug).toBeDefined();
      expect(brief?.does, tool.slug).toHaveLength(tool.brief.does.length);
      expect(brief?.never, tool.slug).toHaveLength(tool.brief.never.length);
      expect(brief?.firstMessage, tool.slug).not.toBe("");
    }
    for (const tool of getAllTools().filter((one) => one.pipeline === "planned")) {
      expect(toolsDe[tool.slug].brief, tool.slug).toBeUndefined();
    }
  });

  it("translates every name, summary and line, and gives every tool its own name", () => {
    for (const tool of getAllTools()) {
      const german = localizeTool(tool, "de");
      const english = new Map(strings({ name: tool.name, summary: tool.summary, brief: tool.brief }));
      for (const [path, text] of strings({ name: german.name, summary: german.summary, brief: german.brief })) {
        if (text !== "") {
          expect(text, `${tool.slug}${path}`).not.toBe(english.get(path));
        }
      }
    }
    const names = getAllTools().map((tool) => localizeTool(tool, "de").name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("writes German the way the rest of the site does: Sie, no straight quotes, no exclamation marks", () => {
    for (const [path, text] of strings(toolsDe)) {
      expect(text, path).not.toMatch(/\b(du|dich|dir|dein|deine)\b|["'!]|\.\.\./);
    }
  });

  it("keeps the slug, the controls and what the agent works from", () => {
    const tool = getTool("wall-texture")!;
    const german = localizeTool(tool, "de");

    expect(german.name).toBe("Wandgestaltung");
    expect(german.slug).toBe(tool.slug);
    expect(german.controls).toEqual(tool.controls);
    expect(german.pipeline).toBe(tool.pipeline);
    // The registry itself is untouched.
    expect(getTool("wall-texture")!.name).toBe("Wall Texture");
    expect(localizeTool(tool, "en")).toBe(tool);
  });

  it("names a tool that no longer exists by its slug", () => {
    expect(localizedToolName(undefined, "old-tool", "de")).toBe("old-tool");
    expect(localizedToolName(getTool("virtual-staging"), "virtual-staging", "de")).toBe("Virtuelles Einrichten");
  });
});

describe("German styles", () => {
  it("has a German name and description for every style, in the same order", () => {
    const german = localizedStyles("de");
    expect(german.map((style) => style.slug)).toEqual(styles.map((style) => style.slug));
    german.forEach((style, index) => {
      expect(style.description).not.toBe(styles[index].description);
    });
    expect(localizedStyles("en")).toBe(styles);
  });

  it("finds one style in either language", () => {
    expect(getLocalizedStyle("coastal", "de")?.name).toBe("Küstenstil");
    expect(getLocalizedStyle("coastal", "en")).toEqual(getStyle("coastal"));
    expect(getLocalizedStyle("nope", "de")).toBeUndefined();
  });
});

describe("room types", () => {
  it("has a label in each language for every room type the agent can be given", () => {
    for (const locale of ["en", "de"] as const) {
      expect(Object.keys(getDictionary(locale).tools.workspace.brief.roomTypes)).toEqual([...roomTypes]);
    }
    expect(roomTypeLabel("Living room", getDictionary("de").tools.workspace.brief.roomTypes)).toBe("Wohnzimmer");
    expect(roomTypeLabel("Wine cellar", getDictionary("de").tools.workspace.brief.roomTypes)).toBe("Wine cellar");
  });
});
