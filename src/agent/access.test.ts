// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSession, type Session } from "@/auth/session";
import { checkAccess } from "./access";

vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));

const SAM: Session = { userId: "user-sam", email: "sam@example.com", emailConfirmed: true, name: "Sam" };

function request(headers: Record<string, string> = { origin: "http://localhost" }): Request {
  return new Request("http://localhost/api/agent/wall-texture", { method: "POST", headers });
}

beforeEach(() => {
  vi.mocked(getSession).mockReset().mockResolvedValue(SAM);
});

describe("checkAccess", () => {
  it("passes a signed-in user whose email is confirmed, and returns the session", async () => {
    expect(await checkAccess(request())).toEqual({ session: SAM });
  });

  it("answers 401 as JSON for a visitor who is not signed in", async () => {
    vi.mocked(getSession).mockResolvedValue(null);

    const result = await checkAccess(request());

    expect("denied" in result && result.denied.status).toBe(401);
    const denied = "denied" in result ? result.denied : null;
    expect(denied?.headers.get("content-type")).toContain("application/json");
    expect(denied?.headers.get("cache-control")).toBe("no-store");
    expect(await denied?.json()).toEqual({ error: expect.any(String), reason: "signed-out" });
  });

  it("answers 401 for a user whose email address is not confirmed yet", async () => {
    vi.mocked(getSession).mockResolvedValue({ ...SAM, emailConfirmed: false });

    const result = await checkAccess(request());

    const denied = "denied" in result ? result.denied : null;
    expect(denied?.status).toBe(401);
    expect(await denied?.json()).toEqual({ error: expect.stringMatching(/confirm/i), reason: "unconfirmed" });
  });

  it("does not put the user's address or id into a refusal", async () => {
    vi.mocked(getSession).mockResolvedValue({ ...SAM, emailConfirmed: false });

    const result = await checkAccess(request());
    const body = "denied" in result ? await result.denied.text() : "";

    expect(body).not.toContain(SAM.email);
    expect(body).not.toContain(SAM.userId);
  });

  it("refuses a request another site sent, before the session is even read", async () => {
    const sent: Record<string, string>[] = [
      { origin: "https://evil.example" },
      {},
      { "sec-fetch-site": "cross-site" },
    ];
    for (const headers of sent) {
      const result = await checkAccess(request(headers));
      expect("denied" in result && result.denied.status, JSON.stringify(headers)).toBe(403);
    }
    expect(getSession).not.toHaveBeenCalled();
  });

  it("takes the browser's word that a request without Origin is same-origin", async () => {
    expect(await checkAccess(request({ "sec-fetch-site": "same-origin" }))).toEqual({ session: SAM });
  });

  it("no longer knows any access code: a header with one opens nothing", async () => {
    vi.stubEnv("TOOLS_ACCESS_CODE", "let-me-in-please");
    vi.mocked(getSession).mockResolvedValue(null);

    const result = await checkAccess(request({ origin: "http://localhost", "x-access-code": "let-me-in-please" }));

    expect("denied" in result && result.denied.status).toBe(401);
    vi.unstubAllEnvs();
  });
});
