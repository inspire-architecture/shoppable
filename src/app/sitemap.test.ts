import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import { getAllDesigns } from "@/content/designs";
import robots from "./robots";
import sitemap from "./sitemap";

describe("sitemap", () => {
  const urls = sitemap().map((entry) => entry.url);

  it("contains the landing page and the explore page", () => {
    expect(urls).toContain(`${siteConfig.url}/en`);
    expect(urls).toContain(`${siteConfig.url}/en/explore`);
  });

  it("contains one URL per design", () => {
    const designs = getAllDesigns();
    expect(designs.length).toBeGreaterThan(0);
    for (const design of designs) {
      expect(urls).toContain(`${siteConfig.url}/en/explore/${design.slug}`);
    }
  });

  it("contains the four legal pages", () => {
    for (const doc of ["privacy", "terms", "affiliate-disclosure", "imprint"]) {
      expect(urls).toContain(`${siteConfig.url}/en/legal/${doc}`);
    }
  });

  it("lists only absolute URLs on the site's own origin, each once", () => {
    expect(urls).toHaveLength(2 + getAllDesigns().length + 4);
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) {
      expect(url.startsWith(`${siteConfig.url}/`)).toBe(true);
      expect(() => new URL(url)).not.toThrow();
    }
  });
});

describe("robots", () => {
  it("allows all crawlers and points to the sitemap", () => {
    const result = robots();

    expect(result.rules).toEqual({ userAgent: "*", allow: "/" });
    expect(result.sitemap).toBe(`${siteConfig.url}/sitemap.xml`);
  });
});
