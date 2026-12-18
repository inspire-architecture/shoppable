// @vitest-environment node
import Stripe from "stripe";
import { describe, expect, it } from "vitest";
import type { PaymentsEnv } from "./config";
import { InvalidSignature, type CheckoutInput } from "./gateway";
import { fakeGateway } from "./fake-gateway";
import { stripeGateway } from "./stripe-gateway";

const SECRET = "whsec_test_secret";
const env: PaymentsEnv = { stripeKey: "sk_test_abc", webhookSecret: SECRET, automaticTax: false, live: false };

type Captured = { url: string; method: string; headers: Record<string, string>; body: string };

function capturingFetch(reply: unknown) {
  const calls: Captured[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers as HeadersInit).forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    calls.push({ url: String(input), method: String(init?.method), headers, body: String(init?.body ?? "") });
    return new Response(JSON.stringify(reply), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { calls, fetchFn };
}

const input: CheckoutInput = {
  orderId: "ord_1",
  customerEmail: "a@example.com",
  packageName: "Smart Shopping",
  amountMinor: 990,
  currency: "EUR",
  successUrl: "https://roomlinq.com/en/orders/ord_1?paid=1",
  cancelUrl: "https://roomlinq.com/en/pricing",
  automaticTax: false,
  expiresAt: new Date("2026-12-17T12:00:00Z"),
};

function form(body: string): URLSearchParams {
  return new URLSearchParams(body);
}

describe("stripeGateway.createCheckoutSession", () => {
  it("sends a one-off, tax-inclusive payment for the order's own amount", async () => {
    const { calls, fetchFn } = capturingFetch({ id: "cs_1", object: "checkout.session", url: "https://checkout.stripe.com/c/cs_1" });
    const session = await stripeGateway(env, fetchFn).createCheckoutSession(input);

    expect(session).toEqual({ id: "cs_1", url: "https://checkout.stripe.com/c/cs_1" });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect(calls[0].method).toBe("POST");
    const body = form(calls[0].body);
    expect(body.get("mode")).toBe("payment");
    expect(body.get("line_items[0][price_data][unit_amount]")).toBe("990");
    expect(body.get("line_items[0][price_data][currency]")).toBe("eur");
    expect(body.get("line_items[0][price_data][tax_behavior]")).toBe("inclusive");
    expect(body.get("line_items[0][price_data][product_data][name]")).toBe("Smart Shopping");
    expect(body.get("line_items[0][quantity]")).toBe("1");
    expect(body.get("client_reference_id")).toBe("ord_1");
    expect(body.get("metadata[order_id]")).toBe("ord_1");
    expect(body.get("customer_email")).toBe("a@example.com");
    expect(body.get("success_url")).toBe(input.successUrl);
    expect(body.get("cancel_url")).toBe(input.cancelUrl);
    expect(body.get("expires_at")).toBe(String(Date.parse("2026-12-17T12:00:00Z") / 1000));
    expect(body.has("automatic_tax[enabled]")).toBe(false);
    expect(calls[0].headers["idempotency-key"]).toBe("checkout-ord_1");
    expect(calls[0].headers.authorization).toBe("Bearer sk_test_abc");
  });

  it("asks Stripe to calculate tax only when asked", async () => {
    const { calls, fetchFn } = capturingFetch({ id: "cs_2", object: "checkout.session", url: "https://checkout.stripe.com/c/cs_2" });
    await stripeGateway(env, fetchFn).createCheckoutSession({ ...input, automaticTax: true });
    expect(form(calls[0].body).get("automatic_tax[enabled]")).toBe("true");
  });

  it("refuses a session that comes back without a URL", async () => {
    const { fetchFn } = capturingFetch({ id: "cs_3", object: "checkout.session", url: null });
    await expect(stripeGateway(env, fetchFn).createCheckoutSession(input)).rejects.toThrow();
  });
});

describe("stripeGateway.createRefund", () => {
  it("refunds the payment intent with the caller's idempotency key", async () => {
    const { calls, fetchFn } = capturingFetch({ id: "re_1", object: "refund" });
    await stripeGateway(env, fetchFn).createRefund({ paymentIntent: "pi_1", idempotencyKey: "refund-ord_1" });
    expect(calls[0].url).toBe("https://api.stripe.com/v1/refunds");
    expect(form(calls[0].body).get("payment_intent")).toBe("pi_1");
    expect(calls[0].headers["idempotency-key"]).toBe("refund-ord_1");
  });
});

function stripeEvent(type: string, object: Record<string, unknown>, id = "evt_1") {
  return JSON.stringify({ id, object: "event", type, data: { object } });
}

function signed(payload: string, secret = SECRET) {
  return Stripe.webhooks.generateTestHeaderString({ payload, secret });
}

const session = {
  id: "cs_1",
  object: "checkout.session",
  client_reference_id: "ord_1",
  metadata: { order_id: "ord_1" },
  payment_intent: "pi_1",
  payment_status: "paid",
  amount_total: 990,
  currency: "eur",
};

describe("stripeGateway.verifyEvent", () => {
  const gateway = stripeGateway(env, capturingFetch({}).fetchFn);

  it("accepts a correctly signed payload", async () => {
    const payload = stripeEvent("checkout.session.completed", session);
    await expect(gateway.verifyEvent(payload, signed(payload))).resolves.toMatchObject({ id: "evt_1" });
  });

  it("rejects a wrong secret, a missing header and a changed body", async () => {
    const payload = stripeEvent("checkout.session.completed", session);
    await expect(gateway.verifyEvent(payload, signed(payload, "whsec_other"))).rejects.toBeInstanceOf(InvalidSignature);
    await expect(gateway.verifyEvent(payload, null)).rejects.toBeInstanceOf(InvalidSignature);
    const header = signed(payload);
    await expect(gateway.verifyEvent(payload.replace("990", "1"), header)).rejects.toBeInstanceOf(InvalidSignature);
  });

  async function verify(type: string, object: Record<string, unknown>) {
    const payload = stripeEvent(type, object);
    return gateway.verifyEvent(payload, signed(payload));
  }

  it("maps a completed checkout", async () => {
    await expect(verify("checkout.session.completed", session)).resolves.toEqual({
      id: "evt_1",
      type: "checkout.completed",
      orderId: "ord_1",
      sessionId: "cs_1",
      paymentIntent: "pi_1",
      paid: true,
      amountMinor: 990,
      currency: "EUR",
    });
  });

  it("marks an unpaid completed checkout as not paid", async () => {
    await expect(
      verify("checkout.session.completed", { ...session, payment_status: "unpaid", payment_intent: null }),
    ).resolves.toMatchObject({ type: "checkout.completed", paid: false, paymentIntent: null });
  });

  it("reads the order id from the metadata, or null when it is missing", async () => {
    await expect(
      verify("checkout.session.completed", { ...session, metadata: {}, client_reference_id: null }),
    ).resolves.toMatchObject({ orderId: null });
  });

  it("maps a delayed payment that succeeded", async () => {
    await expect(verify("checkout.session.async_payment_succeeded", session)).resolves.toMatchObject({
      type: "checkout.async_succeeded",
      orderId: "ord_1",
      sessionId: "cs_1",
      paid: true,
      amountMinor: 990,
      currency: "EUR",
    });
  });

  it("maps an expired session and a delayed payment that failed", async () => {
    await expect(verify("checkout.session.expired", { ...session, payment_status: "unpaid" })).resolves.toEqual({
      id: "evt_1",
      type: "checkout.expired",
      orderId: "ord_1",
      sessionId: "cs_1",
    });
    await expect(verify("checkout.session.async_payment_failed", session)).resolves.toEqual({
      id: "evt_1",
      type: "checkout.async_failed",
      orderId: "ord_1",
      sessionId: "cs_1",
    });
  });

  it("maps a refunded charge", async () => {
    await expect(
      verify("charge.refunded", { id: "ch_1", object: "charge", payment_intent: "pi_1", amount_refunded: 490 }),
    ).resolves.toEqual({ id: "evt_1", type: "charge.refunded", paymentIntent: "pi_1", amountRefundedMinor: 490 });
  });

  it("maps a dispute opening and closing", async () => {
    await expect(
      verify("charge.dispute.created", { id: "dp_1", object: "dispute", payment_intent: "pi_1", status: "needs_response" }),
    ).resolves.toEqual({ id: "evt_1", type: "dispute.created", paymentIntent: "pi_1" });
    await expect(
      verify("charge.dispute.closed", { id: "dp_1", object: "dispute", payment_intent: "pi_1", status: "won" }),
    ).resolves.toEqual({ id: "evt_1", type: "dispute.closed", paymentIntent: "pi_1", won: true });
    await expect(
      verify("charge.dispute.closed", { id: "dp_1", object: "dispute", payment_intent: "pi_1", status: "lost" }),
    ).resolves.toMatchObject({ won: false });
  });

  it("ignores any other type", async () => {
    await expect(verify("customer.created", { id: "cus_1", object: "customer" })).resolves.toEqual({
      id: "evt_1",
      type: "ignored",
      stripeType: "customer.created",
    });
  });

  it("ignores a known type whose object has an unexpected shape", async () => {
    await expect(verify("charge.refunded", { id: "ch_1", object: "charge" })).resolves.toEqual({
      id: "evt_1",
      type: "ignored",
      stripeType: "charge.refunded",
    });
  });
});

describe("fakeGateway", () => {
  it("records calls and signs events its own verifyEvent accepts", async () => {
    const gateway = fakeGateway();
    const created = await gateway.createCheckoutSession(input);
    await gateway.createRefund({ paymentIntent: "pi_1", idempotencyKey: "refund-ord_1" });
    expect(created.url).toMatch(/^https:\/\//);
    expect(gateway.checkouts).toEqual([input]);
    expect(gateway.refunds).toEqual([{ paymentIntent: "pi_1", idempotencyKey: "refund-ord_1" }]);

    const { body, signature } = gateway.event(stripeEvent("charge.refunded", { payment_intent: "pi_1", amount_refunded: 990 }));
    await expect(gateway.verifyEvent(body, signature)).resolves.toMatchObject({ type: "charge.refunded" });
    await expect(gateway.verifyEvent(body, "t=1,v1=bad")).rejects.toBeInstanceOf(InvalidSignature);
  });
});
