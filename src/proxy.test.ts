// @vitest-environment node
import { createServerClient } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readAuthEnv } from "@/auth/env";
import { config, proxy } from "./proxy";

vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));
vi.mock("@/auth/env", () => ({ readAuthEnv: vi.fn() }));

const env = { url: "https://abcdefgh.supabase.co", anonKey: "anon", serviceRoleKey: "service", adminEmails: [] };
const SESSION = "sb-abcdefgh-auth-token";

type CookieMethods = {
  getAll: () => { name: string; value: string }[];
  setAll: (
    cookies: { name: string; value: string; options: Record<string, unknown> }[],
    headers: Record<string, string>,
  ) => void;
};

function request(cookie?: string): NextRequest {
  return new NextRequest("https://roomlinq.com/en/account", {
    headers: cookie ? { cookie } : undefined,
  });
}

beforeEach(() => {
  vi.mocked(readAuthEnv).mockReset().mockReturnValue(env);
  vi.mocked(createServerClient).mockReset();
});

describe("proxy", () => {
  it("lets the request through untouched while sign-in is not configured", async () => {
    vi.mocked(readAuthEnv).mockReturnValue(null);

    const response = await proxy(request(`${SESSION}=old`));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("does not call the auth service for a visitor without a session cookie", async () => {
    const response = await proxy(request("theme=dark"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("refreshes the session with the anon key, never the service-role key", async () => {
    const getClaims = vi.fn(async () => ({ data: null, error: null }));
    vi.mocked(createServerClient).mockReturnValue({ auth: { getClaims } } as never);

    await proxy(request(`${SESSION}=old`));

    expect(createServerClient).toHaveBeenCalledTimes(1);
    const [url, key, options] = vi.mocked(createServerClient).mock.calls[0];
    expect(url).toBe(env.url);
    expect(key).toBe("anon");
    expect(options.cookieOptions).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect(getClaims).toHaveBeenCalledTimes(1);
  });

  it("writes a refreshed session to the page that renders next and to the browser, uncached", async () => {
    vi.mocked(createServerClient).mockImplementation(((_url: string, _key: string, options: { cookies: CookieMethods }) => ({
      auth: {
        getClaims: async () => {
          expect(options.cookies.getAll()).toContainEqual({ name: SESSION, value: "old" });
          options.cookies.setAll(
            [{ name: SESSION, value: "new", options: { httpOnly: true, sameSite: "lax", path: "/", secure: true } }],
            { "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0" },
          );
          return { data: null, error: null };
        },
      },
    })) as never);

    const response = await proxy(request(`${SESSION}=old`));

    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${SESSION}=new`);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=lax/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(response.headers.get("cache-control")).toContain("no-store");
    // The request that goes on to the page carries the new cookie.
    expect(response.headers.get("x-middleware-request-cookie")).toContain(`${SESSION}=new`);
  });

  it("lets the request through when the auth service cannot be reached", async () => {
    vi.mocked(createServerClient).mockReturnValue({
      auth: {
        getClaims: async () => {
          throw new Error("network");
        },
      },
    } as never);

    const response = await proxy(request(`${SESSION}=old`));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("runs on the bare address, the pages and routes that read a session, and not on the public pages", () => {
    expect(config.matcher).toEqual([
      "/",
      "/:locale/account/:path*",
      "/:locale/sign-in",
      "/:locale/sign-up",
      "/:locale/forgot-password",
      "/:locale/reset-password",
      "/:locale/tools/:path*",
      "/:locale/admin/:path*",
      "/api/:path*",
      "/auth/:path*",
      "/go/:path*",
    ]);
  });
});

describe("the bare address", () => {
  function root(acceptLanguage?: string, search = ""): NextRequest {
    return new NextRequest(`https://roomlinq.com/${search}`, {
      headers: acceptLanguage === undefined ? undefined : { "accept-language": acceptLanguage },
    });
  }

  it.each([
    ["de-DE", "/de"],
    ["de-AT,de;q=0.9,en;q=0.8", "/de"],
    ["en-GB", "/en"],
    ["en-US,en;q=0.9,de;q=0.5", "/en"],
    ["fr-FR", "/en"],
  ])("sends Accept-Language %j to %s", async (header, path) => {
    const response = await proxy(root(header));

    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe(path);
  });

  it("sends a browser that names no language to English", async () => {
    const response = await proxy(root());

    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/en");
  });

  it("keeps the query string", async () => {
    const response = await proxy(root("de", "?ref=letter"));

    expect(response.headers.get("location")).toBe("https://roomlinq.com/de?ref=letter");
  });

  it("sets no cookie, varies by language and is not kept by a shared cache", async () => {
    const response = await proxy(root("de", ""));

    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("vary")).toMatch(/Accept-Language/i);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(createServerClient).not.toHaveBeenCalled();
  });
});
