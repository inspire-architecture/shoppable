// @vitest-environment node
import { notFound } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isAdmin } from "@/auth/admin";
import type { Session } from "@/auth/session";
import { getAdminSource } from "./current-source";
import {
  AdminUnavailable,
  getOrders,
  getOverview,
  getRevenue,
  getTraffic,
  getUsage,
  getUserDesigns,
  getUsers,
  parsePage,
  parseUserSort,
} from "./queries";
import { parseRange } from "./range";
import type { AdminSource, AdminUser } from "./source";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("@/auth/admin", () => ({ isAdmin: vi.fn() }));
vi.mock("./current-source", () => ({ getAdminSource: vi.fn() }));

const OWNER: Session = { userId: "owner", email: "owner@example.com", emailConfirmed: true, name: null };
const SAM: Session = { userId: "sam", email: "sam@example.com", emailConfirmed: true, name: null };
const ANNA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BEN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const DESIGN = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

const range = parseRange(
  { range: "custom", from: "2026-11-10", to: "2026-11-12" },
  new Date("2026-11-30T12:00:00.000Z"),
);

function user(userId: string, email: string): AdminUser {
  return {
    userId,
    email,
    joinedAt: "2026-10-01T09:00:00.000Z",
    displayName: null,
    market: "GB",
    designs: 2,
    costUsd: 0.4,
    plan: null,
    planStatus: null,
  };
}

/** A source with a little of everything, every method a spy. */
function fakeSource() {
  const source: AdminSource = {
    dailyTraffic: async () => [
      { day: "2026-11-08", views: 50, visitors: 20 },
      { day: "2026-11-10", views: 120, visitors: 60 },
      { day: "2026-11-12", views: 80, visitors: 45 },
    ],
    dailyPages: async () => [
      { day: "2026-11-10", path: "/en", views: 100 },
      { day: "2026-11-11", path: "/en/tools", views: 60 },
    ],
    dailyReferrers: async () => [{ day: "2026-11-10", referrerHost: "news.example", views: 9 }],
    dailyCountries: async () => [{ day: "2026-11-10", country: "GB", views: 70 }],
    dailyUsage: async () => [
      { day: "2026-11-10", toolSlug: "interior-design", kind: "model", model: "model-a", events: 10, inputTokens: 100_000, outputTokens: 8000, costUsd: 0.28, unpriced: 0 },
      { day: "2026-11-10", toolSlug: "interior-design", kind: "render", model: null, events: 4, inputTokens: 0, outputTokens: 0, costUsd: 0.12, unpriced: 0 },
      { day: "2026-11-11", toolSlug: "wall-texture", kind: "model", model: "model-b", events: 2, inputTokens: 9000, outputTokens: 300, costUsd: 0, unpriced: 2 },
      { day: "2026-11-08", toolSlug: "interior-design", kind: "model", model: "model-a", events: 2, inputTokens: 5000, outputTokens: 100, costUsd: 0.011, unpriced: 0 },
    ],
    dailyUserUsage: async () => [
      { day: "2026-11-10", userId: ANNA, events: 14, renders: 4, costUsd: 0.4 },
      { day: "2026-11-11", userId: null, events: 2, renders: 0, costUsd: 0 },
    ],
    dailySignups: async () => [
      { day: "2026-11-08", signups: 4 },
      { day: "2026-11-11", signups: 3 },
    ],
    dailyDesigns: async () => [{ day: "2026-11-10", toolSlug: "interior-design", designs: 4 }],
    dailyClicks: async () => [
      { day: "2026-11-10", retailer: "Example Home", designId: DESIGN, productId: "oak", clicks: 3 },
      { day: "2026-11-12", retailer: "Sample Living", designId: null, productId: "example/compact-living-room/1", clicks: 2 },
      { day: "2026-11-08", retailer: "Example Home", designId: DESIGN, productId: "oak", clicks: 6 },
    ],
    payments: async () => [
      { id: "2", userId: BEN, providerRef: "pay_2", amount: 10, currency: "EUR", paidAt: "2026-11-11T09:00:00.000Z" },
      { id: "1", userId: ANNA, providerRef: "pay_1", amount: 9, currency: "GBP", paidAt: "2026-11-10T09:00:00.000Z" },
      { id: "0", userId: ANNA, providerRef: "pay_0", amount: 9, currency: "GBP", paidAt: "2026-11-08T09:00:00.000Z" },
    ],
    subscriptions: async () => [
      { userId: ANNA, plan: "Plus", status: "active", amount: 9, currency: "GBP", currentPeriodEnd: null },
      { userId: BEN, plan: "Plus", status: "active", amount: 10, currency: "EUR", currentPeriodEnd: null },
    ],
    affiliateOrders: async () => [
      { id: "1", network: "net", orderRef: "A1", amount: 400, commission: 20, currency: "GBP", status: "confirmed", orderedAt: "2026-11-11T10:00:00.000Z" },
      { id: "0", network: "net", orderRef: "A0", amount: 100, commission: 5, currency: "GBP", status: "confirmed", orderedAt: "2026-11-08T10:00:00.000Z" },
    ],
    users: async () => ({ rows: [user(ANNA, "anna@example.com")], total: 57 }),
    usersByIds: async (ids) =>
      [user(ANNA, "anna@example.com"), user(BEN, "ben@example.com")].filter((row) => ids.includes(row.userId)),
    designsByIds: async () => [
      { id: DESIGN, userId: ANNA, toolSlug: "interior-design", title: "Living room, Japandi", total: 800, currency: "GBP", stored: true, createdAt: "2026-11-09T10:00:00.000Z" },
    ],
    designsOfUser: async () => [
      { id: DESIGN, userId: ANNA, toolSlug: "interior-design", title: "Living room, Japandi", total: 800, currency: "GBP", stored: true, createdAt: "2026-11-09T10:00:00.000Z" },
    ],
  };
  for (const name of Object.keys(source) as (keyof AdminSource)[]) {
    vi.spyOn(source, name);
  }
  return source;
}

let source: AdminSource;

beforeEach(() => {
  source = fakeSource();
  vi.mocked(notFound).mockClear();
  vi.mocked(isAdmin).mockReset().mockImplementation((session) => session?.userId === "owner");
  vi.mocked(getAdminSource).mockReset().mockReturnValue(source);
});

const queries: [string, (session: Session | null) => Promise<unknown>][] = [
  ["getOverview", (session) => getOverview(session, range, { source })],
  ["getTraffic", (session) => getTraffic(session, range, { source })],
  ["getUsage", (session) => getUsage(session, range, { source })],
  ["getRevenue", (session) => getRevenue(session, range, { source })],
  ["getOrders", (session) => getOrders(session, range, { source })],
  ["getUsers", (session) => getUsers(session, { page: 1, sort: { key: "joined", dir: "desc" } }, { source })],
  ["getUserDesigns", (session) => getUserDesigns(session, ANNA, { source })],
];

// Review Focus 3
describe("every admin query checks for itself that the session is an administrator's", () => {
  for (const [name, run] of queries) {
    it(`${name}: a signed-in user who is not an admin gets the 404, and nothing is fetched`, async () => {
      await expect(run(SAM)).rejects.toThrow("NEXT_NOT_FOUND");

      expect(notFound).toHaveBeenCalledTimes(1);
      expect(isAdmin).toHaveBeenCalledWith(SAM);
      for (const method of Object.values(source)) {
        expect(method).not.toHaveBeenCalled();
      }
      expect(getAdminSource).not.toHaveBeenCalled();
    });

    it(`${name}: a visitor who is not signed in gets the 404, and nothing is fetched`, async () => {
      await expect(run(null)).rejects.toThrow("NEXT_NOT_FOUND");

      expect(notFound).toHaveBeenCalledTimes(1);
      for (const method of Object.values(source)) {
        expect(method).not.toHaveBeenCalled();
      }
    });

    it(`${name}: an admin gets the figures`, async () => {
      await expect(run(OWNER)).resolves.toBeDefined();
      expect(notFound).not.toHaveBeenCalled();
    });
  }

  it("does not reach for the data source at all before the check, even the default one", async () => {
    await expect(getOverview(SAM, range)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(getAdminSource).not.toHaveBeenCalled();
  });

  it("says that the figures cannot be read when nothing is configured, for an admin only", async () => {
    vi.mocked(getAdminSource).mockReturnValue(null);

    await expect(getOverview(OWNER, range)).rejects.toBeInstanceOf(AdminUnavailable);
    await expect(getOverview(SAM, range)).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("getOverview", () => {
  it("gives every figure for the range and for the equal period before it", async () => {
    const overview = await getOverview(OWNER, range, { source });

    expect(overview.visitors).toEqual({ current: 105, previous: 20 });
    expect(overview.views).toEqual({ current: 200, previous: 50 });
    expect(overview.signups).toEqual({ current: 3, previous: 4 });
    expect(overview.designs).toEqual({ current: 4, previous: 0 });
    expect(overview.tokens).toEqual({ current: 117_300, previous: 5100 });
    expect(overview.costUsd).toEqual({ current: 0.4, previous: 0.011 });
    expect(overview.clicks).toEqual({ current: 5, previous: 6 });
    expect(overview.unpricedTurns).toBe(2);
  });

  it("keeps revenue as one total per currency, in both periods, and never one sum", async () => {
    const { revenue } = await getOverview(OWNER, range, { source });

    expect(revenue.current).toEqual([
      { currency: "EUR", amount: 10 },
      { currency: "GBP", amount: 9 },
    ]);
    expect(revenue.previous).toEqual([{ currency: "GBP", amount: 9 }]);
  });

  it("reads the range and the period before it in one stretch", async () => {
    await getOverview(OWNER, range, { source });

    expect(source.dailyTraffic).toHaveBeenCalledWith({ from: "2026-11-07", to: "2026-11-12" });
    expect(source.dailyPages).toHaveBeenCalledWith(range);
  });
});

describe("the sections", () => {
  it("traffic: totals, a day-by-day series and the three rankings", async () => {
    const traffic = await getTraffic(OWNER, range, { source });

    expect(traffic.views).toEqual({ current: 200, previous: 50 });
    expect(traffic.series.map((day) => day.day)).toEqual(["2026-11-10", "2026-11-11", "2026-11-12"]);
    expect(traffic.pages[0]).toMatchObject({ name: "/en", views: 100 });
    expect(traffic.referrers).toEqual([{ name: "news.example", views: 9, share: 1 }]);
    expect(traffic.countries).toEqual([{ name: "GB", views: 70, share: 1 }]);
  });

  it("usage: cost by tool, by model and by user, with the user's address looked up", async () => {
    const usage = await getUsage(OWNER, range, { source });

    expect(usage.totals.current).toMatchObject({ costUsd: 0.4, modelTurns: 12, renders: 4, unpricedTurns: 2 });
    expect(usage.byTool.map((tool) => [tool.toolSlug, tool.costUsd])).toEqual([
      ["interior-design", 0.4],
      ["wall-texture", 0],
    ]);
    expect(usage.byModel.find((row) => row.model === "model-b")).toMatchObject({ costUsd: null, unpricedTurns: 2 });
    expect(usage.byUser).toEqual([
      { userId: ANNA, events: 14, renders: 4, costUsd: 0.4, email: "anna@example.com" },
      { userId: "", events: 2, renders: 0, costUsd: 0, email: null },
    ]);
    expect(source.usersByIds).toHaveBeenCalledWith([ANNA]);
  });

  it("revenue: MRR from active subscriptions, payments of the range, and cost beside them, not netted", async () => {
    const revenue = await getRevenue(OWNER, range, { source });

    expect(revenue.monthlyRecurring).toEqual([
      { currency: "EUR", amount: 10 },
      { currency: "GBP", amount: 9 },
    ]);
    expect(revenue.activeSubscriptions).toBe(2);
    expect(revenue.revenue.current).toEqual([
      { currency: "EUR", amount: 10 },
      { currency: "GBP", amount: 9 },
    ]);
    expect(revenue.costUsd).toEqual({ current: 0.4, previous: 0.011 });
    expect(revenue.payments.map((payment) => [payment.id, payment.email])).toEqual([
      ["2", "ben@example.com"],
      ["1", "anna@example.com"],
    ]);
    // No field anywhere holds revenue minus cost.
    expect(Object.keys(revenue)).not.toContain("profit");
  });

  it("orders: clicks by retailer and by design, with the design's title, and confirmed orders per currency", async () => {
    const orders = await getOrders(OWNER, range, { source });

    expect(orders.clicks).toEqual({ current: 5, previous: 6 });
    expect(orders.byRetailer).toEqual([
      { name: "Example Home", count: 3 },
      { name: "Sample Living", count: 2 },
    ]);
    expect(orders.byDesign).toEqual([
      { name: DESIGN, count: 3, title: "Living room, Japandi", userId: ANNA },
      { name: "example/compact-living-room", count: 2, title: null, userId: null },
    ]);
    expect(source.designsByIds).toHaveBeenCalledWith([DESIGN]);
    expect(orders.orders.current).toEqual({
      orders: 1,
      sales: [{ currency: "GBP", amount: 400 }],
      commission: [{ currency: "GBP", amount: 20 }],
    });
    expect(orders.confirmed.map((order) => order.orderRef)).toEqual(["A1"]);
  });

  it("users: a page of 25, with how many pages there are", async () => {
    const users = await getUsers(OWNER, { page: 3, sort: { key: "cost", dir: "desc" } }, { source });

    expect(users).toMatchObject({ total: 57, page: 3, pages: 3, perPage: 25 });
    expect(source.users).toHaveBeenCalledWith({ offset: 50, limit: 25, sort: { key: "cost", dir: "desc" } });
  });

  it("a user's designs: the user and their designs, or nothing for an id that is not one", async () => {
    const found = await getUserDesigns(OWNER, ANNA, { source });
    expect(found?.user.email).toBe("anna@example.com");
    expect(found?.designs).toHaveLength(1);

    expect(await getUserDesigns(OWNER, "'; drop table users;--", { source })).toBeNull();
    expect(await getUserDesigns(OWNER, "cccccccc-cccc-4ccc-8ccc-cccccccccccc", { source })).toBeNull();
  });
});

describe("reading the users page's query", () => {
  it("takes a known column and direction, and is newest first otherwise", () => {
    expect(parseUserSort({ sort: "cost", dir: "asc" })).toEqual({ key: "cost", dir: "asc" });
    expect(parseUserSort({ sort: "email" })).toEqual({ key: "email", dir: "desc" });
    expect(parseUserSort({})).toEqual({ key: "joined", dir: "desc" });
    expect(parseUserSort({ sort: "password", dir: "asc" })).toEqual({ key: "joined", dir: "desc" });
    expect(parseUserSort({ sort: ["designs", "email"], dir: "sideways" })).toEqual({ key: "designs", dir: "desc" });
  });

  it("takes a page number of 1 or more, and is 1 otherwise", () => {
    expect(parsePage("3")).toBe(3);
    for (const raw of [undefined, "", "0", "-2", "1.5", "abc", "9999999"]) {
      expect(parsePage(raw), String(raw)).toBe(1);
    }
    expect(parsePage(["2", "9"])).toBe(2);
  });
});
