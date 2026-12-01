import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getAllDesigns } from "@/content/designs";
import { legalDocSlugs } from "@/content/legal";
import { languageAlternates } from "@/i18n/alternates";
import { getActiveTools } from "@/tools/registry";

/** The public pages, as paths after the locale ("" is the home page). */
function publicPaths(): string[] {
  // Planned tools have no page.
  return [
    "",
    "/explore",
    ...getAllDesigns().map((design) => `/explore/${design.slug}`),
    "/tools",
    ...getActiveTools().map((tool) => `/tools/${tool.slug}`),
    ...legalDocSlugs.map((doc) => `/legal/${doc}`),
  ];
}

/** Every public page in every language, each with its versions in the other languages. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = publicPaths();
  return siteConfig.locales.flatMap((locale) =>
    paths.map((path) => ({
      url: `${siteConfig.url}/${locale}${path}`,
      alternates: { languages: languageAlternates(path, siteConfig.url) },
    })),
  );
}
