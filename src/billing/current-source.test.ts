// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { getBillingRecords, getBillingSource } from "./current-source";

const createClient = vi.hoisted(() => vi.fn(() => ({ from: vi.fn(), rpc: vi.fn() })));
vi.mock("@supabase/supabase-js", () => ({ createClient }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

const supabase = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
};

function env(values: Record<string, string | undefined>) {
  for (const name of [
    "NODE_ENV",
    "ACCOUNTS_DEV_FAKE",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "PAYMENTS_ENABLED",
    "STRIPE_SECRET_KEY",
    "STRIPE_WEBHOOK_SECRET",
  ]) {
    vi.stubEnv(name, values[name]);
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
  createClient.mockClear();
});

describe("billing records", () => {
  it("are read while payments are switched off, so that what was bought stays bought", async () => {
    env({ NODE_ENV: "production", ...supabase, SUPABASE_SERVICE_ROLE_KEY: "service" });
    expect(await getBillingSource()).toBeNull();
    expect(await getBillingRecords()).not.toBeNull();
  });

  it("are nothing without the service-role key", async () => {
    env({ NODE_ENV: "production", ...supabase });
    expect(await getBillingRecords()).toBeNull();
  });
});
