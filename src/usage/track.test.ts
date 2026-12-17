// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  clientIp,
  countryOf,
  dailySalt,
  isBot,
  isUntrackedPath,
  referrerHost,
  trackedPath,
  visitorHash,
} from "./track";

const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SAFARI_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const FIREFOX = "Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0";

describe("isBot", () => {
  it("lets ordinary browsers through", () => {
    for (const agent of [CHROME, SAFARI_IOS, FIREFOX]) {
      expect(isBot(agent), agent).toBe(false);
    }
  });

  it("recognises robots, link previews and scripts, and a missing user agent", () => {
    for (const agent of [
      null,
      undefined,
      "",
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      "facebookexternalhit/1.1",
      "Slackbot-LinkExpanding 1.0",
      "curl/8.5.0",
      "python-requests/2.32",
      "Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/131.0.0.0",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)",
      "AhrefsBot/7.0",
      "node",
      "x".repeat(700),
    ]) {
      expect(isBot(agent), String(agent)).toBe(true);
    }
  });
});

describe("trackedPath", () => {
  it("keeps the path and drops the query string and the fragment", () => {
    expect(trackedPath("/en/explore")).toBe("/en/explore");
    expect(trackedPath("/en/sign-in?returnTo=%2Fen%2Faccount")).toBe("/en/sign-in");
    expect(trackedPath("/en#questions")).toBe("/en");
    expect(trackedPath("/en/tools/")).toBe("/en/tools");
    expect(trackedPath("/")).toBe("/");
  });

  it("replaces an id in the path, so no row points at one person's design", () => {
    expect(trackedPath("/en/account/designs/00000000-0000-4000-8000-000000000001")).toBe(
      "/en/account/designs/:id",
    );
  });

  it("does not count the admin panel, API routes, auth routes or outbound links", () => {
    for (const path of [
      "/admin",
      "/en/admin",
      "/en/admin/traffic",
      "/de/admin/users",
      "/api/track",
      "/api/agent/status",
      "/auth/callback",
      "/go/abc",
      "/EN/ADMIN",
    ]) {
      expect(isUntrackedPath(path), path).toBe(true);
      expect(trackedPath(path), path).toBeNull();
    }
    expect(isUntrackedPath("/en/administration")).toBe(false);
    expect(isUntrackedPath("/en/explore/api-design")).toBe(false);
  });

  it("refuses what is not a plain path", () => {
    for (const raw of [null, 42, "", "en/explore", "https://evil.example/", "//evil.example", "/en/<script>", "/" + "x".repeat(600)]) {
      expect(trackedPath(raw), String(raw)).toBeNull();
    }
  });
});

describe("referrerHost", () => {
  const own = ["roomlinq.com", "localhost:3000"];

  it("keeps the host only", () => {
    expect(referrerHost("https://www.news.example/story/123?utm=x#top", own)).toBe("news.example");
    expect(referrerHost("https://Search.Example/?q=secret+words", own)).toBe("search.example");
  });

  it("is null for this site itself, for no referrer and for what is not a web address", () => {
    expect(referrerHost("https://roomlinq.com/en/explore", own)).toBeNull();
    expect(referrerHost("https://www.roomlinq.com/en", own)).toBeNull();
    expect(referrerHost("http://localhost:3000/en", own)).toBeNull();
    for (const raw of ["", null, undefined, "android-app://com.example", "not a url", 7]) {
      expect(referrerHost(raw, own), String(raw)).toBeNull();
    }
  });
});

describe("countryOf", () => {
  it("takes a two-letter code and nothing else", () => {
    expect(countryOf("GB")).toBe("GB");
    expect(countryOf(" de ")).toBe("DE");
    for (const raw of [null, undefined, "", "GBR", "1", "XX", "United Kingdom"]) {
      expect(countryOf(raw), String(raw)).toBeNull();
    }
  });
});

describe("visitorHash", () => {
  const base = { ip: "203.0.113.7", userAgent: CHROME, day: "2026-11-30", secret: "a-long-server-secret" };

  it("is the same for the same visitor on the same day", () => {
    expect(visitorHash(base)).toBe(visitorHash({ ...base }));
    expect(visitorHash(base)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("rotates daily: the same visitor has another hash the next day", () => {
    expect(visitorHash({ ...base, day: "2026-12-01" })).not.toBe(visitorHash(base));
    expect(dailySalt("s", "2026-11-30")).not.toBe(dailySalt("s", "2026-12-01"));
  });

  it("differs by address, by browser and by secret", () => {
    expect(visitorHash({ ...base, ip: "203.0.113.8" })).not.toBe(visitorHash(base));
    expect(visitorHash({ ...base, userAgent: FIREFOX })).not.toBe(visitorHash(base));
    expect(visitorHash({ ...base, secret: "another-secret" })).not.toBe(visitorHash(base));
  });

  it("never contains the address", () => {
    expect(visitorHash(base)).not.toContain("203.0.113.7");
  });

  it("is null without a secret or without an address: an unsalted hash could be guessed back", () => {
    expect(visitorHash({ ...base, secret: null })).toBeNull();
    expect(visitorHash({ ...base, secret: "" })).toBeNull();
    expect(visitorHash({ ...base, ip: null })).toBeNull();
  });
});

describe("clientIp", () => {
  it("takes the first address the proxy reports", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-real-ip": "203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers())).toBeNull();
  });
});
