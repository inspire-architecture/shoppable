import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveSiteUrl, siteConfig } from "./site";

describe("siteConfig", () => {
  it("carries the brand name", () => {
    expect(siteConfig.name).toBe("Roomlinq");
  });

  it("names the operating company", () => {
    expect(siteConfig.company.legalName).toBe("Крафтбилд1 ООД");
    expect(siteConfig.company.country).toBe("Bulgaria");
  });

  it("leaves unknown company details empty instead of inventing them", () => {
    expect(siteConfig.company.legalNameLatin).toBeNull();
    expect(siteConfig.company.address).toBeNull();
    expect(siteConfig.company.registrationNumber).toBeNull();
    expect(siteConfig.company.vatNumber).toBeNull();
    expect(siteConfig.company.contactEmail).toBeNull();
  });

  it("ships English only, for the UK and German markets", () => {
    expect(siteConfig.defaultLocale).toBe("en");
    expect(siteConfig.locales).toEqual(["en"]);
    expect(siteConfig.markets).toEqual([
      { country: "GB", currency: "GBP" },
      { country: "DE", currency: "EUR" },
    ]);
  });

  it("marks legal copy as not yet reviewed", () => {
    expect(siteConfig.legalReviewed).toBe(false);
  });
});

describe("resolveSiteUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("falls back to the local address outside production when the variable is not set", () => {
    expect(process.env.NODE_ENV).not.toBe("production");
    expect(resolveSiteUrl(undefined)).toBe("http://localhost:3000");
    vi.stubEnv("NODE_ENV", "development");
    expect(resolveSiteUrl(undefined)).toBe("http://localhost:3000");
  });

  it("falls back to the production address in production when the variable is not set", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(resolveSiteUrl(undefined)).toBe("https://roomlinq.com");
  });

  it("takes the environment as an argument, for the launch check", () => {
    expect(resolveSiteUrl(undefined, "production")).toBe("https://roomlinq.com");
    expect(resolveSiteUrl("  ", "production")).toBe("https://roomlinq.com");
    expect(resolveSiteUrl(undefined, "test")).toBe("http://localhost:3000");
  });

  it.each(["", "   ", "\n"])("falls back to the local address for %j", (raw) => {
    expect(resolveSiteUrl(raw)).toBe("http://localhost:3000");
  });

  it("lets a set variable win over the production default", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(resolveSiteUrl("https://preview.example.com/")).toBe(
      "https://preview.example.com",
    );
  });

  it("keeps a valid URL as it is", () => {
    expect(resolveSiteUrl("https://www.example.com")).toBe(
      "https://www.example.com",
    );
    expect(resolveSiteUrl("http://preview.example.com:8080")).toBe(
      "http://preview.example.com:8080",
    );
  });

  it("strips trailing slashes", () => {
    expect(resolveSiteUrl("https://www.example.com/")).toBe(
      "https://www.example.com",
    );
    expect(resolveSiteUrl("https://www.example.com///")).toBe(
      "https://www.example.com",
    );
    expect(resolveSiteUrl("https://www.example.com/shop/")).toBe(
      "https://www.example.com/shop",
    );
  });

  it("ignores whitespace around the value", () => {
    expect(resolveSiteUrl("  https://www.example.com/ ")).toBe(
      "https://www.example.com",
    );
  });

  it.each([
    "www.example.com",
    "ftp://www.example.com",
    "https://",
    "https:www.example.com",
    "not a url",
  ])("throws for %j, which is not an http(s) URL", (raw) => {
    expect(() => resolveSiteUrl(raw)).toThrow(
      new Error(`NEXT_PUBLIC_SITE_URL: must be an http(s) URL, got "${raw}"`),
    );
  });

  it("is what siteConfig.url is built from", () => {
    expect(siteConfig.url).toBe(
      resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL),
    );
  });
});
