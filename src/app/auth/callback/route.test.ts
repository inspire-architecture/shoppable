// @vitest-environment node
import { cookies } from "next/headers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RETURN_COOKIE } from "@/auth/cookies";
import { getAuthGateway } from "@/auth/server";
import { fakeCookieStore, fakeGateway } from "@/auth/test-helpers";
import { GET } from "./route";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/auth/server", () => ({ getAuthGateway: vi.fn() }));

let store: ReturnType<typeof fakeCookieStore>;

function withStore(initial: Record<string, string> = {}) {
  store = fakeCookieStore(initial);
  vi.mocked(cookies).mockResolvedValue(store as never);
}

function withGateway(overrides: Parameters<typeof fakeGateway>[0] = {}) {
  const gateway = fakeGateway(overrides);
  vi.mocked(getAuthGateway).mockResolvedValue(gateway);
  return gateway;
}

function get(query: string): Request {
  return new Request(`https://roomlinq.com/auth/callback${query}`);
}

beforeEach(() => {
  vi.mocked(cookies).mockReset();
  vi.mocked(getAuthGateway).mockReset();
  withStore();
});

describe("GET /auth/callback", () => {
  it("exchanges the code, with its flow id, and goes to the account page by default", async () => {
    const gateway = withGateway();

    const response = await GET(get("?code=abc&sb_flow_id=flow-1"));

    expect(gateway.exchangeCode).toHaveBeenCalledWith("abc", "flow-1");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/en/account");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("returns to the page remembered when sign-in started, and forgets it", async () => {
    withStore({ [RETURN_COOKIE]: "/en/tools/ai-interior-design" });
    withGateway();

    const response = await GET(get("?code=abc"));

    expect(response.headers.get("location")).toBe("/en/tools/ai-interior-design");
    expect(store.jar.has(RETURN_COOKIE)).toBe(false);
  });

  it("honours only a same-site path, whatever the cookie or the query says", async () => {
    for (const remembered of ["https://evil.example/", "//evil.example", "/\\evil.example", "/fr/account", "/api/agent"]) {
      withStore({ [RETURN_COOKIE]: remembered });
      withGateway();

      const response = await GET(get("?code=abc&next=https://evil.example&returnTo=//evil.example"));

      expect(response.headers.get("location"), remembered).toBe("/en/account");
    }
  });

  it("goes to the new-password page after a password reset, not to the remembered page", async () => {
    withStore({ [RETURN_COOKIE]: "/en/tools" });
    withGateway({ exchangeCode: async () => ({ ok: true, recovery: true }) });

    const response = await GET(get("?code=abc"));

    expect(response.headers.get("location")).toBe("/en/reset-password");
  });

  it("verifies a token hash from an email link", async () => {
    const gateway = withGateway({ verifyEmailLink: async () => ({ ok: true, recovery: true }) });

    const response = await GET(get("?token_hash=hash-1&type=recovery"));

    expect(gateway.verifyEmailLink).toHaveBeenCalledWith("hash-1", "recovery");
    expect(gateway.exchangeCode).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe("/en/reset-password");
  });

  it("returns to sign-in with one neutral notice when the link cannot be used", async () => {
    const refusals = [
      ["?code=abc", { exchangeCode: async () => ({ ok: false }) as const }],
      ["?token_hash=hash&type=email", { verifyEmailLink: async () => ({ ok: false }) as const }],
      ["?token_hash=hash&type=sms", {}],
      ["?error=access_denied&error_description=<script>alert(1)</script>", {}],
      ["", {}],
    ] as const;

    for (const [query, overrides] of refusals) {
      withGateway(overrides);
      const response = await GET(get(query));

      expect(response.status, query).toBe(303);
      expect(response.headers.get("location"), query).toBe("/en/sign-in?notice=link");
    }
  });

  it("does not use a code when the service reports an error beside it", async () => {
    const gateway = withGateway();

    await GET(get("?error=server_error&code=abc"));

    expect(gateway.exchangeCode).not.toHaveBeenCalled();
  });

  it("returns to sign-in while sign-in is not configured", async () => {
    vi.mocked(getAuthGateway).mockResolvedValue(null);

    const response = await GET(get("?code=abc"));

    expect(response.headers.get("location")).toBe("/en/sign-in?notice=link");
  });
});
