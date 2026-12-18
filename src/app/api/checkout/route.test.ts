// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSession, type Session } from "@/auth/session";
import { getBillingSource } from "@/billing/current-source";
import { getPaymentGateway } from "@/billing/current-gateway";
import { fakeGateway, type FakeGateway } from "@/billing/fake-gateway";
import { emptyBillingState, memoryBillingSource, type BillingState } from "@/billing/memory-source";
import type { BillingSource } from "@/billing/source";
import { POST } from "./route";

vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));
vi.mock("@/billing/current-source", () => ({ getBillingSource: vi.fn() }));
vi.mock("@/billing/current-gateway", () => ({ getPaymentGateway: vi.fn() }));

const SAM: Session = {
  userId: "11111111-1111-4111-8111-111111111111",
  email: "sam@example.com",
  emailConfirmed: true,
  name: "Sam",
};
const PREVIEW = "99999999-9999-4999-8999-999999999999";

let state: BillingState;
let source: BillingSource;
let gateway: FakeGateway;

beforeEach(() => {
  vi.stubEnv("LIVE_CATALOG_MARKETS", "DE");
  state = emptyBillingState();
  state.designs.set(PREVIEW, { userId: SAM.userId, projectId: null, room: null, preview: true });
  source = memoryBillingSource(state);
  gateway = fakeGateway();
  vi.mocked(getSession).mockResolvedValue(SAM);
  vi.mocked(getBillingSource).mockResolvedValue(source);
  vi.mocked(getPaymentGateway).mockReturnValue(gateway);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function req(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/checkout", {
    method: "POST",
    headers: { origin: "http://localhost", "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const valid = { package: "smart", market: "DE", consent: true, locale: "de" };

describe("POST /api/checkout", () => {
  it("creates a pending order at the stored price and returns Stripe's URL", async () => {
    const response = await POST(req(valid));
    expect(response.status).toBe(200);
    const { url } = await response.json();
    expect(url).toMatch(/^https:\/\/checkout\.stripe\.com\//);

    expect(state.orders).toHaveLength(1);
    const order = state.orders[0];
    expect(order).toMatchObject({
      userId: SAM.userId,
      customerEmail: "sam@example.com",
      packageCode: "smart",
      currency: "EUR",
      amountMinor: 990,
      status: "pending",
      consentVersion: "2026-12-17",
      designId: null,
      stripeSessionId: "cs_test_1",
    });
    expect(gateway.checkouts).toHaveLength(1);
    const checkout = gateway.checkouts[0];
    expect(checkout).toMatchObject({ orderId: order.id, amountMinor: 990, currency: "EUR", packageName: "Smart Shopping" });
    expect(checkout.successUrl).toMatch(new RegExp(`/de/account/orders/${order.id}\\?checkout=done$`));
    expect(checkout.cancelUrl).toMatch(/\/de\/pricing\?checkout=cancelled$/);
    const minutes = (checkout.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(30);
    expect(minutes).toBeLessThan(32);
  });

  it("keeps the language the customer ordered in, whatever the currency", async () => {
    await POST(req({ ...valid, locale: "en" }));
    expect(state.orders[0]).toMatchObject({ currency: "EUR", locale: "en" });
  });

  it("charges the price from the table after the admin changes it", async () => {
    await source.setPrice({ packageCode: "smart", currency: "EUR", amountMinor: 1290, active: true, updatedBy: SAM.userId });
    await POST(req(valid));
    expect(gateway.checkouts[0].amountMinor).toBe(1290);
  });

  it("rejects an amount or a currency sent by the browser", async () => {
    expect((await POST(req({ ...valid, amountMinor: 1 }))).status).toBe(400);
    expect((await POST(req({ ...valid, currency: "GBP" }))).status).toBe(400);
    expect(gateway.checkouts).toHaveLength(0);
  });

  it("requires the consent box", async () => {
    expect((await POST(req({ ...valid, consent: false }))).status).toBe(400);
    expect((await POST(req({ package: "smart", market: "DE", locale: "de" }))).status).toBe(400);
  });

  it("unlocks the user's own preview", async () => {
    const response = await POST(req({ ...valid, designId: PREVIEW }));
    expect(response.status).toBe(200);
    expect(state.orders[0].designId).toBe(PREVIEW);
  });

  it("answers 404 for a design that is not the user's free preview", async () => {
    state.designs.set("88888888-8888-4888-8888-888888888888", { userId: "someone-else", projectId: null, room: null, preview: true });
    expect((await POST(req({ ...valid, designId: "88888888-8888-4888-8888-888888888888" }))).status).toBe(404);
    expect((await POST(req({ ...valid, designId: "77777777-7777-4777-8777-777777777777" }))).status).toBe(404);
    state.designs.set(PREVIEW, { userId: SAM.userId, projectId: null, room: null, preview: false });
    expect((await POST(req({ ...valid, designId: PREVIEW }))).status).toBe(404);
    expect(state.orders).toHaveLength(0);
  });

  it("answers 409 when the package is not on sale in the market", async () => {
    vi.stubEnv("LIVE_CATALOG_MARKETS", "");
    const response = await POST(req(valid));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "not-on-sale" });
    expect((await POST(req({ ...valid, package: "basic" }))).status).toBe(200);
    // There are no GBP prices yet.
    expect((await POST(req({ ...valid, package: "basic", market: "GB" }))).status).toBe(409);
  });

  it("answers 401 when signed out or unconfirmed", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    expect((await POST(req(valid))).status).toBe(401);
    vi.mocked(getSession).mockResolvedValue({ ...SAM, emailConfirmed: false });
    expect((await POST(req(valid))).status).toBe(401);
  });

  it("answers 403 to another origin", async () => {
    expect((await POST(req(valid, { origin: "https://evil.example" }))).status).toBe(403);
  });

  it("answers 503 while payments are off", async () => {
    vi.mocked(getBillingSource).mockResolvedValue(null);
    const response = await POST(req(valid));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "payments-off" });
  });

  it("answers 502 when Stripe cannot be reached, and closes the order as expired", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    gateway.failWith = new Error("network");
    const response = await POST(req(valid));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "checkout-unavailable" });
    // No session was opened, so no expiry event will ever come for it.
    expect(state.orders[0].status).toBe("expired");
  });
});
