// @vitest-environment node
import { describe, expect, it } from "vitest";
import { fakeSupabase } from "@/test/fake-supabase";
import { supabaseUsageSource } from "./supabase-source";

const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ITEM = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const DESIGN = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

describe("supabaseUsageSource", () => {
  it("counts a user's renders since a moment", async () => {
    const db = fakeSupabase();
    db.answer("usage_events", { count: 2 });

    expect(await supabaseUsageSource(db.client).countRenders(USER, "2026-11-01T00:00:00.000Z")).toBe(2);
    expect(db.queries[0]).toMatchObject({
      table: "usage_events",
      op: "select",
      options: { count: "exact", head: true },
      filters: [
        ["eq", "user_id", USER],
        ["eq", "kind", "render"],
        ["gte", "created_at", "2026-11-01T00:00:00.000Z"],
      ],
    });
  });

  it("throws, with a fixed message, when the count cannot be read", async () => {
    const db = fakeSupabase();
    db.answer("usage_events", { error: { message: `row of ${USER} is locked` } });
    db.answer("usage_events", { count: null });
    const source = supabaseUsageSource(db.client);

    await expect(source.countRenders(USER, "2026-11-01T00:00:00.000Z")).rejects.toThrow(
      "The usage count could not be read",
    );
    await expect(source.countRenders(USER, "2026-11-01T00:00:00.000Z")).rejects.toThrow();
  });

  it("adds up the day's cost from the daily view, whatever shape the numbers arrive in", async () => {
    const db = fakeSupabase();
    db.answer("admin_daily_usage", {
      data: [{ cost_usd: "1.250000" }, { cost_usd: 0.03 }, { cost_usd: null }, { cost_usd: "0.720000" }],
    });

    expect(await supabaseUsageSource(db.client).spendSince("2026-11-30")).toBeCloseTo(2, 9);
    expect(db.queries[0]).toMatchObject({
      table: "admin_daily_usage",
      columns: "cost_usd",
      filters: [["gte", "day", "2026-11-30"]],
    });
  });

  it("throws when the day's cost cannot be read", async () => {
    const db = fakeSupabase();
    db.answer("admin_daily_usage", { error: { message: "permission denied" } });

    await expect(supabaseUsageSource(db.client).spendSince("2026-11-30")).rejects.toThrow(
      "The day's cost could not be read",
    );
  });

  it("writes a usage row with the columns of the table", async () => {
    const db = fakeSupabase();

    await supabaseUsageSource(db.client).insertUsage({
      userId: USER,
      toolSlug: "interior-design",
      kind: "model",
      model: "a-model",
      inputTokens: 1200,
      outputTokens: 80,
      costUsd: 0.0032,
      createdAt: "2026-11-30T10:00:00.000Z",
    });

    expect(db.queries[0]).toMatchObject({
      table: "usage_events",
      op: "insert",
      payload: {
        user_id: USER,
        tool_slug: "interior-design",
        kind: "model",
        model: "a-model",
        input_tokens: 1200,
        output_tokens: 80,
        cost_usd: 0.0032,
        created_at: "2026-11-30T10:00:00.000Z",
      },
    });
  });

  it("writes a page view without any address of the visitor", async () => {
    const db = fakeSupabase();

    await supabaseUsageSource(db.client).insertPageView({
      path: "/en/explore",
      referrerHost: "news.example",
      country: "GB",
      visitorHash: "abc123",
      day: "2026-11-30",
      createdAt: "2026-11-30T10:00:00.000Z",
    });

    expect(db.queries[0].payload).toEqual({
      path: "/en/explore",
      referrer_host: "news.example",
      country: "GB",
      visitor_hash: "abc123",
      day: "2026-11-30",
      created_at: "2026-11-30T10:00:00.000Z",
    });
  });

  it("throws when a row cannot be written", async () => {
    const db = fakeSupabase();
    db.answer("page_views", { error: { message: "down" } });
    db.answer("link_clicks", { error: { message: "down" } });
    db.answer("usage_events", { error: { message: "down" } });
    const source = supabaseUsageSource(db.client);
    const view = { path: "/en", referrerHost: null, country: null, visitorHash: null, day: "2026-11-30", createdAt: "x" };
    const click = { url: "https://x.example/", designId: null, productId: null, retailer: null, userId: null, createdAt: "x" };
    const event = { userId: null, toolSlug: null, kind: "render" as const, model: null, inputTokens: null, outputTokens: null, costUsd: 0.03, createdAt: "x" };

    await expect(source.insertPageView(view)).rejects.toThrow("The page view could not be recorded");
    await expect(source.insertClick(click)).rejects.toThrow("The click could not be recorded");
    await expect(source.insertUsage(event)).rejects.toThrow("The usage could not be recorded");
  });

  it("finds the stored link of a design item by the item's id", async () => {
    const db = fakeSupabase();
    db.answer("design_items", {
      data: { design_id: DESIGN, product_id: "oak-table", retailer: "Example Home", url: "https://shop.example/oak" },
    });

    expect(await supabaseUsageSource(db.client).findItemLink(ITEM)).toEqual({
      url: "https://shop.example/oak",
      designId: DESIGN,
      productId: "oak-table",
      retailer: "Example Home",
    });
    expect(db.queries[0]).toMatchObject({
      table: "design_items",
      columns: "design_id, product_id, retailer, url",
      filters: [["eq", "id", ITEM]],
      single: true,
    });
  });

  it("finds nothing for an item that does not exist, has no link, or cannot be read", async () => {
    const db = fakeSupabase();
    db.answer("design_items", { data: null });
    db.answer("design_items", { data: { design_id: DESIGN, product_id: null, retailer: null, url: null } });
    db.answer("design_items", { error: { message: "down" } });
    const source = supabaseUsageSource(db.client);

    expect(await source.findItemLink(ITEM)).toBeNull();
    expect(await source.findItemLink(ITEM)).toBeNull();
    expect(await source.findItemLink(ITEM)).toBeNull();
  });

  it("writes a click with the link as it is stored", async () => {
    const db = fakeSupabase();

    await supabaseUsageSource(db.client).insertClick({
      url: "https://shop.example/oak",
      designId: DESIGN,
      productId: "oak-table",
      retailer: "Example Home",
      userId: USER,
      createdAt: "2026-11-30T10:00:00.000Z",
    });

    expect(db.queries[0]).toMatchObject({
      table: "link_clicks",
      op: "insert",
      payload: {
        user_id: USER,
        design_id: DESIGN,
        product_id: "oak-table",
        retailer: "Example Home",
        url: "https://shop.example/oak",
        created_at: "2026-11-30T10:00:00.000Z",
      },
    });
  });
});
