import { afterEach, describe, expect, it, vi } from "vitest";
import { siteConfig } from "@/config/site";
import { getAllDesigns } from "@/content/designs";
import { getActiveTools, getAllTools } from "@/tools/registry";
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

  it("contains the five legal pages", () => {
    for (const doc of ["privacy", "terms", "cookies", "affiliate-disclosure", "imprint"]) {
      expect(urls).toContain(`${siteConfig.url}/en/legal/${doc}`);
    }
  });

  it("contains the tools directory and one URL per active tool", () => {
    expect(urls).toContain(`${siteConfig.url}/en/tools`);
    const active = getActiveTools();
    expect(active).toHaveLength(19);
    for (const tool of active) {
      expect(urls).toContain(`${siteConfig.url}/en/tools/${tool.slug}`);
    }
  });

  it("leaves out planned tools, which have no page", () => {
    const planned = getAllTools().filter((tool) => tool.pipeline === "planned");
    expect(planned.length).toBeGreaterThan(0);
    for (const tool of planned) {
      expect(urls).not.toContain(`${siteConfig.url}/en/tools/${tool.slug}`);
    }
  });

  it("lists every page in English and in German, with the same paths", () => {
    const english = urls.filter((url) => url.startsWith(`${siteConfig.url}/en`));
    const german = urls.filter((url) => url.startsWith(`${siteConfig.url}/de`));
    expect(english.length).toBeGreaterThan(0);
    expect(german.map((url) => url.replace(`${siteConfig.url}/de`, ""))).toEqual(
      english.map((url) => url.replace(`${siteConfig.url}/en`, "")),
    );
    expect(urls).toContain(`${siteConfig.url}/de`);
    expect(urls).toContain(`${siteConfig.url}/de/legal/imprint`);
  });

  it("gives every URL its British English, German and default versions", () => {
    for (const entry of sitemap()) {
      const path = entry.url.replace(/^.*?\/(en|de)(?=\/|$)/, "");
      expect(entry.alternates?.languages, entry.url).toEqual({
        "en-GB": `${siteConfig.url}/en${path}`,
        "de-DE": `${siteConfig.url}/de${path}`,
        "x-default": `${siteConfig.url}/en${path}`,
      });
    }
  });

  it("lists only absolute URLs on the site's own origin, each once", () => {
    expect(urls).toHaveLength(2 * (3 + getAllDesigns().length + getActiveTools().length + 5));
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) {
      expect(url.startsWith(`${siteConfig.url}/`)).toBe(true);
      expect(() => new URL(url)).not.toThrow();
    }
  });
});

describe("robots", () => {
  it("allows all crawlers, keeps them off the redirect and the API, and points to the sitemap", () => {
    const result = robots();

    expect(result.rules).toEqual({ userAgent: "*", allow: "/", disallow: ["/go/", "/api/"] });
    // The admin panel is not named anywhere a visitor can read.
    expect(JSON.stringify(result)).not.toMatch(/admin/i);
    expect(result.sitemap).toBe(`${siteConfig.url}/sitemap.xml`);
  });
});

describe("with a trailing slash in NEXT_PUBLIC_SITE_URL", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("builds sitemap and robots URLs without a double slash", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.example.com/");
    vi.resetModules();
    const { default: freshSitemap } = await import("./sitemap");
    const { default: freshRobots } = await import("./robots");

    const fresh = freshSitemap().map((entry) => entry.url);
    expect(fresh).toContain("https://www.example.com/en");
    expect(fresh).toContain("https://www.example.com/en/explore");
    for (const url of fresh) {
      expect(new URL(url).pathname).not.toContain("//");
    }
    expect(freshRobots().sitemap).toBe("https://www.example.com/sitemap.xml");
  });
});
