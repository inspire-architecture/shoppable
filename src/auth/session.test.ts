import { redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthGateway, AuthUser } from "./gateway";
import { getAuthGateway } from "./server";
import { getSession, requireUser } from "./session";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock("./server", () => ({ getAuthGateway: vi.fn() }));

function gateway(user: AuthUser | null): AuthGateway {
  return { getUser: vi.fn(async () => user) } as unknown as AuthGateway;
}

const user: AuthUser = { id: "user-1", email: "sam@example.com", emailConfirmed: true, name: "Sam" };

beforeEach(() => {
  vi.mocked(redirect).mockClear();
  vi.mocked(getAuthGateway).mockReset();
});

describe("getSession", () => {
  it("is null, without asking anything, while sign-in is not configured", async () => {
    vi.mocked(getAuthGateway).mockResolvedValue(null);

    await expect(getSession()).resolves.toBeNull();
  });

  it("is null for a signed-out visitor", async () => {
    vi.mocked(getAuthGateway).mockResolvedValue(gateway(null));

    await expect(getSession()).resolves.toBeNull();
  });

  it("is the user the auth service vouches for", async () => {
    vi.mocked(getAuthGateway).mockResolvedValue(gateway(user));

    await expect(getSession()).resolves.toEqual({
      userId: "user-1",
      email: "sam@example.com",
      emailConfirmed: true,
      name: "Sam",
    });
  });

  it("is null when the auth service cannot be reached, instead of failing the page", async () => {
    vi.mocked(getAuthGateway).mockResolvedValue({
      getUser: vi.fn(async () => {
        throw new Error("network");
      }),
    } as unknown as AuthGateway);

    await expect(getSession()).resolves.toBeNull();
  });
});

describe("requireUser", () => {
  it("returns the session of a signed-in user", async () => {
    vi.mocked(getAuthGateway).mockResolvedValue(gateway(user));

    await expect(requireUser("/en/account")).resolves.toMatchObject({ userId: "user-1" });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("sends a signed-out visitor to sign-in, carrying the page to come back to", async () => {
    vi.mocked(getAuthGateway).mockResolvedValue(gateway(null));

    await expect(requireUser("/en/account/designs")).rejects.toThrow(
      "NEXT_REDIRECT /en/sign-in?returnTo=%2Fen%2Faccount%2Fdesigns",
    );
  });

  it("only ever carries a path on this site", async () => {
    vi.mocked(getAuthGateway).mockResolvedValue(gateway(null));

    await expect(requireUser("https://evil.example/en/account")).rejects.toThrow(
      "NEXT_REDIRECT /en/sign-in?returnTo=%2Fen%2Faccount",
    );
  });
});
