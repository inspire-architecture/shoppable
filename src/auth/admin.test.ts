import { notFound } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isAdmin, requireAdmin } from "./admin";
import { DEV_USER } from "./dev-fake";
import { devFakeMode, readAuthEnv } from "./env";
import { getSession, type Session } from "./session";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("./env", () => ({ readAuthEnv: vi.fn(), devFakeMode: vi.fn() }));
vi.mock("./session", () => ({ getSession: vi.fn() }));

function env(adminEmails: string[]) {
  return { url: "https://x.supabase.co", anonKey: "anon", serviceRoleKey: null, adminEmails };
}

function session(patch: Partial<Session> = {}): Session {
  return { userId: "user-1", email: "owner@example.com", emailConfirmed: true, name: null, ...patch };
}

beforeEach(() => {
  vi.mocked(readAuthEnv).mockReset().mockReturnValue(env(["owner@example.com"]));
  vi.mocked(devFakeMode).mockReset().mockReturnValue(null);
  vi.mocked(getSession).mockReset();
  vi.mocked(notFound).mockClear();
});

describe("isAdmin", () => {
  it("matches a listed email whatever its case", () => {
    expect(isAdmin(session())).toBe(true);
    expect(isAdmin(session({ email: "Owner@Example.COM" }))).toBe(true);
    expect(isAdmin(session({ email: "someone@example.com" }))).toBe(false);
  });

  it("never treats an unconfirmed email as an admin", () => {
    expect(isAdmin(session({ emailConfirmed: false }))).toBe(false);
  });

  it("makes nobody an admin while the list is empty or sign-in is not configured", () => {
    vi.mocked(readAuthEnv).mockReturnValue(env([]));
    expect(isAdmin(session())).toBe(false);
    expect(isAdmin(session({ email: "" }))).toBe(false);

    vi.mocked(readAuthEnv).mockReturnValue(null);
    expect(isAdmin(session())).toBe(false);
  });

  it("is false without a session", () => {
    expect(isAdmin(null)).toBe(false);
  });
});

describe("requireAdmin", () => {
  it("returns the session of an admin", async () => {
    vi.mocked(getSession).mockResolvedValue(session());

    await expect(requireAdmin()).resolves.toEqual(session());
    expect(notFound).not.toHaveBeenCalled();
  });

  it("answers with the 404 page for a signed-out visitor and for a user who is not an admin", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    await expect(requireAdmin()).rejects.toThrow("NEXT_NOT_FOUND");

    vi.mocked(getSession).mockResolvedValue(session({ email: "someone@example.com" }));
    await expect(requireAdmin()).rejects.toThrow("NEXT_NOT_FOUND");

    expect(notFound).toHaveBeenCalledTimes(2);
  });
});

describe("the development fake's administrator", () => {
  const fakeUser = (): Session => ({
    userId: DEV_USER.id,
    email: DEV_USER.email,
    emailConfirmed: true,
    name: DEV_USER.name,
  });

  it("is the made-up person, in the admin modes of the fake data source only", () => {
    vi.mocked(readAuthEnv).mockReturnValue(null);

    for (const mode of ["admin", "admin-billing"] as const) {
      vi.mocked(devFakeMode).mockReturnValue(mode);
      expect(isAdmin(fakeUser()), mode).toBe(true);
      expect(isAdmin(session()), mode).toBe(false);
    }
    for (const mode of ["designs", "empty", "quota", "signed-out"] as const) {
      vi.mocked(devFakeMode).mockReturnValue(mode);
      expect(isAdmin(fakeUser()), mode).toBe(false);
    }
  });

  it("is nobody once the fake data source is off, as it always is in production", () => {
    vi.mocked(devFakeMode).mockReturnValue(null);
    vi.mocked(readAuthEnv).mockReturnValue(null);

    expect(isAdmin(fakeUser())).toBe(false);
  });
});
