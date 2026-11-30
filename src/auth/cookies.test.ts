import { describe, expect, it } from "vitest";
import { authCookieOptions, hasAuthCookie, returnCookieOptions } from "./cookies";

describe("authCookieOptions", () => {
  it("keeps the session out of reach of scripts and of cross-site requests", () => {
    expect(authCookieOptions("https://roomlinq.com")).toEqual({
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: true,
    });
  });

  it("drops Secure only for a site served over plain http, which is a local one", () => {
    expect(authCookieOptions("http://localhost:3000").secure).toBe(false);
    expect(authCookieOptions("http://localhost:3000").httpOnly).toBe(true);
  });
});

describe("returnCookieOptions", () => {
  it("is short-lived, httpOnly and only sent to the auth routes", () => {
    expect(returnCookieOptions("https://roomlinq.com")).toEqual({
      path: "/auth",
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      maxAge: 600,
    });
  });
});

describe("hasAuthCookie", () => {
  it("recognises a session cookie, whole or in chunks", () => {
    expect(hasAuthCookie([{ name: "sb-abcdefgh-auth-token" }])).toBe(true);
    expect(hasAuthCookie([{ name: "theme" }, { name: "sb-abcdefgh-auth-token.0" }])).toBe(true);
  });

  it("ignores every other cookie", () => {
    expect(hasAuthCookie([])).toBe(false);
    expect(hasAuthCookie([{ name: "sb-abcdefgh-auth-token-code-verifier" }, { name: "rl-return-to" }])).toBe(false);
  });
});
