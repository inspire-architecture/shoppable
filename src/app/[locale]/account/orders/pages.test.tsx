import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireUser, type Session } from "@/auth/session";
import { getBillingSource } from "@/billing/current-source";
import { emptyBillingState, memoryBillingSource, type BillingState } from "@/billing/memory-source";
import type { BillingSource } from "@/billing/source";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import PricingPage from "../../pricing/page";
import OrderPage from "./[id]/page";
import OrdersPage from "./page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
/** The country the host's edge reports for the visitor, if any. */
let visitorCountry: string | null = null;
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers(visitorCountry === null ? {} : { "x-vercel-ip-country": visitorCountry })),
}));
vi.mock("@/auth/session", () => ({ requireUser: vi.fn(), getSession: vi.fn() }));
vi.mock("@/billing/current-source", () => ({ getBillingSource: vi.fn() }));

const SAM: Session = { userId: "11111111-1111-4111-8111-111111111111", email: "sam@example.com", emailConfirmed: true, name: "Sam" };
const t = getBillingCopy("en");

let state: BillingState;
let source: BillingSource;

beforeEach(() => {
  vi.unstubAllEnvs();
  visitorCountry = null;
  state = emptyBillingState();
  source = memoryBillingSource(state);
  vi.mocked(getBillingSource).mockReset().mockResolvedValue(source);
  vi.mocked(requireUser).mockReset().mockResolvedValue(SAM);
});

async function order(userId = SAM.userId) {
  const created = await source.createOrder({
    userId,
    customerEmail: "sam@example.com",
    packageCode: "smart",
    currency: "EUR",
    locale: "en",
    amountMinor: 990,
    designId: null,
    consentAt: "2026-12-17T10:00:00.000Z",
    consentVersion: "2026-12-17",
  });
  await source.setOrderSession(created.id, `cs_${created.id}`);
  return created;
}

const pricingProps = (query: Record<string, string> = {}, locale = "en") => ({
  params: Promise.resolve({ locale }),
  searchParams: Promise.resolve(query),
});
const orderProps = (id: string, query: Record<string, string> = {}) => ({
  params: Promise.resolve({ locale: "en", id }),
  searchParams: Promise.resolve(query),
});

describe("the billing pages while payments are off", () => {
  it("are not found", async () => {
    vi.mocked(getBillingSource).mockResolvedValue(null);
    await expect(PricingPage(pricingProps())).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(OrdersPage({ params: Promise.resolve({ locale: "en" }) })).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(OrderPage(orderProps("11111111-1111-4111-8111-111111111111"))).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("pricing page", () => {
  it("offers only Basic in Germany while the live catalogue is off there", async () => {
    vi.stubEnv("LIVE_CATALOG_MARKETS", "");
    render(await PricingPage(pricingProps({}, "de")));
    expect(screen.getByRole("radio", { name: /Basic/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Smart Shopping/ })).toBeNull();
  });

  it("offers all three in Germany with the live catalogue on", async () => {
    vi.stubEnv("LIVE_CATALOG_MARKETS", "DE");
    render(await PricingPage(pricingProps({ market: "DE" })));
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByText("€9.90")).toBeInTheDocument();
  });

  it("opens in the market of the visitor's country when the address names none", async () => {
    vi.stubEnv("LIVE_CATALOG_MARKETS", "DE");
    visitorCountry = "DE";
    render(await PricingPage(pricingProps({})));
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByText("€9.90")).toBeInTheDocument();
  });

  it("says nothing is on sale in a market without prices", async () => {
    render(await PricingPage(pricingProps({ market: "GB" })));
    expect(screen.getByText(t.pricing.noOffers)).toBeInTheDocument();
  });

  it("notes a cancelled checkout", async () => {
    render(await PricingPage(pricingProps({ checkout: "cancelled" })));
    expect(screen.getByText(t.pricing.cancelled)).toBeInTheDocument();
  });
});

describe("order pages", () => {
  it("shows a pending order as waiting for Stripe, with a refresh", async () => {
    const pending = await order();
    render(await OrderPage(orderProps(pending.id, { checkout: "done" })));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(t.orders.doneHeading);
    expect(screen.getAllByText("Waiting for Stripe to confirm the payment").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: t.orders.refresh })).toHaveAttribute("href", `/en/account/orders/${pending.id}`);
    expect(screen.queryByRole("link", { name: t.orders.openProject })).toBeNull();
  });

  it("links a paid order to its project", async () => {
    const paid = await order();
    await source.fulfilOrder({ orderId: paid.id, sessionId: `cs_${paid.id}`, paymentIntent: "pi_1", amountMinor: 990, currency: "EUR" });
    const project = (await source.listProjects(SAM.userId))[0];
    render(await OrderPage(orderProps(paid.id)));
    expect(screen.getByRole("link", { name: new RegExp(t.orders.openProject) })).toHaveAttribute(
      "href",
      `/en/account/projects/${project.id}`,
    );
  });

  it("does not show another user's order", async () => {
    const theirs = await order("22222222-2222-4222-8222-222222222222");
    await expect(OrderPage(orderProps(theirs.id))).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(OrderPage(orderProps("not-a-uuid"))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("lists the user's orders newest first, with the orders tab", async () => {
    const first = await order();
    const second = await order();
    render(await OrdersPage({ params: Promise.resolve({ locale: "en" }) }));
    const links = screen.getAllByRole("link", { name: t.orders.open });
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      `/en/account/orders/${second.id}`,
      `/en/account/orders/${first.id}`,
    ]);
    expect(screen.getByRole("link", { name: t.tabs.orders })).toHaveAttribute("aria-current", "page");
  });
});
