// @vitest-environment node
import { describe, expect, it } from "vitest";
import { paymentsEnabled, readPaymentsEnv } from "./config";

const ON = {
  PAYMENTS_ENABLED: "1",
  STRIPE_SECRET_KEY: "sk_test_abc",
  STRIPE_WEBHOOK_SECRET: "whsec_abc",
};
const AUTH = {
  NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
};

describe("readPaymentsEnv", () => {
  it("is off without the switch or with it set to anything but 1", () => {
    expect(readPaymentsEnv({ ...ON, PAYMENTS_ENABLED: undefined })).toBeNull();
    expect(readPaymentsEnv({ ...ON, PAYMENTS_ENABLED: "0" })).toBeNull();
    expect(readPaymentsEnv({ ...ON, PAYMENTS_ENABLED: "true" })).toBeNull();
  });

  it("reads test keys", () => {
    expect(readPaymentsEnv(ON)).toEqual({
      stripeKey: "sk_test_abc",
      webhookSecret: "whsec_abc",
      automaticTax: false,
      live: false,
    });
    expect(readPaymentsEnv({ ...ON, STRIPE_SECRET_KEY: "rk_test_abc" })?.stripeKey).toBe("rk_test_abc");
  });

  it("refuses a live key unless live payments are allowed", () => {
    expect(readPaymentsEnv({ ...ON, STRIPE_SECRET_KEY: "sk_live_x" })).toBeNull();
    expect(readPaymentsEnv({ ...ON, STRIPE_SECRET_KEY: "sk_live_x", PAYMENTS_ALLOW_LIVE: "1" })?.live).toBe(true);
  });

  it("refuses a key or a webhook secret of the wrong shape", () => {
    expect(readPaymentsEnv({ ...ON, STRIPE_SECRET_KEY: "pk_test_x" })).toBeNull();
    expect(readPaymentsEnv({ ...ON, STRIPE_WEBHOOK_SECRET: "abc" })).toBeNull();
    expect(readPaymentsEnv({ ...ON, STRIPE_WEBHOOK_SECRET: undefined })).toBeNull();
  });

  it("asks Stripe for tax only when STRIPE_AUTOMATIC_TAX is 1", () => {
    expect(readPaymentsEnv({ ...ON, STRIPE_AUTOMATIC_TAX: "1" })?.automaticTax).toBe(true);
    expect(readPaymentsEnv({ ...ON, STRIPE_AUTOMATIC_TAX: "yes" })?.automaticTax).toBe(false);
  });
});

describe("paymentsEnabled", () => {
  it("is on with the switch, valid keys and a service role", () => {
    expect(paymentsEnabled({ ...ON, ...AUTH })).toBe(true);
  });

  it("is off without a service role key or without auth", () => {
    expect(paymentsEnabled({ ...ON, ...AUTH, SUPABASE_SERVICE_ROLE_KEY: undefined })).toBe(false);
    expect(paymentsEnabled(ON)).toBe(false);
  });

  it("is off with auth but no switch", () => {
    expect(paymentsEnabled(AUTH)).toBe(false);
  });
});
