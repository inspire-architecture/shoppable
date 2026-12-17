import { describe, expect, it } from "vitest";
import {
  activeSubscriptions,
  change,
  clicksByDesign,
  clicksByRetailer,
  clicksSeries,
  costByModel,
  costByTool,
  costByUser,
  costSeries,
  countClicks,
  countDesigns,
  countPayments,
  countSignups,
  monthlyRecurring,
  orderTotals,
  revenueByCurrency,
  topCountries,
  topPages,
  topReferrers,
  trafficSeries,
  trafficTotals,
  usageTotals,
} from "./aggregate";
import type { AffiliateOrder, ClickDay, Payment, Subscription, UsageDay } from "./source";

// The chosen range, and the equal period before it. The fixtures hold rows of
// both, and of days outside both.
const range = { from: "2026-11-10", to: "2026-11-12" };
const previous = { from: "2026-11-07", to: "2026-11-09" };

const ANNA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BEN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const DESIGN = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

describe("traffic", () => {
  const traffic = [
    { day: "2026-11-06", views: 900, visitors: 400 },
    { day: "2026-11-08", views: 50, visitors: 20 },
    { day: "2026-11-10", views: 120, visitors: 60 },
    { day: "2026-11-12", views: 80, visitors: 45 },
    { day: "2026-11-13", views: 700, visitors: 300 },
  ];

  it("adds up views and daily visitors of the period, and nothing outside it", () => {
    expect(trafficTotals(traffic, range)).toEqual({ views: 200, visitors: 105 });
    expect(trafficTotals(traffic, previous)).toEqual({ views: 50, visitors: 20 });
    expect(trafficTotals([], range)).toEqual({ views: 0, visitors: 0 });
  });

  it("gives every day of the period an entry, with zeros where nothing was counted", () => {
    expect(trafficSeries(traffic, range)).toEqual([
      { day: "2026-11-10", views: 120, visitors: 60 },
      { day: "2026-11-11", views: 0, visitors: 0 },
      { day: "2026-11-12", views: 80, visitors: 45 },
    ]);
  });

  it("ranks the top pages across the days of the period, with each one's share", () => {
    const pages = [
      { day: "2026-11-10", path: "/en", views: 60 },
      { day: "2026-11-11", path: "/en", views: 40 },
      { day: "2026-11-10", path: "/en/explore", views: 70 },
      { day: "2026-11-12", path: "/en/tools", views: 30 },
      { day: "2026-11-09", path: "/en/tools", views: 999 },
    ];

    expect(topPages(pages, range)).toEqual([
      { name: "/en", views: 100, share: 0.5 },
      { name: "/en/explore", views: 70, share: 0.35 },
      { name: "/en/tools", views: 30, share: 0.15 },
    ]);
    expect(topPages(pages, range, 2).map((page) => page.name)).toEqual(["/en", "/en/explore"]);
    expect(topPages([], range)).toEqual([]);
  });

  it("ranks referrers and countries, and keeps views without a country apart", () => {
    expect(
      topReferrers(
        [
          { day: "2026-11-10", referrerHost: "news.example", views: 5 },
          { day: "2026-11-11", referrerHost: "search.example", views: 20 },
          { day: "2026-11-12", referrerHost: "news.example", views: 6 },
        ],
        range,
      ).map((row) => [row.name, row.views]),
    ).toEqual([
      ["search.example", 20],
      ["news.example", 11],
    ]);
    expect(
      topCountries(
        [
          { day: "2026-11-10", country: "GB", views: 50 },
          { day: "2026-11-10", country: null, views: 10 },
          { day: "2026-11-11", country: "DE", views: 40 },
          { day: "2026-11-11", country: "GB", views: 5 },
        ],
        range,
      ).map((row) => [row.name, row.views]),
    ).toEqual([
      ["GB", 55],
      ["DE", 40],
      ["", 10],
    ]);
  });
});

function usage(patch: Partial<UsageDay>): UsageDay {
  return {
    day: "2026-11-10",
    toolSlug: "interior-design",
    kind: "model",
    model: "model-a",
    events: 1,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    unpriced: 0,
    ...patch,
  };
}

describe("usage and cost", () => {
  const rows = [
    usage({ events: 10, inputTokens: 100_000, outputTokens: 8000, costUsd: 0.28 }),
    usage({ kind: "render", model: null, events: 4, costUsd: 0.12 }),
    usage({ day: "2026-11-11", toolSlug: "wall-texture", events: 5, inputTokens: 40_000, outputTokens: 2000, costUsd: 0.1 }),
    usage({ day: "2026-11-11", toolSlug: "wall-texture", kind: "project-render", model: null, events: 1, costUsd: 0.03 }),
    usage({ day: "2026-11-12", model: "model-b", events: 3, inputTokens: 9000, outputTokens: 300, costUsd: 0, unpriced: 3 }),
    // The period before, and a day outside both.
    usage({ day: "2026-11-08", events: 2, inputTokens: 5000, outputTokens: 100, costUsd: 0.011 }),
    usage({ day: "2026-11-01", events: 99, inputTokens: 1, outputTokens: 1, costUsd: 99 }),
  ];

  it("adds up tokens, turns, renders and cost of the period", () => {
    expect(usageTotals(rows, range)).toEqual({
      inputTokens: 149_000,
      outputTokens: 10_300,
      modelTurns: 18,
      renders: 5,
      costUsd: 0.53,
      modelCostUsd: 0.38,
      renderCostUsd: 0.15,
      unpricedTurns: 3,
    });
    expect(usageTotals(rows, previous)).toMatchObject({ inputTokens: 5000, modelTurns: 2, costUsd: 0.011, renders: 0 });
  });

  it("adds dollars without the errors of floating point", () => {
    const many = Array.from({ length: 10 }, () => usage({ costUsd: 0.1 }));
    expect(usageTotals(many, range).costUsd).toBe(1);
  });

  it("gives the cost of every day of the period, model and renders apart", () => {
    expect(costSeries(rows, range)).toEqual([
      { day: "2026-11-10", costUsd: 0.4, modelCostUsd: 0.28, renderCostUsd: 0.12 },
      { day: "2026-11-11", costUsd: 0.13, modelCostUsd: 0.1, renderCostUsd: 0.03 },
      { day: "2026-11-12", costUsd: 0, modelCostUsd: 0, renderCostUsd: 0 },
    ]);
  });

  it("breaks the cost down by tool, dearest first", () => {
    expect(costByTool(rows, range)).toEqual([
      { toolSlug: "interior-design", modelTurns: 13, renders: 4, tokens: 117_300, costUsd: 0.4, unpricedTurns: 3 },
      { toolSlug: "wall-texture", modelTurns: 5, renders: 1, tokens: 42_000, costUsd: 0.13, unpricedTurns: 0 },
    ]);
  });

  it("breaks token use down by model, and has no cost, not a cost of 0, for a model without a price", () => {
    expect(costByModel(rows, range)).toEqual([
      { model: "model-a", turns: 15, inputTokens: 140_000, outputTokens: 10_000, costUsd: 0.38, unpricedTurns: 0 },
      { model: "model-b", turns: 3, inputTokens: 9000, outputTokens: 300, costUsd: null, unpricedTurns: 3 },
    ]);
  });

  it("keeps the known part of a model's cost when only some of its turns have no price", () => {
    const mixed = [usage({ events: 4, costUsd: 0.2, unpriced: 1 })];
    expect(costByModel(mixed, range)).toEqual([expect.objectContaining({ costUsd: 0.2, unpricedTurns: 1 })]);
  });

  it("breaks the cost down by user, dearest first, with usage of deleted accounts apart", () => {
    const byUser = [
      { day: "2026-11-10", userId: ANNA, events: 6, renders: 2, costUsd: 0.2 },
      { day: "2026-11-11", userId: ANNA, events: 3, renders: 1, costUsd: 0.1 },
      { day: "2026-11-11", userId: BEN, events: 9, renders: 3, costUsd: 0.5 },
      { day: "2026-11-12", userId: null, events: 1, renders: 0, costUsd: 0.01 },
      { day: "2026-11-09", userId: ANNA, events: 50, renders: 9, costUsd: 9 },
    ];

    expect(costByUser(byUser, range)).toEqual([
      { userId: BEN, events: 9, renders: 3, costUsd: 0.5 },
      { userId: ANNA, events: 9, renders: 3, costUsd: 0.3 },
      { userId: "", events: 1, renders: 0, costUsd: 0.01 },
    ]);
    expect(costByUser(byUser, range, 1)).toHaveLength(1);
  });
});

describe("sign-ups, designs and clicks", () => {
  it("counts the sign-ups and the designs of the period", () => {
    const signups = [
      { day: "2026-11-09", signups: 7 },
      { day: "2026-11-10", signups: 2 },
      { day: "2026-11-12", signups: 3 },
    ];
    const designs = [
      { day: "2026-11-10", toolSlug: "interior-design", designs: 4 },
      { day: "2026-11-11", toolSlug: "wall-texture", designs: 1 },
      { day: "2026-11-13", toolSlug: "wall-texture", designs: 8 },
    ];

    expect(countSignups(signups, range)).toBe(5);
    expect(countSignups(signups, previous)).toBe(7);
    expect(countDesigns(designs, range)).toBe(5);
    expect(countDesigns(designs, previous)).toBe(0);
  });

  const clicks: ClickDay[] = [
    { day: "2026-11-10", retailer: "Example Home", designId: DESIGN, productId: "oak-table", clicks: 3 },
    { day: "2026-11-11", retailer: "Example Home", designId: null, productId: "example/compact-living-room/1", clicks: 2 },
    { day: "2026-11-11", retailer: "Sample Living", designId: DESIGN, productId: "lamp", clicks: 4 },
    { day: "2026-11-12", retailer: null, designId: null, productId: null, clicks: 1 },
    { day: "2026-11-08", retailer: "Example Home", designId: DESIGN, productId: "oak-table", clicks: 6 },
  ];

  it("counts outbound clicks of the period, by retailer and by design", () => {
    expect(countClicks(clicks, range)).toBe(10);
    expect(countClicks(clicks, previous)).toBe(6);
    expect(clicksByRetailer(clicks, range)).toEqual([
      { name: "Example Home", count: 5 },
      { name: "Sample Living", count: 4 },
      { name: "", count: 1 },
    ]);
    expect(clicksByDesign(clicks, range)).toEqual([
      { name: DESIGN, count: 7 },
      { name: "example/compact-living-room", count: 2 },
      { name: "", count: 1 },
    ]);
  });

  it("gives the clicks of every day of the period", () => {
    expect(clicksSeries(clicks, range)).toEqual([
      { day: "2026-11-10", clicks: 3 },
      { day: "2026-11-11", clicks: 6 },
      { day: "2026-11-12", clicks: 1 },
    ]);
  });
});

describe("revenue", () => {
  const payments: Payment[] = [
    { id: "1", userId: ANNA, providerRef: "pay_1", amount: 9, currency: "GBP", paidAt: "2026-11-10T08:00:00.000Z" },
    { id: "2", userId: BEN, providerRef: "pay_2", amount: 10, currency: "EUR", paidAt: "2026-11-11T23:59:59.000Z" },
    { id: "3", userId: ANNA, providerRef: "pay_3", amount: 9, currency: "GBP", paidAt: "2026-11-12T00:00:00.000Z" },
    { id: "4", userId: ANNA, providerRef: "pay_4", amount: 9, currency: "GBP", paidAt: "2026-11-09T23:59:59.000Z" },
    { id: "5", userId: null, providerRef: "pay_5", amount: 9, currency: "GBP", paidAt: null },
  ];

  it("adds up what was paid in the period, each currency on its own", () => {
    expect(revenueByCurrency(payments, range)).toEqual([
      { currency: "EUR", amount: 10 },
      { currency: "GBP", amount: 18 },
    ]);
    expect(revenueByCurrency(payments, previous)).toEqual([{ currency: "GBP", amount: 9 }]);
    expect(countPayments(payments, range)).toBe(3);
    expect(revenueByCurrency([], range)).toEqual([]);
  });

  const subscriptions: Subscription[] = [
    { userId: "1", plan: "plus", status: "active", amount: 9, currency: "GBP", currentPeriodEnd: null },
    { userId: "2", plan: "plus", status: "active", amount: 9, currency: "GBP", currentPeriodEnd: null },
    { userId: "3", plan: "plus", status: "active", amount: 10, currency: "EUR", currentPeriodEnd: null },
    { userId: "4", plan: "plus", status: "canceled", amount: 9, currency: "GBP", currentPeriodEnd: null },
    { userId: "5", plan: "plus", status: "past_due", amount: 10, currency: "EUR", currentPeriodEnd: null },
    { userId: "6", plan: "plus", status: "trialing", amount: 9, currency: "GBP", currentPeriodEnd: null },
  ];

  it("takes monthly recurring revenue from the active subscriptions only, per currency", () => {
    expect(monthlyRecurring(subscriptions)).toEqual([
      { currency: "EUR", amount: 10 },
      { currency: "GBP", amount: 18 },
    ]);
    expect(monthlyRecurring([])).toEqual([]);
    expect(activeSubscriptions(subscriptions)).toBe(4);
  });

  it("adds up confirmed orders and commission of the period, per currency", () => {
    const orders: AffiliateOrder[] = [
      { id: "1", network: "net", orderRef: "a", amount: 400, commission: 20, currency: "GBP", status: "confirmed", orderedAt: "2026-11-10T10:00:00.000Z" },
      { id: "2", network: "net", orderRef: "b", amount: 250, commission: 12.5, currency: "EUR", status: "confirmed", orderedAt: "2026-11-11T10:00:00.000Z" },
      { id: "3", network: "net", orderRef: "c", amount: 100, commission: 5, currency: "GBP", status: "confirmed", orderedAt: "2026-11-12T10:00:00.000Z" },
      { id: "4", network: "net", orderRef: "d", amount: 999, commission: 50, currency: "GBP", status: "confirmed", orderedAt: "2026-11-01T10:00:00.000Z" },
    ];

    expect(orderTotals(orders, range)).toEqual({
      orders: 3,
      sales: [
        { currency: "EUR", amount: 250 },
        { currency: "GBP", amount: 500 },
      ],
      commission: [
        { currency: "EUR", amount: 12.5 },
        { currency: "GBP", amount: 25 },
      ],
    });
    expect(orderTotals([], range)).toEqual({ orders: 0, sales: [], commission: [] });
  });
});

describe("change", () => {
  it("is the difference to the period before as a fraction of it", () => {
    expect(change(150, 100)).toBe(0.5);
    expect(change(50, 100)).toBe(-0.5);
    expect(change(100, 100)).toBe(0);
  });

  it("is nothing when there is no earlier figure to compare with", () => {
    expect(change(12, 0)).toBeNull();
    expect(change(0, 0)).toBeNull();
  });
});
