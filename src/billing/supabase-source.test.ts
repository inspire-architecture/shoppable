// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { fakeSupabase } from "@/test/fake-supabase";
import type { BillingSource } from "./source";
import { supabaseBillingSource } from "./supabase-source";

const ORDER_ROW = {
  id: "o1",
  user_id: "u1",
  customer_email: "anna@pay.test",
  package_code: "smart",
  currency: "EUR",
  amount_minor: 990,
  design_id: null,
  status: "pending",
  refunded_minor: 0,
  consent_at: "2026-12-17T10:00:00+00:00",
  consent_version: "2026-12-17",
  stripe_session_id: null,
  stripe_payment_intent: null,
  created_at: "2026-12-17T10:00:00+00:00",
  paid_at: null,
  refunded_at: null,
};
const PROJECT_ROW = {
  id: "p1",
  user_id: "u1",
  order_id: "o1",
  package_code: "smart",
  name: "Smart Shopping",
  designs_total: 3,
  designs_used: 1,
  rooms_total: 1,
  budget_breakdown: true,
  home_list: false,
  status: "active",
  created_at: "2026-12-17T10:05:00+00:00",
  project_rooms: [{ room: "Hall", chosen_design_id: "d1" }],
};

let fake: ReturnType<typeof fakeSupabase>;
let source: BillingSource;

beforeEach(() => {
  fake = fakeSupabase();
  source = supabaseBillingSource(fake.client);
});

describe("supabase billing source", () => {
  it("reads prices in package order", async () => {
    fake.answer("package_prices", {
      data: [
        { package_code: "smart", currency: "EUR", amount_minor: 990, active: true, updated_at: "2026-12-17T00:00:00Z", updated_by: null },
        { package_code: "basic", currency: "EUR", amount_minor: 490, active: true, updated_at: "2026-12-17T00:00:00Z", updated_by: "a@x" },
      ],
    });
    expect(await source.listPrices()).toEqual([
      { packageCode: "basic", currency: "EUR", amountMinor: 490, active: true, updatedAt: "2026-12-17T00:00:00.000Z", updatedBy: "a@x" },
      { packageCode: "smart", currency: "EUR", amountMinor: 990, active: true, updatedAt: "2026-12-17T00:00:00.000Z", updatedBy: null },
    ]);
  });

  it("upserts a price on its package and currency", async () => {
    await source.setPrice({ packageCode: "basic", currency: "GBP", amountMinor: 450, active: true, updatedBy: "a@x" });
    const query = fake.queries[0];
    expect(query).toMatchObject({ table: "package_prices", op: "upsert", options: { onConflict: "package_code,currency" } });
    expect(query.payload).toMatchObject({ package_code: "basic", currency: "GBP", amount_minor: 450, active: true, updated_by: "a@x" });
  });

  it("creates an order and maps it back", async () => {
    fake.answer("orders", { data: ORDER_ROW });
    const created = await source.createOrder({
      userId: "u1",
      customerEmail: "anna@pay.test",
      packageCode: "smart",
      currency: "EUR",
      locale: "en",
      amountMinor: 990,
      designId: null,
      consentAt: "2026-12-17T10:00:00.000Z",
      consentVersion: "2026-12-17",
    });
    expect(fake.queries[0]).toMatchObject({ table: "orders", op: "insert" });
    expect(fake.queries[0].payload).toMatchObject({ user_id: "u1", amount_minor: 990, consent_version: "2026-12-17" });
    expect(created).toMatchObject({ id: "o1", userId: "u1", packageCode: "smart", amountMinor: 990, status: "pending", createdAt: "2026-12-17T10:00:00.000Z" });
  });

  it("reads a user's order with both ids in the filter", async () => {
    fake.answer("orders", { data: ORDER_ROW });
    await source.getOrderForUser("u1", "o1");
    expect(fake.queries[0].filters).toEqual([
      ["eq", "id", "o1"],
      ["eq", "user_id", "u1"],
    ]);
  });

  it("marks only a pending order", async () => {
    fake.answer("orders", { data: [{ id: "o1" }] });
    expect(await source.markOrder("o1", "expired")).toBe(true);
    expect(fake.queries[0]).toMatchObject({ op: "update", payload: { status: "expired" } });
    expect(fake.queries[0].filters).toContainEqual(["eq", "status", "pending"]);
    fake.answer("orders", { data: [] });
    expect(await source.markOrder("o1", "expired")).toBe(false);
  });

  it("records an event once and reads whether it was processed", async () => {
    fake.answer("stripe_events", { data: null });
    fake.answer("stripe_events", { data: { processed_at: null } });
    expect(await source.recordEvent("evt_1", "x")).toBe("new");
    expect(fake.queries[0]).toMatchObject({ op: "upsert", options: { onConflict: "id", ignoreDuplicates: true } });
    fake.answer("stripe_events", { data: null });
    fake.answer("stripe_events", { data: { processed_at: "2026-12-17T10:00:00Z" } });
    expect(await source.recordEvent("evt_1", "x")).toBe("processed");
  });

  it("calls the database functions with their arguments", async () => {
    fake.answer("rpc:fulfil_order", { data: "fulfilled" });
    expect(
      await source.fulfilOrder({ orderId: "o1", sessionId: "cs", paymentIntent: "pi", amountMinor: 990, currency: "eur" }),
    ).toBe("fulfilled");
    expect(fake.queries[0].payload).toEqual({ p_order: "o1", p_session: "cs", p_intent: "pi", p_amount: 990, p_currency: "eur" });

    fake.answer("rpc:attach_design", { data: "used-up" });
    expect(await source.attachDesign("p1", "u1", "d1", "Hall")).toBe("used-up");
    expect(fake.queries[1].payload).toEqual({ p_project: "p1", p_user: "u1", p_design: "d1", p_room: "Hall" });

    fake.answer("rpc:check_project", { data: "rooms" });
    expect(await source.checkProject("u1", "p1", "Hall")).toBe("rooms");

    fake.answer("rpc:record_refund", { data: [{ result: "partially_refunded", previous_minor: 100 }] });
    expect(await source.recordRefund("o1", 300)).toEqual({ result: "partially_refunded", previousMinor: 100 });
    expect(fake.queries[3].payload).toEqual({ p_order: "o1", p_refunded: 300 });

    fake.answer("rpc:set_project_status", { data: true });
    expect(await source.setProjectStatusForOrder("o1", "revoked", false)).toBe(true);
    expect(fake.queries[4].payload).toEqual({ p_order: "o1", p_status: "revoked", p_only_if_paid: false });
  });

  it("refuses an answer a function never gives", async () => {
    fake.answer("rpc:fulfil_order", { data: "maybe" });
    await expect(
      source.fulfilOrder({ orderId: "o1", sessionId: "cs", paymentIntent: null, amountMinor: 1, currency: "EUR" }),
    ).rejects.toThrow("The billing records could not be written.");
  });

  it("never passes a database message on", async () => {
    fake.answer("rpc:record_refund", { error: { message: "relation secret_table does not exist" } });
    await expect(source.recordRefund("o1", 1)).rejects.toThrow(/^The billing records could not be written\.$/);
    fake.answer("orders", { error: { message: "secret" } });
    await expect(source.getOrder("o1")).rejects.toThrow(/^The billing records could not be read\.$/);
  });

  it("reads projects with their rooms", async () => {
    fake.answer("projects", { data: [PROJECT_ROW] });
    expect(await source.listProjects("u1")).toEqual([
      {
        id: "p1",
        userId: "u1",
        orderId: "o1",
        packageCode: "smart",
        name: "Smart Shopping",
        designsTotal: 3,
        designsUsed: 1,
        roomsTotal: 1,
        budgetBreakdown: true,
        homeList: false,
        status: "active",
        createdAt: "2026-12-17T10:05:00.000Z",
        rooms: [{ room: "Hall", chosenDesignId: "d1" }],
      },
    ]);
    expect(fake.queries[0].columns).toContain("project_rooms(room, chosen_design_id)");
  });

  it("finds the project of a design through the design's row", async () => {
    fake.answer("designs", { data: { project_id: "p1" } });
    fake.answer("projects", { data: PROJECT_ROW });
    expect((await source.getProjectForDesign("d1"))?.id).toBe("p1");
    fake.answer("designs", { data: { project_id: null } });
    expect(await source.getProjectForDesign("d2")).toBeNull();
  });

  it("chooses a design only from the project's room", async () => {
    fake.answer("projects", { data: { id: "p1" } });
    fake.answer("designs", { data: null });
    expect(await source.chooseDesign("u1", "p1", "Hall", "d9")).toBe(false);
    fake.answer("projects", { data: { id: "p1" } });
    fake.answer("designs", { data: { id: "d1" } });
    fake.answer("project_rooms", { data: [{ room: "Hall" }] });
    expect(await source.chooseDesign("u1", "p1", "Hall", "d1")).toBe(true);
    const update = fake.queries.find((q) => q.table === "project_rooms");
    expect(update).toMatchObject({ op: "update", payload: { chosen_design_id: "d1" } });
  });

  it("finds a free preview only among the user's own designs", async () => {
    fake.answer("designs", { data: { id: "d1" } });
    expect(await source.isOwnPreview("u1", "d1")).toBe(true);
    expect(fake.queries[0].filters).toEqual([
      ["eq", "id", "d1"],
      ["eq", "user_id", "u1"],
      ["eq", "preview", true],
      ["is", "project_id", null],
    ]);
    fake.answer("designs", { data: null });
    expect(await source.isOwnPreview("u1", "d2")).toBe(false);
  });
});
