import { describe, expect, it } from "vitest";
import { siteConfig } from "./site";

describe("siteConfig", () => {
  it("carries the working brand name", () => {
    expect(siteConfig.name).toBe("Shoppable");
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
