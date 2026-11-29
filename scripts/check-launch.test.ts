import { describe, expect, it } from "vitest";
import { type SiteConfig, siteConfig } from "../src/config/site";
import { missingLaunchFields } from "./check-launch";

const complete: SiteConfig = {
  ...siteConfig,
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
  it("lists every field that is still unknown in the current config", () => {
    expect(missingLaunchFields(siteConfig)).toEqual([
      "legalNameLatin",
      "address",
      "registrationNumber",
      "vatNumber",
      "contactEmail",
      "legalReviewed",
    ]);
  });

  it("returns nothing when all company fields are set and legal copy is reviewed", () => {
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
});
