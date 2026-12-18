// @vitest-environment node
import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getBillingSource } from "@/billing/current-source";
import { emptyBillingState, memoryBillingSource, type BillingState } from "@/billing/memory-source";
import type { BillingSource } from "@/billing/source";
import { POST } from "./route";

vi.mock("@/billing/current-source", () => ({ getBillingSource: vi.fn() }));

const SECRET = "whsec_route_test";
let state: BillingState;
let source: BillingSource;

beforeEach(() => {
  vi.stubEnv("PAYMENTS_ENABLED", "1");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_route");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("RESEND_API_KEY", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  state = emptyBillingState();
  source = memoryBillingSource(state);
  vi.mocked(getBillingSource).mockResolvedValue(source);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const body = JSON.stringify({ id: "evt_1", object: "event", type: "customer.created", data: { object: { id: "cus_1" } } });

function request(payload: string, signature: string | null) {
  return new Request("https://roomlinq.com/api/stripe/webhook", {
    method: "POST",
    headers: signature ? { "stripe-signature": signature } : {},
    body: payload,
  });
}

describe("POST /api/stripe/webhook", () => {
  it("answers 200 to a correctly signed event and records it", async () => {
    const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: SECRET });
    const response = await POST(request(body, signature));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true });
    expect(state.events.get("evt_1")?.processed).toBe(true);
  });

  it("answers 400 to a bad signature and writes nothing", async () => {
    const recordEvent = vi.spyOn(source, "recordEvent");
    const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: "whsec_other" });
    const response = await POST(request(body, signature));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "bad-signature" });
    expect(recordEvent).not.toHaveBeenCalled();
    expect((await POST(request(body, null))).status).toBe(400);
  });

  it("answers 503 while payments are off", async () => {
    vi.mocked(getBillingSource).mockResolvedValue(null);
    const response = await POST(request(body, "t=1,v1=x"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "payments-off" });
  });

  it("answers 500 when handling fails, so Stripe retries", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const refund = JSON.stringify({
      id: "evt_2",
      object: "event",
      type: "charge.refunded",
      data: { object: { payment_intent: "pi_unknown", amount_refunded: 100 } },
    });
    const signature = Stripe.webhooks.generateTestHeaderString({ payload: refund, secret: SECRET });
    const response = await POST(request(refund, signature));
    expect(response.status).toBe(500);
  });
});
