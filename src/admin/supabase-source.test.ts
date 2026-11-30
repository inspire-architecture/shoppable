// @vitest-environment node
import { describe, expect, it } from "vitest";
import { fakeSupabase } from "@/test/fake-supabase";
import { supabaseAdminSource } from "./supabase-source";

const period = { from: "2026-11-01", to: "2026-11-30" };
const ANNA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("supabaseAdminSource", () => {
  it("reads a daily view for the days of the period, in a fixed order, and turns its numbers into numbers", async () => {
    const db = fakeSupabase();
    db.answer("admin_daily_traffic", {
      data: [
        { day: "2026-11-01", views: "120", visitors: "60" },
        { day: "2026-11-02", views: 80, visitors: 45 },
      ],
    });

    expect(await supabaseAdminSource(db.client).dailyTraffic(period)).toEqual([
      { day: "2026-11-01", views: 120, visitors: 60 },
      { day: "2026-11-02", views: 80, visitors: 45 },
    ]);
    expect(db.queries[0]).toMatchObject({
      table: "admin_daily_traffic",
      filters: [
        ["gte", "day", "2026-11-01"],
        ["lte", "day", "2026-11-30"],
      ],
      order: [["day", { ascending: true }]],
      range: [0, 999],
    });
  });

  it("fetches every page of a long range, not only the first thousand rows", async () => {
    const db = fakeSupabase();
    const row = (index: number) => ({ day: "2026-11-01", path: `/en/page-${index}`, views: 1 });
    db.answer("admin_daily_pages", { data: Array.from({ length: 1000 }, (_, index) => row(index)) });
    db.answer("admin_daily_pages", { data: Array.from({ length: 1000 }, (_, index) => row(1000 + index)) });
    db.answer("admin_daily_pages", { data: [row(2000)] });

    const pages = await supabaseAdminSource(db.client).dailyPages(period);

    expect(pages).toHaveLength(2001);
    expect(db.queries.map((query) => query.range)).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
    // The same order on every page, or pages would overlap.
    expect(db.queries[2].order).toEqual([
      ["day", { ascending: true }],
      ["path", { ascending: true }],
    ]);
  });

  it("refuses to show a part of the figures when there is no end to the pages", async () => {
    const db = fakeSupabase();
    db.always("admin_daily_pages", () => ({
      data: Array.from({ length: 1000 }, () => ({ day: "2026-11-01", path: "/en", views: 1 })),
    }));

    await expect(supabaseAdminSource(db.client).dailyPages(period)).rejects.toThrow(/too many/);
  });

  it("throws with a fixed message when a view cannot be read, and never answers with zeros", async () => {
    const db = fakeSupabase();
    db.answer("admin_daily_usage", { error: { message: "permission denied for view admin_daily_usage" } });

    await expect(supabaseAdminSource(db.client).dailyUsage(period)).rejects.toThrow(
      "The figures of admin_daily_usage could not be read",
    );
  });

  it("maps the usage view, keeping the count of turns without a price", async () => {
    const db = fakeSupabase();
    db.answer("admin_daily_usage", {
      data: [
        {
          day: "2026-11-03",
          tool_slug: "interior-design",
          kind: "model",
          model: "model-b",
          events: 3,
          input_tokens: "9000",
          output_tokens: 300,
          cost_usd: "0.000000",
          unpriced: 3,
        },
      ],
    });

    expect(await supabaseAdminSource(db.client).dailyUsage(period)).toEqual([
      {
        day: "2026-11-03",
        toolSlug: "interior-design",
        kind: "model",
        model: "model-b",
        events: 3,
        inputTokens: 9000,
        outputTokens: 300,
        costUsd: 0,
        unpriced: 3,
      },
    ]);
  });

  it("reads the other daily views with their own columns", async () => {
    const db = fakeSupabase();
    db.answer("admin_daily_referrers", { data: [{ day: "2026-11-03", referrer_host: "news.example", views: 4 }] });
    db.answer("admin_daily_countries", { data: [{ day: "2026-11-03", country: null, views: 2 }] });
    db.answer("admin_daily_user_usage", { data: [{ day: "2026-11-03", user_id: ANNA, events: 5, renders: 1, cost_usd: "0.12" }] });
    db.answer("admin_daily_signups", { data: [{ day: "2026-11-03", signups: 2 }] });
    db.answer("admin_daily_designs", { data: [{ day: "2026-11-03", tool_slug: "wall-texture", designs: 1 }] });
    db.answer("admin_daily_clicks", { data: [{ day: "2026-11-03", retailer: "Example Home", design_id: null, product_id: "x", clicks: 7 }] });
    const source = supabaseAdminSource(db.client);

    expect(await source.dailyReferrers(period)).toEqual([{ day: "2026-11-03", referrerHost: "news.example", views: 4 }]);
    expect(await source.dailyCountries(period)).toEqual([{ day: "2026-11-03", country: null, views: 2 }]);
    expect(await source.dailyUserUsage(period)).toEqual([
      { day: "2026-11-03", userId: ANNA, events: 5, renders: 1, costUsd: 0.12 },
    ]);
    expect(await source.dailySignups(period)).toEqual([{ day: "2026-11-03", signups: 2 }]);
    expect(await source.dailyDesigns(period)).toEqual([{ day: "2026-11-03", toolSlug: "wall-texture", designs: 1 }]);
    expect(await source.dailyClicks(period)).toEqual([
      { day: "2026-11-03", retailer: "Example Home", designId: null, productId: "x", clicks: 7 },
    ]);
  });

  it("reads payments between the UTC day boundaries of the period, newest first", async () => {
    const db = fakeSupabase();
    db.answer("payments", {
      data: [
        { id: 1, user_id: ANNA, provider_ref: "pay_1", amount: "9.00", currency: "GBP", paid_at: "2026-11-02T08:00:00+00:00" },
        { id: 2, user_id: null, provider_ref: "pay_2", amount: 10, currency: "EUR", paid_at: "2026-11-05T08:00:00+00:00" },
      ],
    });

    const payments = await supabaseAdminSource(db.client).payments(period);

    expect(payments.map((payment) => payment.id)).toEqual(["2", "1"]);
    expect(payments[1]).toEqual({
      id: "1",
      userId: ANNA,
      providerRef: "pay_1",
      amount: 9,
      currency: "GBP",
      paidAt: "2026-11-02T08:00:00.000Z",
    });
    expect(db.queries[0].filters).toEqual([
      ["gte", "paid_at", "2026-11-01T00:00:00.000Z"],
      ["lt", "paid_at", "2026-12-01T00:00:00.000Z"],
    ]);
  });

  it("reads subscriptions and confirmed orders", async () => {
    const db = fakeSupabase();
    db.answer("subscriptions", {
      data: [{ user_id: ANNA, plan: "plus", status: "active", amount: "9", currency: "GBP", current_period_end: null }],
    });
    db.answer("affiliate_orders", {
      data: [
        { id: 4, network: "net", order_ref: "A1", amount: "400.00", commission: "20.00", currency: "GBP", status: "confirmed", ordered_at: "2026-11-10T10:00:00Z" },
      ],
    });
    const source = supabaseAdminSource(db.client);

    expect(await source.subscriptions()).toEqual([
      { userId: ANNA, plan: "plus", status: "active", amount: 9, currency: "GBP", currentPeriodEnd: null },
    ]);
    expect(await source.affiliateOrders(period)).toEqual([
      {
        id: "4",
        network: "net",
        orderRef: "A1",
        amount: 400,
        commission: 20,
        currency: "GBP",
        status: "confirmed",
        orderedAt: "2026-11-10T10:00:00.000Z",
      },
    ]);
  });

  it("reads a page of users in the order asked for, with the total", async () => {
    const db = fakeSupabase();
    db.answer("admin_user_totals", {
      count: 57,
      data: [
        {
          user_id: ANNA,
          email: "anna@example.com",
          joined_at: "2026-10-02T09:00:00+00:00",
          display_name: "Anna",
          market: "DE",
          designs: 4,
          cost_usd: "1.250000",
          plan: null,
          plan_status: null,
        },
      ],
    });

    const page = await supabaseAdminSource(db.client).users({
      offset: 25,
      limit: 25,
      sort: { key: "cost", dir: "desc" },
    });

    expect(page.total).toBe(57);
    expect(page.rows).toEqual([
      {
        userId: ANNA,
        email: "anna@example.com",
        joinedAt: "2026-10-02T09:00:00.000Z",
        displayName: "Anna",
        market: "DE",
        designs: 4,
        costUsd: 1.25,
        plan: null,
        planStatus: null,
      },
    ]);
    expect(db.queries[0]).toMatchObject({
      table: "admin_user_totals",
      options: { count: "exact" },
      order: [
        ["cost_usd", { ascending: false }],
        ["user_id", { ascending: true }],
      ],
      range: [25, 49],
    });
  });

  it("throws when the users or their total cannot be read", async () => {
    const db = fakeSupabase();
    db.answer("admin_user_totals", { error: { message: "down" } });
    db.answer("admin_user_totals", { data: [], count: null });
    const source = supabaseAdminSource(db.client);
    const page = { offset: 0, limit: 25, sort: { key: "joined", dir: "desc" } } as const;

    await expect(source.users(page)).rejects.toThrow("The users could not be read");
    await expect(source.users(page)).rejects.toThrow("The users could not be read");
  });

  it("looks users and designs up by id, and asks nothing for an empty list", async () => {
    const db = fakeSupabase();
    db.answer("designs", {
      data: [
        { id: "d1", user_id: ANNA, tool_slug: "wall-texture", title: "Hallway", total: "46", currency: "EUR", stored: false, created_at: "2026-11-03T10:00:00Z" },
      ],
    });
    const source = supabaseAdminSource(db.client);

    expect(await source.usersByIds([])).toEqual([]);
    expect(await source.designsByIds([])).toEqual([]);
    expect(db.queries).toHaveLength(0);

    expect(await source.designsByIds(["d1"])).toEqual([
      {
        id: "d1",
        userId: ANNA,
        toolSlug: "wall-texture",
        title: "Hallway",
        total: 46,
        currency: "EUR",
        stored: false,
        createdAt: "2026-11-03T10:00:00.000Z",
      },
    ]);
    expect(db.queries[0].filters).toEqual([["in", "id", ["d1"]]]);

    await source.usersByIds([ANNA]);
    expect(db.queries[1]).toMatchObject({ table: "admin_user_totals", filters: [["in", "user_id", [ANNA]]] });
  });

  it("reads one user's designs, newest first", async () => {
    const db = fakeSupabase();

    await supabaseAdminSource(db.client).designsOfUser(ANNA, 50);

    expect(db.queries[0]).toMatchObject({
      table: "designs",
      filters: [["eq", "user_id", ANNA]],
      order: [["created_at", { ascending: false }]],
      limit: 50,
    });
  });
});
