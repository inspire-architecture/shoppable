// @vitest-environment node
import { timingSafeEqual } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { checkAccess } from "./access";

vi.mock("node:crypto", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:crypto")>();
  return { ...actual, timingSafeEqual: vi.fn(actual.timingSafeEqual) };
});

const CODE = "correct-horse-battery";

function request(code?: string): Request {
  return new Request("http://localhost/api/agent/wall-texture", {
    method: "POST",
    headers: code === undefined ? {} : { "x-access-code": code },
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.mocked(timingSafeEqual).mockClear();
});

describe("checkAccess", () => {
  // Review Focus 5
  it("returns 401 when the x-access-code header is missing", async () => {
    vi.stubEnv("TOOLS_ACCESS_CODE", CODE);
    const denied = checkAccess(request());
    expect(denied?.status).toBe(401);
    expect(await denied?.json()).toEqual({ error: expect.any(String) });
  });

  it("returns 401 for a wrong code", () => {
    vi.stubEnv("TOOLS_ACCESS_CODE", CODE);
    for (const wrong of ["", "nope", `${CODE} x`, CODE.toUpperCase(), `${CODE}x`, CODE.slice(0, -1)]) {
      expect(checkAccess(request(wrong))?.status, JSON.stringify(wrong)).toBe(401);
    }
  });

  it("passes the right code", () => {
    vi.stubEnv("TOOLS_ACCESS_CODE", CODE);
    expect(checkAccess(request(CODE))).toBeNull();
  });

  it("lets nobody in while no access code is configured", () => {
    for (const configured of [undefined, "", "   "]) {
      vi.stubEnv("TOOLS_ACCESS_CODE", configured);
      expect(checkAccess(request())?.status).toBe(401);
      expect(checkAccess(request(""))?.status).toBe(401);
      expect(checkAccess(request("undefined"))?.status).toBe(401);
    }
  });

  it("does not say whether the code was missing, wrong or not configured", async () => {
    vi.stubEnv("TOOLS_ACCESS_CODE", CODE);
    const missing = await checkAccess(request())?.json();
    const wrong = await checkAccess(request("nope"))?.json();
    vi.stubEnv("TOOLS_ACCESS_CODE", "");
    const unconfigured = await checkAccess(request(CODE))?.json();
    expect(wrong).toEqual(missing);
    expect(unconfigured).toEqual(missing);
    expect(JSON.stringify(missing)).not.toContain(CODE);
  });

  it("compares in constant time: equal-length digests, whatever the length of the code given", () => {
    vi.stubEnv("TOOLS_ACCESS_CODE", CODE);
    checkAccess(request("x"));
    checkAccess(request("x".repeat(500)));
    checkAccess(request(CODE));

    const calls = vi.mocked(timingSafeEqual).mock.calls;
    expect(calls).toHaveLength(3);
    for (const [given, expected] of calls) {
      expect(given.byteLength).toBe(expected.byteLength);
      expect(given.byteLength).toBe(32);
    }
  });
});
