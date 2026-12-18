// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSession, type Session } from "@/auth/session";
import { getPaymentGateway } from "@/billing/current-gateway";
import { getBillingSource } from "@/billing/current-source";
import { fakeGateway, type FakeGateway } from "@/billing/fake-gateway";
import { type BillingState, emptyBillingState, memoryBillingSource } from "@/billing/memory-source";
import type { BillingSource, Order } from "@/billing/source";
import { POST as refund } from "./orders/[id]/refund/route";
import { POST as prices } from "./prices/route";

vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/auth/admin", () => ({ isAdmin: (s: Session | null) => s?.email === "owner@example.com" }));
vi.mock("@/billing/current-source", () => ({ getBillingSource: vi.fn() }));
vi.mock("@/billing/current-gateway", () => ({ getPaymentGateway: vi.fn() }));

const OWNER: Session = { userId: "owner", email: "owner@example.com", emailConfirmed: true, name: "Olga" };
const SAM: Session = { userId: "11111111-1111-4111-8111-111111111111", email: "sam@example.com", emailConfirmed: true, name: "Sam" };

let state: BillingState;
let source: BillingSource;
let gateway: FakeGateway;

beforeEach(() => {
  state = emptyBillingState();
  source = memoryBillingSource(state);
  gateway = fakeGateway();
  vi.mocked(getSession).mockResolvedValue(OWNER);
  vi.mocked(getBillingSource).mockResolvedValue(source);
  vi.mocked(getPaymentGateway).mockReturnValue(gateway);
});
afterEach(() => vi.restoreAllMocks());

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { origin: "http://localhost", "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

async function anOrder(patch: Partial<Order> = {}): Promise<Order> {
  const order = await source.createOrder({
    userId: SAM.userId,
    customerEmail: SAM.email,
    packageCode: "smart",
    currency: "EUR",
    locale: "en",
    amountMinor: 990,
    designId: null,
    consentAt: "2026-12-17T10:00:00.000Z",
    consentVersion: "2026-12-17",
  });
  const stored = state.orders.find((o) => o.id === order.id)!;
  Object.assign(stored, patch);
  return stored;
}

const refundOf = (id: string, headers: Record<string, string> = {}) =>
  refund(post(`/api/admin/orders/${id}/refund`, {}, headers), { params: Promise.resolve({ id }) });

describe("POST /api/admin/prices", () => {
  const body = { package: "smart", currency: "EUR", amountMinor: 990, active: true };

  it("is the 404 for anyone who is not an administrator", async () => {
    vi.mocked(getSession).mockResolvedValue(SAM);
    expect((await prices(post("/api/admin/prices", body))).status).toBe(404);
    vi.mocked(getSession).mockResolvedValue(null);
    expect((await prices(post("/api/admin/prices", body))).status).toBe(404);
  });

  it("refuses a request from another site", async () => {
    expect((await prices(post("/api/admin/prices", body, { origin: "https://evil.example" }))).status).toBe(403);
  });

  it("answers 503 while payments are off", async () => {
    vi.mocked(getBillingSource).mockResolvedValue(null);
    const response = await prices(post("/api/admin/prices", body));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "payments-off" });
  });

  it.each([49, 100001, 9.9, "990"])("refuses an amount of %s", async (amountMinor) => {
    const response = await prices(post("/api/admin/prices", { ...body, amountMinor }));
    expect(response.status).toBe(400);
  });

  it("refuses an unknown package or currency", async () => {
    expect((await prices(post("/api/admin/prices", { ...body, package: "gold" }))).status).toBe(400);
    expect((await prices(post("/api/admin/prices", { ...body, currency: "USD" }))).status).toBe(400);
  });

  it("saves the price with who changed it", async () => {
    const response = await prices(post("/api/admin/prices", { ...body, amountMinor: 1290, active: false }));
    expect(response.status).toBe(200);
    expect(state.prices.find((p) => p.packageCode === "smart" && p.currency === "EUR")).toMatchObject({
      amountMinor: 1290,
      active: false,
      updatedBy: "owner@example.com",
    });
  });
});

describe("POST /api/admin/orders/[id]/refund", () => {
  it("is the 404 for anyone who is not an administrator", async () => {
    const order = await anOrder({ status: "paid", stripePaymentIntent: "pi_1" });
    vi.mocked(getSession).mockResolvedValue(SAM);
    expect((await refundOf(order.id)).status).toBe(404);
    expect(gateway.refunds).toEqual([]);
  });

  it("refuses a request from another site", async () => {
    const order = await anOrder({ status: "paid", stripePaymentIntent: "pi_1" });
    expect((await refundOf(order.id, { origin: "https://evil.example" })).status).toBe(403);
  });

  it("is the 404 for an order that does not exist", async () => {
    expect((await refundOf("22222222-2222-4222-8222-222222222222")).status).toBe(404);
    expect((await refundOf("nope")).status).toBe(404);
  });

  it("refuses a pending order with 409", async () => {
    const order = await anOrder();
    const response = await refundOf(order.id);
    expect(response.status).toBe(409);
    expect(gateway.refunds).toEqual([]);
  });

  it("refuses an order that is already refunded", async () => {
    const order = await anOrder({ status: "refunded", stripePaymentIntent: "pi_1" });
    expect((await refundOf(order.id)).status).toBe(409);
  });

  it("requests the refund of a paid order once, keyed by the order", async () => {
    const order = await anOrder({ status: "paid", stripePaymentIntent: "pi_1" });
    const response = await refundOf(order.id);
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ status: "requested" });
    expect(gateway.refunds).toEqual([{ paymentIntent: "pi_1", idempotencyKey: `refund-${order.id}` }]);
  });

  it("refunds a failed order that was charged", async () => {
    const order = await anOrder({ status: "failed", stripePaymentIntent: "pi_2" });
    expect((await refundOf(order.id)).status).toBe(202);
    expect(gateway.refunds).toEqual([{ paymentIntent: "pi_2", idempotencyKey: `refund-${order.id}` }]);
  });

  it("refuses a failed order that was never charged", async () => {
    const order = await anOrder({ status: "failed" });
    expect((await refundOf(order.id)).status).toBe(409);
  });

  it("answers 502, without the provider's words, when Stripe refuses", async () => {
    const order = await anOrder({ status: "paid", stripePaymentIntent: "pi_1" });
    gateway.failWith = new Error("sk_test_secret leaked in message");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await refundOf(order.id);
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("sk_test");
  });
});
