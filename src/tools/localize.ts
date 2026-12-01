import type { Locale } from "@/i18n/locales";
import { toolsDe } from "./de";
import type { ToolDefinition } from "./types";

/**
 * A tool as a page in `locale` shows it: its name, its card line and the
 * visible parts of its brief in that language. The slug, the controls and
 * everything the agent works from stay as they are; the agent is always
 * briefed from the English definition.
 */
export function localizeTool(tool: ToolDefinition, locale: Locale): ToolDefinition {
  const copy = locale === "de" ? toolsDe[tool.slug] : undefined;
  if (copy === undefined) {
    return tool;
  }
  return {
    ...tool,
    name: copy.name,
    summary: copy.summary,
    brief: copy.brief ?? { ...tool.brief, does: [copy.summary] },
  };
}

/** A tool's name in a page's language, or the slug of a tool that no longer exists. */
export function localizedToolName(tool: ToolDefinition | undefined, slug: string, locale: Locale): string {
  return tool ? localizeTool(tool, locale).name : slug;
}
