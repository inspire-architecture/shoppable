// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { emptyBillingState, memoryBillingSource, type BillingState } from "./memory-source";
import type { BillingSource, NewOrder } from "./source";

const ANNA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BEN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function order(over: Partial<NewOrder> = {}): NewOrder {
  return {
    userId: ANNA,
    customerEmail: "anna@pay.test",
    packageCode: "basic",
    currency: "EUR",
    locale: "en",
    amountMinor: 490,
    designId: null,
    consentAt: "2026-12-17T10:00:00.000Z",
    consentVersion: "2026-12-17",
    ...over,
  };
}

let state: BillingState;
let source: BillingSource;

beforeEach(() => {
  state = emptyBillingState();
  for (const n of [1, 2, 3, 4]) {
    state.designs.set(`d${n}`, { userId: ANNA, projectId: null, room: null, preview: true });
  }
  state.designs.set("d9", { userId: BEN, projectId: null, room: null, preview: true });
  source = memoryBillingSource(state);
});

async function paid(over: Partial<NewOrder> = {}, session = "cs") {
  const created = await source.createOrder(order(over));
  await source.setOrderSession(created.id, `${session}-${created.id}`);
  const result = await source.fulfilOrder({
    orderId: created.id,
    sessionId: `${session}-${created.id}`,
    paymentIntent: `pi-${created.id}`,
    amountMinor: created.amountMinor,
    currency: created.currency,
  });
  expect(result).toBe("fulfilled");
  const project = (await source.listProjects(created.userId ?? "")).find((p) => p.orderId === created.id);
  return { order: created, project: project! };
}

describe("memory billing source", () => {
  it("seeds the three EUR prices and no GBP ones", async () => {
    const prices = await source.listPrices();
    expect(prices.map((p) => [p.packageCode, p.currency, p.amountMinor, p.active])).toEqual([
      ["basic", "EUR", 490, true],
      ["smart", "EUR", 990, true],
      ["complete", "EUR", 2490, true],
    ]);
  });

  it("sets a price and records who did", async () => {
    await source.setPrice({ packageCode: "basic", currency: "GBP", amountMinor: 450, active: true, updatedBy: "a@x" });
    const gbp = (await source.listPrices()).find((p) => p.currency === "GBP");
    expect(gbp).toMatchObject({ packageCode: "basic", amountMinor: 450, updatedBy: "a@x" });
  });

  it("creates a pending order", async () => {
    const created = await source.createOrder(order());
    expect(created).toMatchObject({ status: "pending", refundedMinor: 0, stripeSessionId: null });
    expect(await source.getOrderForUser(BEN, created.id)).toBeNull();
    expect(await source.getOrderForUser(ANNA, created.id)).toEqual(created);
  });

  it("fulfils an order once, with one payment and the package's rights", async () => {
    const { order: o, project } = await paid({ packageCode: "smart", amountMinor: 990 });
    expect(project).toMatchObject({ designsTotal: 3, designsUsed: 0, roomsTotal: 1, budgetBreakdown: true, homeList: false, status: "active" });
    expect(
      await source.fulfilOrder({ orderId: o.id, sessionId: `cs-${o.id}`, paymentIntent: "pi", amountMinor: 990, currency: "EUR" }),
    ).toBe("already");
    expect(state.payments.filter((p) => p.orderId === o.id)).toHaveLength(1);
    expect((await source.getOrder(o.id))?.status).toBe("paid");
  });

  it("unlocks the preview the order names, in Raum 1 for a German order", async () => {
    const { project } = await paid({ designId: "d1", locale: "de" });
    expect(project.designsUsed).toBe(1);
    expect(project.rooms).toEqual([{ room: "Raum 1", chosenDesignId: "d1" }]);
    expect(state.designs.get("d1")).toMatchObject({ projectId: project.id, room: "Raum 1", preview: false });
  });

  it("names the first room in the customer's language, not the currency's", async () => {
    const { project } = await paid({ designId: "d1", locale: "en" });
    expect(project.rooms).toEqual([{ room: "Room 1", chosenDesignId: "d1" }]);
  });

  it("fails an order Stripe charged differently, keeping the payment intent", async () => {
    const created = await source.createOrder(order());
    await source.setOrderSession(created.id, "cs_x");
    expect(
      await source.fulfilOrder({ orderId: created.id, sessionId: "cs_x", paymentIntent: "pi_x", amountMinor: 400, currency: "EUR" }),
    ).toBe("mismatch");
    expect(await source.getOrder(created.id)).toMatchObject({ status: "failed", stripePaymentIntent: "pi_x" });
    expect(await source.listProjects(ANNA)).toEqual([]);
  });

  it("knows no order for a foreign session, and fulfils an expired one", async () => {
    const created = await source.createOrder(order());
    await source.setOrderSession(created.id, "cs_y");
    expect(
      await source.fulfilOrder({ orderId: created.id, sessionId: "cs_other", paymentIntent: null, amountMinor: 490, currency: "EUR" }),
    ).toBe("missing");
    expect(await source.markOrder(created.id, "expired")).toBe(true);
    expect(await source.markOrder(created.id, "failed")).toBe(false);
    expect(
      await source.fulfilOrder({ orderId: created.id, sessionId: "cs_y", paymentIntent: "pi_y", amountMinor: 490, currency: "EUR" }),
    ).toBe("fulfilled");
  });

  it("attaches designs within the rooms and designs left", async () => {
    const { project } = await paid({ packageCode: "smart", amountMinor: 990 });
    expect(await source.checkProject(ANNA, project.id, "Living room")).toBe("ok");
    expect(await source.checkProject(BEN, project.id, "Living room")).toBe("unavailable");
    expect(await source.attachDesign(project.id, ANNA, "d9", "Living room")).toBe("no-design");
    expect(await source.attachDesign(project.id, ANNA, "d1", "  Living room ")).toBe("ok");
    expect(await source.attachDesign(project.id, ANNA, "d1", "Living room")).toBe("no-design");
    expect(await source.attachDesign(project.id, ANNA, "d2", "Bedroom")).toBe("rooms");
    expect(await source.checkProject(ANNA, project.id, "Bedroom")).toBe("rooms");
    expect(await source.attachDesign(project.id, ANNA, "d2", "Living room")).toBe("ok");
    expect(await source.attachDesign(project.id, ANNA, "d3", "Living room")).toBe("ok");
    expect(await source.attachDesign(project.id, ANNA, "d4", "Living room")).toBe("used-up");
    const after = await source.getProject(ANNA, project.id);
    expect(after?.rooms).toEqual([{ room: "Living room", chosenDesignId: "d3" }]);
    expect((await source.getProjectForDesign("d2"))?.id).toBe(project.id);
    expect(await source.getProjectForDesign("d4")).toBeNull();
  });

  it("lets the customer choose a room's design among the room's own", async () => {
    const { project } = await paid({ packageCode: "smart", amountMinor: 990 });
    await source.attachDesign(project.id, ANNA, "d1", "Hall");
    await source.attachDesign(project.id, ANNA, "d2", "Hall");
    expect(await source.chooseDesign(ANNA, project.id, "Hall", "d1")).toBe(true);
    expect((await source.getProject(ANNA, project.id))?.rooms).toEqual([{ room: "Hall", chosenDesignId: "d1" }]);
    expect(await source.chooseDesign(ANNA, project.id, "Hall", "d3")).toBe(false);
    expect(await source.chooseDesign(BEN, project.id, "Hall", "d1")).toBe(false);
  });

  it("records partial and full refunds", async () => {
    const { order: o, project } = await paid({ packageCode: "smart", amountMinor: 990 });
    await source.attachDesign(project.id, ANNA, "d1", "Hall");
    expect(await source.recordRefund(o.id, 300)).toEqual({ result: "partially_refunded", previousMinor: 0 });
    expect(await source.getProject(ANNA, project.id)).toMatchObject({ designsTotal: 1, designsUsed: 1, status: "active" });
    expect(await source.recordRefund(o.id, 300)).toEqual({ result: "unchanged", previousMinor: 300 });
    expect(await source.recordRefund(o.id, 990)).toEqual({ result: "refunded", previousMinor: 300 });
    expect(await source.getOrder(o.id)).toMatchObject({ status: "refunded", refundedMinor: 990 });
    expect((await source.getProject(ANNA, project.id))?.status).toBe("revoked");
    expect(await source.checkProject(ANNA, project.id, "Hall")).toBe("unavailable");
    expect((await source.recordRefund("nope", 1)).result).toBe("missing");
  });

  it("refuses to record a refund for an order that was never paid", async () => {
    const created = await source.createOrder(order());
    await expect(source.recordRefund(created.id, 490)).rejects.toThrow();
  });

  it("revokes and restores a project for a dispute", async () => {
    const { order: o, project } = await paid();
    expect(await source.setProjectStatusForOrder(o.id, "revoked", false)).toBe(true);
    expect((await source.getProject(ANNA, project.id))?.status).toBe("revoked");
    expect(await source.setProjectStatusForOrder(o.id, "active", true)).toBe(true);
    await source.recordRefund(o.id, 490);
    expect(await source.setProjectStatusForOrder(o.id, "active", true)).toBe(false);
  });

  it("records each webhook event once", async () => {
    expect(await source.recordEvent("evt_1", "checkout.session.completed")).toBe("new");
    expect(await source.recordEvent("evt_1", "checkout.session.completed")).toBe("new");
    await source.markEventProcessed("evt_1");
    expect(await source.recordEvent("evt_1", "checkout.session.completed")).toBe("processed");
  });

  it("finds orders by payment intent and lists them newest first", async () => {
    const first = await paid();
    const second = await paid();
    expect((await source.findOrderByPaymentIntent(`pi-${first.order.id}`))?.id).toBe(first.order.id);
    expect(await source.findOrderByPaymentIntent("pi_none")).toBeNull();
    expect((await source.listOrders(ANNA)).map((o) => o.id)).toEqual([second.order.id, first.order.id]);
    expect((await source.listAllOrders({ limit: 1, before: null })).map((o) => o.id)).toEqual([second.order.id]);
  });

  it("tells whether a design is the user's own free preview", async () => {
    state.designs.set("full", { userId: ANNA, projectId: null, room: null, preview: false });
    const { project } = await paid();
    state.designs.set("inproject", { userId: ANNA, projectId: project.id, room: "Room 1", preview: true });
    expect(await source.isOwnPreview(ANNA, "d1")).toBe(true);
    expect(await source.isOwnPreview(ANNA, "d9")).toBe(false);
    expect(await source.isOwnPreview(ANNA, "full")).toBe(false);
    expect(await source.isOwnPreview(ANNA, "inproject")).toBe(false);
    expect(await source.isOwnPreview(ANNA, "missing")).toBe(false);
  });
});
