import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getAllDesigns } from "@/content/designs";
import { legalDocSlugs } from "@/content/legal";
import { getActiveTools } from "@/tools/registry";

export default function sitemap(): MetadataRoute.Sitemap {
  const designs = getAllDesigns();
  // Planned tools have no page.
  const tools = getActiveTools();

  return siteConfig.locales.flatMap((locale) => {
    const base = `${siteConfig.url}/${locale}`;
    return [
      { url: base },
      { url: `${base}/explore` },
      ...designs.map((design) => ({ url: `${base}/explore/${design.slug}` })),
      { url: `${base}/tools` },
      ...tools.map((tool) => ({ url: `${base}/tools/${tool.slug}` })),
      ...legalDocSlugs.map((doc) => ({ url: `${base}/legal/${doc}` })),
    ];
  });
}
