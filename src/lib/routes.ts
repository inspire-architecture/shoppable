import { existsSync } from "node:fs";
import { join } from "node:path";

// Pages are prerendered, so these checks run at build time (and in tests),
// where the source tree is present. They let the header and the landing page
// link to the tools pages as soon as those routes are added, and not before.
function hasPage(...segments: string[]): boolean {
  return existsSync(join(process.cwd(), "src", "app", "[locale]", ...segments, "page.tsx"));
}

/** Whether the tools directory, `/[locale]/tools`, exists. */
export function hasToolsRoute(): boolean {
  return hasPage("tools");
}

/** Whether a tool has its own page, `/[locale]/tools/[slug]`. */
export function hasToolPageRoute(): boolean {
  return hasPage("tools", "[slug]");
}
