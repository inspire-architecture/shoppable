// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { getUsageSource } from "./current-source";

const createClient = vi.hoisted(() => vi.fn(() => ({ from: vi.fn() })));
vi.mock("@supabase/supabase-js", () => ({ createClient }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

function env(values: Record<string, string | undefined>) {
  for (const name of [
    "NODE_ENV",
    "ACCOUNTS_DEV_FAKE",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
  ]) {
    vi.stubEnv(name, values[name]);
  }
}

const project = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
};

afterEach(() => {
  vi.unstubAllEnvs();
  createClient.mockClear();
  delete (globalThis as { __devUsageState?: unknown }).__devUsageState;
});

describe("getUsageSource", () => {
  it("is nothing while sign-in is not configured", async () => {
    env({ NODE_ENV: "production" });
    expect(await getUsageSource()).toBeNull();
  });

  it("is nothing without the service-role key: the event tables are closed to every other role", async () => {
    env({ NODE_ENV: "production", ...project });
    expect(await getUsageSource()).toBeNull();
    expect(createClient).not.toHaveBeenCalled();
  });

  it("is the Supabase project, through the service role, when it is configured", async () => {
    env({ NODE_ENV: "production", ...project, SUPABASE_SERVICE_ROLE_KEY: "service-key" });

    expect(await getUsageSource()).not.toBeNull();
    expect(createClient).toHaveBeenCalledWith("https://abcdefgh.supabase.co", "service-key", expect.anything());
  });

  it("never uses the fake data source in a production build, whatever the flag says", async () => {
    for (const mode of ["designs", "quota", "admin"]) {
      env({ NODE_ENV: "production", ACCOUNTS_DEV_FAKE: mode });
      expect(await getUsageSource(), mode).toBeNull();
      expect((globalThis as { __devUsageState?: unknown }).__devUsageState, mode).toBeUndefined();
    }
  });

  it("uses the fake data source in development when the flag names a mode", async () => {
    env({ NODE_ENV: "development", ACCOUNTS_DEV_FAKE: "quota" });
    const source = await getUsageSource();

    // The made-up person has used this month's free designs in this mode.
    const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    expect(await source?.countRenders("00000000-0000-4000-8000-000000000001", monthStart.toISOString())).toBe(3);
    expect(createClient).not.toHaveBeenCalled();
  });
});
