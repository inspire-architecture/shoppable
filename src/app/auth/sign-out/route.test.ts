// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAuthGateway } from "@/auth/server";
import { fakeGateway } from "@/auth/test-helpers";
import { GET, POST } from "./route";

vi.mock("@/auth/server", () => ({ getAuthGateway: vi.fn() }));

function post(init: { origin?: string | null; fetchSite?: string; body?: Record<string, string> } = {}): Request {
  const headers = new Headers({ "content-type": "application/x-www-form-urlencoded" });
  if (init.origin !== null) {
    headers.set("origin", init.origin ?? "https://roomlinq.com");
  }
  if (init.fetchSite) {
    headers.set("sec-fetch-site", init.fetchSite);
  }
  return new Request("https://roomlinq.com/auth/sign-out", {
    method: "POST",
    headers,
    body: new URLSearchParams(init.body ?? { locale: "en" }),
  });
}

beforeEach(() => {
  vi.mocked(getAuthGateway).mockReset();
});

describe("POST /auth/sign-out", () => {
  it("ends the session and goes to the sign-in page with a notice", async () => {
    const gateway = fakeGateway();
    vi.mocked(getAuthGateway).mockResolvedValue(gateway);

    const response = await POST(post());

    expect(gateway.signOut).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/en/sign-in?notice=signed-out");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("refuses a form sent from another site, without touching the session", async () => {
    const gateway = fakeGateway();
    vi.mocked(getAuthGateway).mockResolvedValue(gateway);

    for (const request of [
      post({ origin: "https://evil.example" }),
      post({ origin: "null" }),
      post({ origin: null }),
      post({ origin: null, fetchSite: "cross-site" }),
    ]) {
      const response = await POST(request);
      expect(response.status).toBe(403);
    }
    expect(gateway.signOut).not.toHaveBeenCalled();
  });

  it("accepts a request without an Origin header when the browser says it is same-origin", async () => {
    const gateway = fakeGateway();
    vi.mocked(getAuthGateway).mockResolvedValue(gateway);

    const response = await POST(post({ origin: null, fetchSite: "same-origin" }));

    expect(response.status).toBe(303);
    expect(gateway.signOut).toHaveBeenCalledTimes(1);
  });

  it("falls back to the default locale for a locale it does not know", async () => {
    vi.mocked(getAuthGateway).mockResolvedValue(fakeGateway());

    const response = await POST(post({ body: { locale: "//evil.example" } }));

    expect(response.headers.get("location")).toBe("/en/sign-in?notice=signed-out");
  });

  it("still redirects while sign-in is not configured or the auth service fails", async () => {
    vi.mocked(getAuthGateway).mockResolvedValue(null);
    expect((await POST(post())).status).toBe(303);

    vi.mocked(getAuthGateway).mockResolvedValue(
      fakeGateway({
        signOut: async () => {
          throw new Error("network");
        },
      }),
    );
    expect((await POST(post())).status).toBe(303);
  });
});

describe("GET /auth/sign-out", () => {
  it("does not sign anyone out: a link or an image on another site could request it", async () => {
    const gateway = fakeGateway();
    vi.mocked(getAuthGateway).mockResolvedValue(gateway);

    const response = await GET();

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
    expect(gateway.signOut).not.toHaveBeenCalled();
  });
});
