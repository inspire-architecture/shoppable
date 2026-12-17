// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isAdmin } from "@/auth/admin";
import { getSession } from "@/auth/session";
import { getProfile } from "@/designs/store";
import { GET } from "./route";

vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/auth/admin", () => ({ isAdmin: vi.fn() }));
vi.mock("@/designs/store", () => ({ getProfile: vi.fn() }));

beforeEach(() => {
  vi.mocked(getSession).mockReset();
  vi.mocked(isAdmin).mockReset().mockReturnValue(false);
  // No name in the profile unless a test sets one.
  vi.mocked(getProfile)
    .mockReset()
    .mockResolvedValue({ displayName: null, market: "GB", createdAt: "2026-11-01T00:00:00.000Z" });
});

describe("GET /auth/session", () => {
  it("says that a visitor is signed out, and nothing else", async () => {
    vi.mocked(getSession).mockResolvedValue(null);

    const response = await GET();

    expect(await response.json()).toEqual({ signedIn: false });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("gives the header what it shows for a signed-in user: a name and an initial, not the id", async () => {
    vi.mocked(getSession).mockResolvedValue({
      userId: "user-1",
      email: "sam@example.com",
      emailConfirmed: true,
      name: "Sam Taylor",
    });

    const response = await GET();
    const body = await response.json();

    expect(body).toEqual({ signedIn: true, name: "Sam Taylor", initial: "S" });
    expect(JSON.stringify(body)).not.toContain("user-1");
    expect(JSON.stringify(body)).not.toContain("sam@example.com");
  });

  it("uses the first letter of the email address when there is no name", async () => {
    vi.mocked(getSession).mockResolvedValue({
      userId: "user-1",
      email: "sam@example.com",
      emailConfirmed: true,
      name: null,
    });

    expect(await (await GET()).json()).toEqual({ signedIn: true, name: null, initial: "S" });
  });

  it("prefers the name the user set in their profile", async () => {
    vi.mocked(getSession).mockResolvedValue({
      userId: "user-1",
      email: "sam@example.com",
      emailConfirmed: true,
      name: "Sam Taylor",
    });
    vi.mocked(getProfile).mockResolvedValue({
      displayName: "Alex",
      market: "GB",
      createdAt: "2026-11-01T00:00:00.000Z",
    });

    expect(await (await GET()).json()).toEqual({ signedIn: true, name: "Alex", initial: "A" });
    expect(getProfile).toHaveBeenCalledWith("user-1");
  });

  it("falls back to the sign-in name when the profile cannot be read", async () => {
    vi.mocked(getSession).mockResolvedValue({
      userId: "user-1",
      email: "sam@example.com",
      emailConfirmed: true,
      name: "Sam Taylor",
    });
    vi.mocked(getProfile).mockRejectedValue(new Error("down"));

    expect(await (await GET()).json()).toEqual({ signedIn: true, name: "Sam Taylor", initial: "S" });
  });

  it("does not read a profile for a signed-out visitor", async () => {
    vi.mocked(getSession).mockResolvedValue(null);

    await GET();

    expect(getProfile).not.toHaveBeenCalled();
  });

  it("tells an administrator, and nobody else, that they are one", async () => {
    const owner = { userId: "owner-1", email: "owner@example.com", emailConfirmed: true, name: "Olga" };
    vi.mocked(getSession).mockResolvedValue(owner);
    vi.mocked(isAdmin).mockReturnValue(true);

    expect(await (await GET()).json()).toEqual({ signedIn: true, name: "Olga", initial: "O", admin: true });
    expect(isAdmin).toHaveBeenCalledWith(owner);

    vi.mocked(isAdmin).mockReturnValue(false);
    const body = await (await GET()).text();
    expect(body).not.toMatch(/admin/i);
  });
});
