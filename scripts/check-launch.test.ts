import { describe, expect, it } from "vitest";
import { type SiteConfig, siteConfig } from "../src/config/site";
import { launchConfig, missingLaunchFields, paymentsLaunchWarnings } from "./check-launch";

const complete: SiteConfig = {
  ...siteConfig,
  url: "https://www.example.com",
  legalStatus: "owner-approved",
  company: {
    ...siteConfig.company,
    legalNameLatin: "Example Company Ltd",
    address: "1 Example Street, Example City",
    addressLocal: "ул. „Примерна“ 1, Примерен град",
    registrationNumber: "000000000",
    vatNumber: "XX000000000",
    contactEmail: "hello@company.example",
    managingDirector: "Example Person",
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

  it("finds only the managing director missing in the site's own configuration for the production default", () => {
    expect(missingLaunchFields(launchConfig(undefined))).toEqual(["managingDirector"]);
  });

  it("returns nothing when the site URL and all company fields are set and the legal copy is approved", () => {
    expect(missingLaunchFields(complete)).toEqual([]);
    expect(missingLaunchFields({ ...complete, legalStatus: "lawyer-reviewed" })).toEqual([]);
  });

  it("lists every company detail that is not known, in the order of the config", () => {
    expect(
      missingLaunchFields({
        ...complete,
        company: {
          ...complete.company,
          legalNameLatin: null,
          address: null,
          addressLocal: null,
          registrationNumber: null,
          vatNumber: null,
          contactEmail: null,
          managingDirector: null,
        },
      }),
    ).toEqual([
      "legalNameLatin",
      "address",
      "addressLocal",
      "registrationNumber",
      "vatNumber",
      "contactEmail",
      "managingDirector",
    ]);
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

  it("reports legal copy that is still a draft on its own", () => {
    expect(missingLaunchFields({ ...complete, legalStatus: "draft" })).toEqual([
      "legalStatus",
    ]);
  });

  it.each(["http://localhost:3000", "https://localhost"])(
    "reports the site URL %s, which is on localhost, on its own",
    (url) => {
      expect(missingLaunchFields({ ...complete, url })).toEqual(["siteUrl"]);
    },
  );
});

describe("paymentsLaunchWarnings", () => {
  const ready = {
    PAYMENTS_ENABLED: "1",
    STRIPE_SECRET_KEY: "sk_test_abc",
    STRIPE_WEBHOOK_SECRET: "whsec_abc",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    RESEND_API_KEY: "re_abc",
    EMAIL_FROM: "Roomlinq <orders@example.com>",
  };

  it("says nothing while payments are off", () => {
    expect(paymentsLaunchWarnings({}, "2026-12-01")).toEqual([]);
    expect(paymentsLaunchWarnings({ ...ready, PAYMENTS_ENABLED: "0" }, "2026-12-01")).toEqual([]);
  });

  it("says nothing when everything a paid launch needs is set", () => {
    expect(paymentsLaunchWarnings(ready, "2026-12-17")).toEqual([]);
  });

  it("warns about a missing or malformed webhook secret", () => {
    const { STRIPE_WEBHOOK_SECRET: _, ...noSecret } = ready;
    expect(paymentsLaunchWarnings(noSecret, "2026-12-17")).toEqual([
      expect.stringContaining("STRIPE_WEBHOOK_SECRET"),
    ]);
    expect(paymentsLaunchWarnings({ ...ready, STRIPE_WEBHOOK_SECRET: "abc" }, "2026-12-17")).toHaveLength(1);
  });

  it("warns about a live key without PAYMENTS_ALLOW_LIVE, and not with it", () => {
    const live = { ...ready, STRIPE_SECRET_KEY: "sk_live_abc" };
    expect(paymentsLaunchWarnings(live, "2026-12-17")).toEqual([
      expect.stringContaining("PAYMENTS_ALLOW_LIVE"),
    ]);
    expect(paymentsLaunchWarnings({ ...live, PAYMENTS_ALLOW_LIVE: "1" }, "2026-12-17")).toEqual([]);
  });

  it("warns about a missing or malformed Stripe key", () => {
    expect(paymentsLaunchWarnings({ ...ready, STRIPE_SECRET_KEY: "pk_test_abc" }, "2026-12-17")).toEqual([
      expect.stringContaining("STRIPE_SECRET_KEY"),
    ]);
  });

  it("warns about a missing service role key", () => {
    expect(paymentsLaunchWarnings({ ...ready, SUPABASE_SERVICE_ROLE_KEY: " " }, "2026-12-17")).toEqual([
      expect.stringContaining("SUPABASE_SERVICE_ROLE_KEY"),
    ]);
  });

  it("warns about each missing email setting", () => {
    expect(paymentsLaunchWarnings({ ...ready, RESEND_API_KEY: "", EMAIL_FROM: undefined }, "2026-12-17")).toEqual([
      expect.stringContaining("RESEND_API_KEY"),
      expect.stringContaining("EMAIL_FROM"),
    ]);
  });

  it("warns while the legal pages are dated before the payments texts", () => {
    expect(paymentsLaunchWarnings(ready, "2026-12-01")).toEqual([expect.stringContaining("LEGAL_UPDATED")]);
    expect(paymentsLaunchWarnings(ready, "2027-01-05")).toEqual([]);
  });
});
