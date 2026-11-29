import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import { dynamicParams, generateStaticParams } from "./layout";

describe("locale layout", () => {
  it("generates one static entry per configured locale", () => {
    expect(generateStaticParams()).toEqual(
      siteConfig.locales.map((locale) => ({ locale })),
    );
  });

  it("serves the static 404 page for any locale that was not generated", () => {
    expect(dynamicParams).toBe(false);
  });
});
