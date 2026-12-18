// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryMailer, type Mailer } from "@/email/mailer";
import type { BillingEvent } from "./gateway";
import { emptyBillingState, memoryBillingSource, type BillingState } from "./memory-source";
import type { BillingSource, Order } from "./source";
import { handleBillingEvent } from "./webhook";

const USER = "11111111-1111-4111-8111-111111111111";
const SITE = "https://roomlinq.com";

let state: BillingState;
let source: BillingSource;
let mailer: ReturnType<typeof memoryMailer>;
let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  state = emptyBillingState();
  source = memoryBillingSource(state);
  mailer = memoryMailer();
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

async function pendingOrder(amountMinor = 990, sessionId = "cs_1", locale: "en" | "de" = "de"): Promise<Order> {
  const order = await source.createOrder({
    userId: USER,
    customerEmail: "sam@example.com",
    packageCode: "smart",
    currency: "EUR",
    locale,
    amountMinor,
    designId: null,
    consentAt: "2026-12-17T10:00:00.000Z",
    consentVersion: "2026-12-17",
  });
  await source.setOrderSession(order.id, sessionId);
  return order;
}

type Completed = Extract<BillingEvent, { type: "checkout.completed" }>;

function completed(order: Order, extra: Partial<Completed> = {}): Completed {
  return {
    id: "evt_completed",
    type: "checkout.completed",
    orderId: order.id,
    sessionId: "cs_1",
    paymentIntent: "pi_1",
    paid: true,
    amountMinor: order.amountMinor,
    currency: "EUR",
    ...extra,
  };
}

const handle = (event: BillingEvent, deps: { mailer?: Mailer } = {}) =>
  handleBillingEvent(event, { source, mailer: deps.mailer ?? mailer, siteUrl: SITE });

describe("handleBillingEvent: checkout", () => {
  it("fulfils a paid checkout once: one project, one payment, one email", async () => {
    const order = await pendingOrder();
    await handle(completed(order));

    expect((await source.getOrder(order.id))?.status).toBe("paid");
    expect((await source.getOrder(order.id))?.stripePaymentIntent).toBe("pi_1");
    expect(state.projects).toHaveLength(1);
    expect(state.payments).toHaveLength(1);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].to).toBe("sam@example.com");
    expect(mailer.sent[0].subject).toBe("Ihr Smart Shopping ist bereit");
    expect(mailer.sent[0].text).toContain(`${SITE}/de/account/orders/${order.id}`);
    expect(state.events.get("evt_completed")?.processed).toBe(true);
  });

  it("writes the email in the language the customer ordered in, not the currency's", async () => {
    const order = await pendingOrder(990, "cs_1", "en");
    await handle(completed(order));

    expect(mailer.sent[0].subject).toBe("Your Smart Shopping is ready");
    expect(mailer.sent[0].text).toContain(`${SITE}/en/account/orders/${order.id}`);
  });

  it("handles the same event delivered twice only once", async () => {
    const order = await pendingOrder();
    await handle(completed(order));
    await handle(completed(order));
    expect(state.projects).toHaveLength(1);
    expect(mailer.sent).toHaveLength(1);
  });

  it("does not fulfil twice when completed and async_succeeded both arrive", async () => {
    const order = await pendingOrder();
    await handle(completed(order));
    await handle({ ...completed(order), id: "evt_async", type: "checkout.async_succeeded" as const });
    expect(state.projects).toHaveLength(1);
    expect(mailer.sent).toHaveLength(1);
  });

  it("fulfils a payment that succeeds after the session expired", async () => {
    const order = await pendingOrder();
    await handle({ id: "evt_expired", type: "checkout.expired", orderId: order.id, sessionId: "cs_1" });
    expect((await source.getOrder(order.id))?.status).toBe("expired");
    await handle({ ...completed(order), id: "evt_async", type: "checkout.async_succeeded" as const });
    expect((await source.getOrder(order.id))?.status).toBe("paid");
    expect(state.projects).toHaveLength(1);
  });

  it("leaves an unpaid completed checkout pending", async () => {
    const order = await pendingOrder();
    await handle(completed(order, { paid: false, paymentIntent: null }));
    expect((await source.getOrder(order.id))?.status).toBe("pending");
    expect(state.projects).toHaveLength(0);
    expect(mailer.sent).toHaveLength(0);
    expect(state.events.get("evt_completed")?.processed).toBe(true);
  });

  it("fails an order whose payment does not match, with no project and no email", async () => {
    const order = await pendingOrder();
    await handle(completed(order, { amountMinor: 100 }));
    expect((await source.getOrder(order.id))?.status).toBe("failed");
    expect(state.projects).toHaveLength(0);
    expect(mailer.sent).toHaveLength(0);
    expect(errors).toHaveBeenCalled();
  });

  it("fulfils at the order's stored amount after the admin changed the price", async () => {
    const order = await pendingOrder(990);
    await source.setPrice({ packageCode: "smart", currency: "EUR", amountMinor: 1490, active: true, updatedBy: USER });
    await handle(completed(order));
    expect((await source.getOrder(order.id))?.status).toBe("paid");
    expect(state.payments[0].amountMinor).toBe(990);
  });

  it("marks an expired and a failed delayed payment", async () => {
    const one = await pendingOrder(990, "cs_1");
    const two = await pendingOrder(990, "cs_2");
    await handle({ id: "evt_a", type: "checkout.expired", orderId: one.id, sessionId: "cs_1" });
    await handle({ id: "evt_b", type: "checkout.async_failed", orderId: two.id, sessionId: "cs_2" });
    expect((await source.getOrder(one.id))?.status).toBe("expired");
    expect((await source.getOrder(two.id))?.status).toBe("failed");
  });

  it("keeps the order paid and the event processed when the email fails", async () => {
    const order = await pendingOrder();
    const broken: Mailer = { send: async () => Promise.reject(new Error("down")) };
    await handle(completed(order), { mailer: broken });
    expect((await source.getOrder(order.id))?.status).toBe("paid");
    expect(state.events.get("evt_completed")?.processed).toBe(true);
  });
});

describe("handleBillingEvent: refunds and disputes", () => {
  async function paidOrder(): Promise<Order> {
    const order = await pendingOrder();
    await handle(completed(order));
    mailer.sent.length = 0;
    return order;
  }

  it("records a partial refund and ends the unused rights", async () => {
    const order = await paidOrder();
    await handle({ id: "evt_r1", type: "charge.refunded", paymentIntent: "pi_1", amountRefundedMinor: 300 });
    expect((await source.getOrder(order.id))?.status).toBe("partially_refunded");
    expect(state.projects[0].designsTotal).toBe(state.projects[0].designsUsed);
    expect(mailer.sent).toHaveLength(1);
  });

  it("revokes the project on a full refund", async () => {
    const order = await paidOrder();
    await handle({ id: "evt_r1", type: "charge.refunded", paymentIntent: "pi_1", amountRefundedMinor: 990 });
    expect((await source.getOrder(order.id))?.status).toBe("refunded");
    expect(state.projects[0].status).toBe("revoked");
    expect(mailer.sent).toHaveLength(1);
  });

  it("states the amount of this refund even when another refund was recorded after the order was read", async () => {
    const order = await paidOrder();
    const stale = await source.findOrderByPaymentIntent("pi_1");
    // Another refund event, processed at the same moment, records 3.00 first.
    await source.recordRefund(order.id, 300);
    const racing = { ...source, findOrderByPaymentIntent: async () => stale };
    await handleBillingEvent(
      { id: "evt_r2", type: "charge.refunded", paymentIntent: "pi_1", amountRefundedMinor: 990 },
      { source: racing, mailer, siteUrl: SITE },
    );
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].text).toContain("6,90");
    expect(mailer.sent[0].text).not.toContain("9,90");
  });

  it("sends nothing when the same refund total arrives again", async () => {
    await paidOrder();
    await handle({ id: "evt_r1", type: "charge.refunded", paymentIntent: "pi_1", amountRefundedMinor: 300 });
    await handle({ id: "evt_r2", type: "charge.refunded", paymentIntent: "pi_1", amountRefundedMinor: 300 });
    expect(mailer.sent).toHaveLength(1);
  });

  it("throws for a refund of an unknown payment, leaving the event to be retried", async () => {
    await expect(
      handle({ id: "evt_r1", type: "charge.refunded", paymentIntent: "pi_unknown", amountRefundedMinor: 300 }),
    ).rejects.toThrow();
    expect(state.events.get("evt_r1")?.processed).toBe(false);
  });

  it("revokes the project when a dispute opens and restores it when the dispute is won", async () => {
    await paidOrder();
    await handle({ id: "evt_d1", type: "dispute.created", paymentIntent: "pi_1" });
    expect(state.projects[0].status).toBe("revoked");
    await handle({ id: "evt_d2", type: "dispute.closed", paymentIntent: "pi_1", won: true });
    expect(state.projects[0].status).toBe("active");
  });

  it("keeps the project revoked when the dispute is lost", async () => {
    await paidOrder();
    await handle({ id: "evt_d1", type: "dispute.created", paymentIntent: "pi_1" });
    await handle({ id: "evt_d2", type: "dispute.closed", paymentIntent: "pi_1", won: false });
    expect(state.projects[0].status).toBe("revoked");
  });

  it("records an ignored event as processed", async () => {
    await handle({ id: "evt_x", type: "ignored", stripeType: "customer.created" });
    expect(state.events.get("evt_x")?.processed).toBe(true);
  });
});
