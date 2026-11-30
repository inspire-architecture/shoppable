// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { isAdmin } from "@/auth/admin";
import { DEV_USER } from "@/auth/dev-fake";
import { getAdminSource, isSampleData } from "./current-source";

const createClient = vi.hoisted(() => vi.fn(() => ({ from: vi.fn() })));
vi.mock("@supabase/supabase-js", () => ({ createClient }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: vi.fn(), redirect: vi.fn() }));

function env(values: Record<string, string | undefined>) {
  for (const name of [
    "NODE_ENV",
    "ACCOUNTS_DEV_FAKE",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "ADMIN_EMAILS",
  ]) {
    vi.stubEnv(name, values[name]);
  }
}

const project = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
};
const fakeAdmin = { userId: DEV_USER.id, email: DEV_USER.email, emailConfirmed: true, name: DEV_USER.name };

afterEach(() => {
  vi.unstubAllEnvs();
  createClient.mockClear();
  delete (globalThis as { __devAdminData?: unknown }).__devAdminData;
});

describe("getAdminSource", () => {
  it("is nothing without the project or without its service-role key", () => {
    env({ NODE_ENV: "production" });
    expect(getAdminSource()).toBeNull();

    env({ NODE_ENV: "production", ...project });
    expect(getAdminSource()).toBeNull();
    expect(createClient).not.toHaveBeenCalled();
  });

  it("reads the Supabase project through the service role when it is configured", () => {
    env({ NODE_ENV: "production", ...project, SUPABASE_SERVICE_ROLE_KEY: "service-key" });

    expect(getAdminSource()).not.toBeNull();
    expect(createClient).toHaveBeenCalledWith("https://abcdefgh.supabase.co", "service-key", expect.anything());
    expect(isSampleData()).toBe(false);
  });

  it("never serves the fake figures in a production build, whatever the flag says", () => {
    for (const mode of ["admin", "admin-billing"]) {
      env({ NODE_ENV: "production", ACCOUNTS_DEV_FAKE: mode });

      expect(getAdminSource(), mode).toBeNull();
      expect(isSampleData(), mode).toBe(false);
      // Nor is the fake's made-up person an administrator there.
      expect(isAdmin(fakeAdmin), mode).toBe(false);
      expect((globalThis as { __devAdminData?: unknown }).__devAdminData, mode).toBeUndefined();
    }
  });

  it("does not let the flag reach past a configured project in production", () => {
    env({
      NODE_ENV: "production",
      ACCOUNTS_DEV_FAKE: "admin",
      ...project,
      SUPABASE_SERVICE_ROLE_KEY: "service-key",
      ADMIN_EMAILS: "owner@example.com",
    });

    expect(getAdminSource()).not.toBeNull();
    expect(createClient).toHaveBeenCalledTimes(1);
    expect(isAdmin(fakeAdmin)).toBe(false);
  });

  it("serves the fake figures in development, in the admin modes only", async () => {
    env({ NODE_ENV: "development", ACCOUNTS_DEV_FAKE: "designs" });
    expect(getAdminSource()).toBeNull();
    expect(isAdmin(fakeAdmin)).toBe(false);

    env({ NODE_ENV: "development", ACCOUNTS_DEV_FAKE: "admin" });
    const source = getAdminSource();
    expect(source).not.toBeNull();
    expect(isSampleData()).toBe(true);
    expect(isAdmin(fakeAdmin)).toBe(true);
    expect(createClient).not.toHaveBeenCalled();
    // As on the real site today: no payments, no subscriptions, no orders.
    expect(await source?.subscriptions()).toEqual([]);
  });
});
