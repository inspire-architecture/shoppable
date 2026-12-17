// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { costByUser, trafficTotals, usageTotals } from "./aggregate";
import { devAdminSource } from "./dev-source";
import { parseRange } from "./range";

const NOW = new Date("2026-11-30T12:00:00.000Z");
const range = parseRange({ range: "30" }, NOW);
const all = { from: range.previous.from, to: range.to };

afterEach(() => {
  delete (globalThis as { __devAdminData?: unknown }).__devAdminData;
});

describe("devAdminSource", () => {
  it("has figures for the range and for the period before it", async () => {
    const source = devAdminSource("admin", NOW);
    const traffic = await source.dailyTraffic(all);

    expect(trafficTotals(traffic, range).views).toBeGreaterThan(1000);
    expect(trafficTotals(traffic, range.previous).views).toBeGreaterThan(1000);
    expect(usageTotals(await source.dailyUsage(all), range).costUsd).toBeGreaterThan(0);
  });

  it("gives the same figures every time", async () => {
    const first = await devAdminSource("admin", NOW).dailyTraffic(range);
    delete (globalThis as { __devAdminData?: unknown }).__devAdminData;
    const second = await devAdminSource("admin", NOW).dailyTraffic(range);

    expect(second).toEqual(first);
  });

  it("keeps its parts consistent: page views add up to the day's views, user cost to users that exist", async () => {
    const source = devAdminSource("admin", NOW);
    const [traffic, pages, users, userUsage] = await Promise.all([
      source.dailyTraffic(range),
      source.dailyPages(range),
      source.users({ offset: 0, limit: 500, sort: { key: "email", dir: "asc" } }),
      source.dailyUserUsage(range),
    ]);

    expect(pages.reduce((sum, row) => sum + row.views, 0)).toBe(trafficTotals(traffic, range).views);
    const ids = new Set(users.rows.map((user) => user.userId));
    for (const top of costByUser(userUsage, range, 50)) {
      expect(ids.has(top.userId)).toBe(true);
    }
  });

  it("uses only made-up names: example.com addresses and .example hosts", async () => {
    const source = devAdminSource("admin-billing", NOW);
    const users = await source.users({ offset: 0, limit: 500, sort: { key: "email", dir: "asc" } });
    const referrers = await source.dailyReferrers(range);

    expect(users.total).toBe(48);
    for (const user of users.rows) {
      expect(user.email).toMatch(/@example\.com$/);
    }
    for (const row of referrers) {
      expect(row.referrerHost).toMatch(/\.example$/);
    }
  });

  it("has no payments, subscriptions or orders in the admin mode, and samples of them in admin-billing", async () => {
    const plain = devAdminSource("admin", NOW);
    expect(await plain.payments(all)).toEqual([]);
    expect(await plain.subscriptions()).toEqual([]);
    expect(await plain.affiliateOrders(all)).toEqual([]);

    delete (globalThis as { __devAdminData?: unknown }).__devAdminData;
    const billing = devAdminSource("admin-billing", NOW);
    expect((await billing.payments(all)).length).toBeGreaterThan(0);
    expect((await billing.subscriptions()).length).toBe(12);
    expect((await billing.affiliateOrders(all)).length).toBeGreaterThan(0);
  });

  it("sorts and pages the users", async () => {
    const source = devAdminSource("admin", NOW);
    const first = await source.users({ offset: 0, limit: 25, sort: { key: "cost", dir: "desc" } });
    const second = await source.users({ offset: 25, limit: 25, sort: { key: "cost", dir: "desc" } });

    expect(first.rows).toHaveLength(25);
    expect(second.rows).toHaveLength(23);
    expect(first.rows[0].costUsd).toBeGreaterThanOrEqual(first.rows[24].costUsd);
    expect(first.rows[24].costUsd).toBeGreaterThanOrEqual(second.rows[0].costUsd);
  });
});
