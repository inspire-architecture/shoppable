import { describe, expect, it } from "vitest";
import { localeOfPath, safeReturnPath, signInPath } from "./return-path";

describe("safeReturnPath", () => {
  it("defaults to the account page of the default locale", () => {
    expect(safeReturnPath(null)).toBe("/en/account");
    expect(safeReturnPath("")).toBe("/en/account");
    expect(safeReturnPath("   ")).toBe("/en/account");
  });

  it("defaults to the account page of the locale it is given", () => {
    expect(safeReturnPath(null, "de")).toBe("/de/account");
    expect(safeReturnPath("https://evil.example/de/account", "de")).toBe("/de/account");
    expect(safeReturnPath("/en/tools", "de")).toBe("/en/tools");
  });

  it("keeps a German path", () => {
    expect(safeReturnPath("/de/tools/wall-texture")).toBe("/de/tools/wall-texture");
    expect(localeOfPath("/de/account?x=1")).toBe("de");
  });

  it("keeps a path on this site under a known locale, with its query", () => {
    expect(safeReturnPath("/en")).toBe("/en");
    expect(safeReturnPath("/en/account/designs")).toBe("/en/account/designs");
    expect(safeReturnPath("/en/tools/ai-interior-design")).toBe("/en/tools/ai-interior-design");
    expect(safeReturnPath("/en/account/designs?before=2026-11-01")).toBe(
      "/en/account/designs?before=2026-11-01",
    );
  });

  it("rejects absolute URLs", () => {
    for (const raw of [
      "https://evil.example/en/account",
      "http://evil.example",
      "HTTPS://evil.example/en",
      "javascript:alert(1)",
      "data:text/html,hello",
      "mailto:someone@example.com",
    ]) {
      expect(safeReturnPath(raw), raw).toBe("/en/account");
    }
  });

  it("rejects protocol-relative addresses", () => {
    for (const raw of ["//evil.example", "//evil.example/en/account", "/en//evil.example", "///en"]) {
      expect(safeReturnPath(raw), raw).toBe("/en/account");
    }
  });

  it("rejects backslashes, which some browsers read as slashes", () => {
    for (const raw of ["/\\evil.example", "\\\\evil.example", "/en\\account", "/en/%5Cevil.example", "/en/%5cevil"]) {
      expect(safeReturnPath(raw), raw).toBe("/en/account");
    }
  });

  it("rejects paths outside a known locale", () => {
    for (const raw of ["/", "/account", "/fr/account", "/english", "/en-GB/account", "/api/agent/x", "/auth/sign-out", "en/account"]) {
      expect(safeReturnPath(raw), raw).toBe("/en/account");
    }
  });

  it("rejects control characters, encoded slashes, dot segments and anything with a user name", () => {
    for (const raw of [
      "/en/\naccount",
      "/en/\taccount",
      "/en/%0d%0aSet-Cookie:x",
      "/en/%2F%2Fevil.example",
      "/en/../api/agent",
      "/en/./account",
      "/en/%2e%2e/admin",
      "/en@evil.example",
      "/en/account#top",
    ]) {
      expect(safeReturnPath(raw), raw).toBe("/en/account");
    }
  });

  it("rejects a path that is too long to be one of ours", () => {
    expect(safeReturnPath(`/en/${"a".repeat(600)}`)).toBe("/en/account");
  });

  it("does not return to the sign-in pages themselves", () => {
    for (const raw of ["/en/sign-in", "/en/sign-up?returnTo=/en/sign-in", "/en/forgot-password", "/en/reset-password"]) {
      expect(safeReturnPath(raw), raw).toBe("/en/account");
    }
  });
});

describe("signInPath", () => {
  it("is the sign-in page of the locale of the path, carrying the path to return to", () => {
    expect(signInPath("/en/account/designs")).toBe("/en/sign-in?returnTo=%2Fen%2Faccount%2Fdesigns");
  });

  it("carries the default when the path is not one to return to", () => {
    expect(signInPath("https://evil.example")).toBe("/en/sign-in?returnTo=%2Fen%2Faccount");
  });
});

describe("localeOfPath", () => {
  it("is the locale a safe path starts with", () => {
    expect(localeOfPath("/en/account")).toBe("en");
    expect(localeOfPath("/en")).toBe("en");
  });

  it("is the default locale for anything else", () => {
    expect(localeOfPath("/fr/account")).toBe("en");
    expect(localeOfPath("nonsense")).toBe("en");
  });
});
