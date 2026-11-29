import { describe, expect, it } from "vitest";
import { type SiteConfig, siteConfig } from "../src/config/site";
import { launchConfig, missingLaunchFields } from "./check-launch";

const complete: SiteConfig = {
  ...siteConfig,
  url: "https://www.example.com",
  legalReviewed: true,
  company: {
    ...siteConfig.company,
    legalNameLatin: "Example Company Ltd",
    address: "1 Example Street, Example City",
    registrationNumber: "000000000",
    vatNumber: "XX000000000",
    contactEmail: "hello@company.example",
  },
};

describe("missingLaunchFields", () => {
  it("checks the configuration of a production build", () => {
    expect(launchConfig(undefined).url).toBe("https://roomlinq.com");
    expect(launchConfig("https://www.example.com/").url).toBe(
      "https://www.example.com",
    );
    expect(launchConfig(undefined).company).toEqual(siteConfig.company);
  });

  it("lists every field that is still unknown, without the site URL, for the production default", () => {
    expect(missingLaunchFields(launchConfig(undefined))).toEqual([
      "legalNameLatin",
      "address",
      "registrationNumber",
      "vatNumber",
      "contactEmail",
      "legalReviewed",
    ]);
  });

  it("returns nothing when the site URL and all company fields are set and legal copy is reviewed", () => {
    expect(missingLaunchFields(complete)).toEqual([]);
  });

  it("reports a single missing field", () => {
    expect(
      missingLaunchFields({
        ...complete,
        company: { ...complete.company, vatNumber: null },
      }),
    ).toEqual(["vatNumber"]);
  });

  it("treats a blank value as missing", () => {
    expect(
      missingLaunchFields({
        ...complete,
        company: { ...complete.company, address: "  " },
      }),
    ).toEqual(["address"]);
  });

  it("reports unreviewed legal copy on its own", () => {
    expect(missingLaunchFields({ ...complete, legalReviewed: false })).toEqual([
      "legalReviewed",
    ]);
  });

  it.each(["http://localhost:3000", "https://localhost"])(
    "reports the site URL %s, which is on localhost, on its own",
    (url) => {
      expect(missingLaunchFields({ ...complete, url })).toEqual(["siteUrl"]);
    },
  );
});
