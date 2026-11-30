// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSession } from "@/auth/session";
import { GET } from "./route";

vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));

beforeEach(() => {
  vi.mocked(getSession).mockReset();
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
});
