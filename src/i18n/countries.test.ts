import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import { countryName } from "./countries";

describe("countryName", () => {
  it("names the company's country in German on German pages", () => {
    expect(countryName(siteConfig.company.country, "de")).toBe("Bulgarien");
    expect(countryName(siteConfig.company.country, "en")).toBe("Bulgaria");
  });

  it("keeps a country it has no German name for as it is", () => {
    expect(countryName("Atlantis", "de")).toBe("Atlantis");
  });
});
