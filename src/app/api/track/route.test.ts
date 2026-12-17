// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { getUsageSource } from "@/usage/current-source";
import { emptyUsageMemory, memoryUsageSource, type UsageMemory } from "@/usage/memory-source";
import { POST } from "./route";

vi.mock("@/usage/current-source", () => ({ getUsageSource: vi.fn() }));

const BROWSER =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IP = "203.0.113.77";

function track(
  body: unknown,
  headers: Record<string, string | null> = {},
): Request {
  const all: Record<string, string | null> = {
    origin: "http://localhost",
    "content-type": "application/json",
    "user-agent": BROWSER,
    "x-forwarded-for": `${IP}, 10.1.2.3`,
    "x-vercel-ip-country": "GB",
    ...headers,
  };
  const sent = new Headers();
  for (const [name, value] of Object.entries(all)) {
    if (value !== null) {
      sent.set(name, value);
    }
  }
  return new Request("http://localhost/api/track", {
    method: "POST",
    headers: sent,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

let state: UsageMemory;
let logged: MockInstance<typeof console.error>;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-11-30T23:30:00.000Z"), toFake: ["Date"] });
  vi.stubEnv("VISITOR_SALT_SECRET", "a-long-server-secret");
  state = emptyUsageMemory();
  vi.mocked(getUsageSource).mockReset().mockResolvedValue(memoryUsageSource(state));
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  logged.mockRestore();
});

describe("POST /api/track", () => {
  it("stores one row for a page view: path, referrer host, country, day and a hash", async () => {
    const response = await POST(track({ path: "/en/explore?x=1", referrer: "https://www.news.example/story?id=5" }));

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(state.pageViews).toEqual([
      {
        path: "/en/explore",
        referrerHost: "news.example",
        country: "GB",
        visitorHash: expect.stringMatching(/^[0-9a-f]{64}$/),
        day: "2026-11-30",
        createdAt: "2026-11-30T23:30:00.000Z",
      },
    ]);
  });

  it("never stores the IP address, in any field", async () => {
    await POST(track({ path: "/en", referrer: "" }));

    const stored = JSON.stringify(state.pageViews);
    expect(stored).not.toContain(IP);
    expect(stored).not.toContain("203.0");
    expect(stored).not.toContain("10.1.2.3");
    expect(Object.keys(state.pageViews[0]).sort()).toEqual(
      ["country", "createdAt", "day", "path", "referrerHost", "visitorHash"].sort(),
    );
  });

  it("gives the same visitor the same hash within a day and another one the next day", async () => {
    await POST(track({ path: "/en" }));
    await POST(track({ path: "/en/tools" }));
    vi.setSystemTime(new Date("2026-12-01T00:00:01.000Z"));
    await POST(track({ path: "/en" }));

    const [first, second, nextDay] = state.pageViews;
    expect(second.visitorHash).toBe(first.visitorHash);
    expect(nextDay.visitorHash).not.toBe(first.visitorHash);
    expect(nextDay.day).toBe("2026-12-01");
  });

  it("tells visitors apart by address and by browser", async () => {
    await POST(track({ path: "/en" }));
    await POST(track({ path: "/en" }, { "x-forwarded-for": "203.0.113.78" }));
    await POST(track({ path: "/en" }, { "user-agent": `${BROWSER} Edg/131.0` }));

    expect(new Set(state.pageViews.map((view) => view.visitorHash)).size).toBe(3);
  });

  it("counts the view without a visitor hash while VISITOR_SALT_SECRET is not set", async () => {
    vi.stubEnv("VISITOR_SALT_SECRET", "");

    await POST(track({ path: "/en" }));

    expect(state.pageViews).toEqual([expect.objectContaining({ path: "/en", visitorHash: null })]);
  });

  it("ignores robots and scripts by their user agent", async () => {
    for (const agent of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "facebookexternalhit/1.1",
      "curl/8.5.0",
      null,
    ]) {
      const response = await POST(track({ path: "/en" }, { "user-agent": agent }));
      expect(response.status).toBe(204);
    }
    expect(state.pageViews).toHaveLength(0);
    expect(getUsageSource).not.toHaveBeenCalled();
  });

  it("accepts requests of this site only", async () => {
    const sent: Record<string, string | null>[] = [
      { origin: "https://evil.example" },
      { origin: null },
      { origin: null, "sec-fetch-site": "cross-site" },
      { origin: "null" },
    ];
    for (const headers of sent) {
      const response = await POST(track({ path: "/en" }, headers));
      expect(response.status, JSON.stringify(headers)).toBe(403);
    }
    expect(state.pageViews).toHaveLength(0);

    expect((await POST(track({ path: "/en" }, { origin: null, "sec-fetch-site": "same-origin" }))).status).toBe(204);
    expect(state.pageViews).toHaveLength(1);
  });

  it("does not count the admin panel or API paths", async () => {
    for (const path of ["/en/admin", "/en/admin/usage", "/admin", "/api/agent/status", "/api/track"]) {
      expect((await POST(track({ path }))).status, path).toBe(204);
    }
    expect(state.pageViews).toHaveLength(0);
  });

  it("drops the referrer when it is this site, and keeps nothing but the host otherwise", async () => {
    await POST(track({ path: "/en/tools", referrer: "http://localhost/en?token=abc" }));
    await POST(track({ path: "/en/tools", referrer: "https://search.example/?q=my+private+search" }));

    expect(state.pageViews.map((view) => view.referrerHost)).toEqual([null, "search.example"]);
    expect(JSON.stringify(state.pageViews)).not.toContain("private");
  });

  it("stores no country it cannot trust", async () => {
    await POST(track({ path: "/en" }, { "x-vercel-ip-country": null }));
    await POST(track({ path: "/en" }, { "x-vercel-ip-country": "<script>" }));

    expect(state.pageViews.map((view) => view.country)).toEqual([null, null]);
  });

  it("does nothing while sign-in is not configured", async () => {
    vi.mocked(getUsageSource).mockResolvedValue(null);

    const response = await POST(track({ path: "/en" }));

    expect(response.status).toBe(204);
    expect(state.pageViews).toHaveLength(0);
  });

  it("answers quietly when the row cannot be written, and logs nothing about the visitor", async () => {
    state.down = true;

    const response = await POST(track({ path: "/en" }));

    expect(response.status).toBe(204);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(IP);
  });

  it("refuses a body that is not JSON or is too large, and ignores a path that is not one", async () => {
    expect((await POST(track("{not json"))).status).toBe(400);
    expect((await POST(track({ path: "/en", referrer: "x".repeat(5000) }))).status).toBe(400);
    expect((await POST(track({ path: "https://evil.example/" }))).status).toBe(204);
    expect((await POST(track({}))).status).toBe(204);
    expect((await POST(track("[]"))).status).toBe(204);
    expect(state.pageViews).toHaveLength(0);
  });
});
