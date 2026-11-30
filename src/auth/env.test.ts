import { describe, expect, it } from "vitest";
import { devFakeMode, isAuthAvailable, readAuthEnv } from "./env";

const full = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefgh.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  ADMIN_EMAILS: " Owner@Example.com, second@example.com ,, ",
};

describe("readAuthEnv", () => {
  it("is null when the project URL or the anon key is missing or blank", () => {
    expect(readAuthEnv({})).toBeNull();
    expect(readAuthEnv({ ...full, NEXT_PUBLIC_SUPABASE_URL: undefined })).toBeNull();
    expect(readAuthEnv({ ...full, NEXT_PUBLIC_SUPABASE_URL: "  " })).toBeNull();
    expect(readAuthEnv({ ...full, NEXT_PUBLIC_SUPABASE_ANON_KEY: "" })).toBeNull();
  });

  it("is null when the project URL is not an https address, apart from a local stack", () => {
    expect(readAuthEnv({ ...full, NEXT_PUBLIC_SUPABASE_URL: "abcdefgh.supabase.co" })).toBeNull();
    expect(readAuthEnv({ ...full, NEXT_PUBLIC_SUPABASE_URL: "http://abcdefgh.supabase.co" })).toBeNull();
    expect(readAuthEnv({ ...full, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" })?.url).toBe(
      "http://127.0.0.1:54321",
    );
    expect(readAuthEnv({ ...full, NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321/" })?.url).toBe(
      "http://localhost:54321",
    );
  });

  it("reads the keys and the admin emails, trimmed and in lower case", () => {
    expect(readAuthEnv(full)).toEqual({
      url: "https://abcdefgh.supabase.co",
      anonKey: "anon-key",
      serviceRoleKey: "service-key",
      adminEmails: ["owner@example.com", "second@example.com"],
    });
  });

  it("works without the service-role key and without admins", () => {
    expect(
      readAuthEnv({
        NEXT_PUBLIC_SUPABASE_URL: full.NEXT_PUBLIC_SUPABASE_URL,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: full.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      }),
    ).toEqual({
      url: "https://abcdefgh.supabase.co",
      anonKey: "anon-key",
      serviceRoleKey: null,
      adminEmails: [],
    });
  });
});

describe("devFakeMode", () => {
  it("is off unless the flag names a mode", () => {
    expect(devFakeMode({ NODE_ENV: "development" })).toBeNull();
    expect(devFakeMode({ NODE_ENV: "development", ACCOUNTS_DEV_FAKE: "" })).toBeNull();
    expect(devFakeMode({ NODE_ENV: "development", ACCOUNTS_DEV_FAKE: "1" })).toBeNull();
    expect(devFakeMode({ NODE_ENV: "development", ACCOUNTS_DEV_FAKE: "true" })).toBeNull();
  });

  it("is the named mode in development", () => {
    for (const mode of ["designs", "empty", "signed-out", "quota", "admin", "admin-billing"] as const) {
      expect(devFakeMode({ NODE_ENV: "development", ACCOUNTS_DEV_FAKE: mode })).toBe(mode);
    }
  });

  it("is refused in production, whatever the flag says", () => {
    for (const mode of ["designs", "empty", "signed-out", "quota", "admin", "admin-billing"]) {
      expect(devFakeMode({ NODE_ENV: "production", ACCOUNTS_DEV_FAKE: mode })).toBeNull();
      expect(devFakeMode({ NODE_ENV: "test", ACCOUNTS_DEV_FAKE: mode })).toBeNull();
    }
  });

  it("is refused when NODE_ENV is not set at all", () => {
    expect(devFakeMode({ ACCOUNTS_DEV_FAKE: "designs" })).toBeNull();
  });
});

describe("isAuthAvailable", () => {
  it("is false without the variables", () => {
    expect(isAuthAvailable({ NODE_ENV: "production" })).toBe(false);
    expect(isAuthAvailable({ NODE_ENV: "production", ACCOUNTS_DEV_FAKE: "designs" })).toBe(false);
  });

  it("is true with the variables, or with the fake data source in development", () => {
    expect(isAuthAvailable({ NODE_ENV: "production", ...full })).toBe(true);
    expect(isAuthAvailable({ NODE_ENV: "development", ACCOUNTS_DEV_FAKE: "empty" })).toBe(true);
  });
});
