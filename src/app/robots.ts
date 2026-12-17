import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // The outbound-link redirect and the API are not pages for a search engine.
    rules: { userAgent: "*", allow: "/", disallow: ["/go/", "/api/"] },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
