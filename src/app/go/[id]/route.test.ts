// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { getSession } from "@/auth/session";
import { getDesign } from "@/content/designs";
import { getUsageSource } from "@/usage/current-source";
import { emptyUsageMemory, memoryUsageSource, type UsageMemory } from "@/usage/memory-source";
import { GET } from "./route";

vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/usage/current-source", () => ({ getUsageSource: vi.fn() }));
vi.mock("@/content/designs", () => ({ getDesign: vi.fn() }));

const ITEM = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const DESIGN = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SHOP = "https://shop.example/oak-table?ref=roomlinq";
const BROWSER =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";

function go(id: string, init: { query?: string; userAgent?: string | null } = {}) {
  const headers = new Headers();
  if (init.userAgent !== null) {
    headers.set("user-agent", init.userAgent ?? BROWSER);
  }
  const request = new Request(`http://localhost/go/${encodeURIComponent(id)}${init.query ?? ""}`, { headers });
  return GET(request, { params: Promise.resolve({ id }) });
}

let state: UsageMemory;
let logged: MockInstance<typeof console.error>;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-11-30T15:00:00.000Z"), toFake: ["Date"] });
  state = emptyUsageMemory();
  state.itemLinks.set(ITEM, { url: SHOP, designId: DESIGN, productId: "oak-table", retailer: "Example Home" });
  vi.mocked(getUsageSource).mockReset().mockResolvedValue(memoryUsageSource(state));
  vi.mocked(getSession).mockReset().mockResolvedValue(null);
  vi.mocked(getDesign).mockReset().mockReturnValue(undefined);
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  logged.mockRestore();
});

describe("GET /go/[id]", () => {
  it("records the click and redirects to the stored https URL of that id", async () => {
    vi.mocked(getSession).mockResolvedValue({ userId: USER, email: "a@example.com", emailConfirmed: true, name: null });

    const response = await go(ITEM);

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(SHOP);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(state.clicks).toEqual([
      {
        url: SHOP,
        designId: DESIGN,
        productId: "oak-table",
        retailer: "Example Home",
        userId: USER,
        createdAt: "2026-11-30T15:00:00.000Z",
      },
    ]);
  });

  it("records a click of a visitor who is not signed in without a user", async () => {
    await go(ITEM);
    expect(state.clicks).toEqual([expect.objectContaining({ url: SHOP, userId: null })]);
  });

  it("sends the visitor only where the id is stored to lead, whatever the request says", async () => {
    const response = await go(ITEM, { query: "?url=https://evil.example&to=https://evil.example&next=//evil.example" });

    expect(response.headers.get("location")).toBe(SHOP);
    expect(state.clicks[0].url).toBe(SHOP);
  });

  it("answers 404 for an id that is not stored, and records nothing", async () => {
    const response = await go("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee");

    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
    expect(state.clicks).toHaveLength(0);
  });

  it("answers 404 for anything that is not an id, without looking it up", async () => {
    const source = memoryUsageSource(state);
    const findItemLink = vi.spyOn(source, "findItemLink");
    vi.mocked(getUsageSource).mockResolvedValue(source);

    for (const id of ["https://evil.example", "//evil.example", "1", "../admin", "", "example.x", `${ITEM}/x`]) {
      const response = await go(id);
      expect(response.status, id).toBe(404);
      expect(response.headers.get("location"), id).toBeNull();
    }
    expect(findItemLink).not.toHaveBeenCalled();
    expect(state.clicks).toHaveLength(0);
  });

  it("answers 404 when the stored address is not https, and records nothing", async () => {
    for (const url of [
      "http://shop.example/oak-table",
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "//shop.example/x",
      "/en/account",
      "",
    ]) {
      state.itemLinks.set(ITEM, { url, designId: DESIGN, productId: null, retailer: null });
      const response = await go(ITEM);
      expect(response.status, url).toBe(404);
      expect(response.headers.get("location"), url).toBeNull();
    }
    expect(state.clicks).toHaveLength(0);
  });

  it("still sends the visitor to the retailer when the click cannot be recorded", async () => {
    const source = memoryUsageSource(state);
    vi.spyOn(source, "insertClick").mockRejectedValue(new Error(`insert failed for ${SHOP}`));
    vi.mocked(getUsageSource).mockResolvedValue(source);

    const response = await go(ITEM);

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(SHOP);
    expect(JSON.stringify(logged.mock.calls)).not.toContain("shop.example");
  });

  it("answers 404 when the link cannot be looked up", async () => {
    state.down = true;
    expect((await go(ITEM)).status).toBe(404);

    vi.mocked(getUsageSource).mockResolvedValue(null);
    expect((await go(ITEM)).status).toBe(404);
  });

  it("sends a robot on without counting it", async () => {
    for (const userAgent of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", null]) {
      const response = await go(ITEM, { userAgent });
      expect(response.status).toBe(302);
    }
    expect(state.clicks).toHaveLength(0);
    expect(getSession).not.toHaveBeenCalled();
  });

  describe("links of example designs", () => {
    const example = {
      items: [
        { name: "Lamp", url: null, retailer: null },
        { name: "Oak table", url: "https://shop.example/oak", retailer: "Example Home" },
        { name: "Old link", url: "http://shop.example/old", retailer: "Example Home" },
      ],
    } as unknown as ReturnType<typeof getDesign>;

    beforeEach(() => {
      vi.mocked(getDesign).mockImplementation((slug) => (slug === "compact-living-room" ? example : undefined));
    });

    it("redirects to the address in the site's own content and records the click", async () => {
      const response = await go("example.compact-living-room.1");

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("https://shop.example/oak");
      expect(state.clicks).toEqual([
        expect.objectContaining({
          url: "https://shop.example/oak",
          designId: null,
          productId: "example/compact-living-room/1",
          retailer: "Example Home",
        }),
      ]);
    });

    it("answers 404 for an item without a link, a link that is not https, and what does not exist", async () => {
      for (const id of [
        "example.compact-living-room.0",
        "example.compact-living-room.2",
        "example.compact-living-room.9",
        "example.no-such-design.1",
      ]) {
        expect((await go(id)).status, id).toBe(404);
      }
      expect(state.clicks).toHaveLength(0);
    });

    it("still works, unrecorded, while there is nowhere to record clicks", async () => {
      vi.mocked(getUsageSource).mockResolvedValue(null);

      const response = await go("example.compact-living-room.1");

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("https://shop.example/oak");
    });
  });
});
