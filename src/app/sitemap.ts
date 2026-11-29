import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getAllDesigns } from "@/content/designs";
import { legalDocSlugs } from "@/content/legal";

export default function sitemap(): MetadataRoute.Sitemap {
  const designs = getAllDesigns();

  return siteConfig.locales.flatMap((locale) => {
    const base = `${siteConfig.url}/${locale}`;
    return [
      { url: base },
      { url: `${base}/explore` },
      ...designs.map((design) => ({ url: `${base}/explore/${design.slug}` })),
      ...legalDocSlugs.map((doc) => ({ url: `${base}/legal/${doc}` })),
    ];
  });
}
