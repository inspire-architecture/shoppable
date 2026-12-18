import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { notFound, redirect } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { getAdminSource, isSampleData } from "@/admin/current-source";
import { devAdminSource } from "@/admin/dev-source";
import { formatCount, formatUsd } from "@/admin/money";
import { getOverview, getUsage } from "@/admin/queries";
import { parseRange } from "@/admin/range";
import type { AdminSource } from "@/admin/source";
import { getSession, type Session } from "@/auth/session";
import { paymentsEnabled } from "@/billing/config";
import { getBillingSource } from "@/billing/current-source";
import { emptyBillingState, memoryBillingSource } from "@/billing/memory-source";
import type { BillingSource, Order } from "@/billing/source";
import { adminCopy } from "@/i18n/dictionaries/admin";
import AdminLayout from "./layout";
import OrdersPage from "./orders/page";
import OverviewPage, { generateMetadata } from "./page";
import PricingPage from "./pricing/page";
import RevenuePage from "./revenue/page";
import TrafficPage from "./traffic/page";
import UsagePage from "./usage/page";
import UserPage from "./users/[id]/page";
import UsersPage from "./users/page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message === "NEXT_NOT_FOUND") {
      throw error;
    }
  },
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
  usePathname: () => "/en/admin",
  useRouter: () => ({ refresh: routerRefresh }),
}));
const routerRefresh = vi.fn();
vi.mock("@/billing/config", async (original) => ({
  ...(await original<typeof import("@/billing/config")>()),
  paymentsEnabled: vi.fn(() => false),
}));
vi.mock("@/billing/current-source", () => ({ getBillingSource: vi.fn(async () => null) }));
vi.mock("@/auth/session", () => ({ getSession: vi.fn() }));
// The real admin check, against a fixed list of administrators.
vi.mock("@/auth/env", () => ({
  readAuthEnv: () => ({ url: "https://x.supabase.co", anonKey: "anon", serviceRoleKey: "service", adminEmails: ["owner@example.com"] }),
  devFakeMode: () => null,
}));
vi.mock("@/admin/current-source", () => ({ getAdminSource: vi.fn(), isSampleData: vi.fn() }));

const t = adminCopy;
const NOW = new Date("2026-11-30T12:00:00.000Z");
const OWNER: Session = { userId: "owner", email: "owner@example.com", emailConfirmed: true, name: "Olga" };
const SAM: Session = { userId: "sam", email: "sam@example.com", emailConfirmed: true, name: "Sam" };
const UNCONFIRMED_OWNER: Session = { ...OWNER, emailConfirmed: false };

function props(query: Record<string, string> = {}) {
  return { params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve(query) };
}

let source: AdminSource;
let logged: MockInstance<typeof console.error>;

/** The made-up figures of the development data source, every method a spy. */
function spied(mode: "admin" | "admin-billing" = "admin"): AdminSource {
  delete (globalThis as { __devAdminData?: unknown }).__devAdminData;
  const made = devAdminSource(mode, NOW);
  for (const name of Object.keys(made) as (keyof AdminSource)[]) {
    vi.spyOn(made, name);
  }
  return made;
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  source = spied();
  vi.mocked(notFound).mockClear();
  vi.mocked(redirect).mockClear();
  vi.mocked(getSession).mockReset().mockResolvedValue(OWNER);
  vi.mocked(getAdminSource).mockReset().mockImplementation(() => source);
  vi.mocked(isSampleData).mockReset().mockReturnValue(false);
  vi.mocked(paymentsEnabled).mockReturnValue(false);
  vi.mocked(getBillingSource).mockReset().mockResolvedValue(null);
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  logged.mockRestore();
});

/** The tile with a label, among the tiles at the top of a page. */
function tile(label: string): HTMLElement {
  const tiles = document.querySelector(".admin-tiles") as HTMLElement;
  return within(tiles).getByText(label, { selector: ".t-label" }).closest("[data-tile]") as HTMLElement;
}

const USER_ID = "00000000-0000-4000-8001-000000000002";
const pages: [string, () => Promise<unknown>][] = [
  ["the layout", () => AdminLayout({ children: null })],
  ["/en/admin", () => OverviewPage(props())],
  ["/en/admin/traffic", () => TrafficPage(props())],
  ["/en/admin/usage", () => UsagePage(props())],
  ["/en/admin/revenue", () => RevenuePage(props())],
  ["/en/admin/orders", () => OrdersPage(props())],
  ["/en/admin/users", () => UsersPage(props())],
  ["/en/admin/users/<id>", () => UserPage({ params: Promise.resolve({ locale: "en", id: USER_ID }) })],
  ["/en/admin/pricing", () => PricingPage(props())],
];

function german(query: Record<string, string> = {}) {
  return { params: Promise.resolve({ locale: "de" }), searchParams: Promise.resolve(query) };
}

const germanPages: [string, string, () => Promise<unknown>][] = [
  ["/de/admin", "/en/admin", () => OverviewPage(german())],
  ["/de/admin/traffic?range=7", "/en/admin/traffic?range=7", () => TrafficPage(german({ range: "7" }))],
  ["/de/admin/usage", "/en/admin/usage", () => UsagePage(german())],
  ["/de/admin/revenue", "/en/admin/revenue", () => RevenuePage(german())],
  ["/de/admin/orders", "/en/admin/orders", () => OrdersPage(german())],
  ["/de/admin/users?page=2", "/en/admin/users?page=2", () => UsersPage(german({ page: "2" }))],
  [
    "/de/admin/users/<id>",
    `/en/admin/users/${USER_ID}`,
    () => UserPage({ params: Promise.resolve({ locale: "de", id: USER_ID }) }),
  ],
];

describe("the admin panel is in English only", () => {
  it.each(germanPages)("sends an administrator from %s to %s, before anything is read", async (_from, to, open) => {
    await expect(open()).rejects.toThrow(`NEXT_REDIRECT ${to}`);

    expect(redirect).toHaveBeenCalledWith(to);
    expect(notFound).not.toHaveBeenCalled();
    for (const method of Object.values(source)) {
      expect(method).not.toHaveBeenCalled();
    }
  });

  it.each(germanPages)("gives anyone else the 404 at %s, not a redirect", async (_from, _to, open) => {
    vi.mocked(getSession).mockResolvedValue(SAM);

    await expect(open()).rejects.toThrow("NEXT_NOT_FOUND");

    expect(redirect).not.toHaveBeenCalled();
  });
});

// Review Focus 3
describe("anyone who is not an administrator gets the 404, and no data is fetched", () => {
  const strangers: [string, Session | null][] = [
    ["a visitor who is not signed in", null],
    ["a signed-in user who is not an admin", SAM],
    ["an admin address that is not confirmed", UNCONFIRMED_OWNER],
  ];

  for (const [who, session] of strangers) {
    for (const [name, open] of pages) {
      it(`${name}, for ${who}`, async () => {
        vi.mocked(getSession).mockResolvedValue(session);

        await expect(open()).rejects.toThrow("NEXT_NOT_FOUND");

        // The 404 of the site, not a 403 and not a redirect to sign in.
        expect(notFound).toHaveBeenCalled();
        expect(getAdminSource).not.toHaveBeenCalled();
        for (const method of Object.values(source)) {
          expect(method).not.toHaveBeenCalled();
        }
      });
    }
  }

  it("gives away no title either", async () => {
    vi.mocked(getSession).mockResolvedValue(SAM);
    expect(await generateMetadata(props())).toEqual({});

    vi.mocked(getSession).mockResolvedValue(null);
    expect(await generateMetadata(props())).toEqual({});

    vi.mocked(getSession).mockResolvedValue(OWNER);
    expect(await generateMetadata(props())).toEqual({
      title: "Admin overview · Admin",
      robots: { index: false, follow: false },
    });
  });
});

describe("overview", () => {
  it("shows every tile with the figure of the period and of the period before", async () => {
    const range = parseRange({ range: "7" }, NOW);
    const figures = await getOverview(OWNER, range, { source });

    render(await OverviewPage(props({ range: "7" })));

    const visitors = tile(t.overview.tiles.visitors);
    expect(within(visitors).getByText(formatCount(figures.visitors.current))).toBeInTheDocument();
    expect(within(visitors).getByText(`${formatCount(figures.visitors.previous)} in the period before`)).toBeInTheDocument();
    expect(visitors.querySelector(".admin-tile-change")?.textContent).toMatch(/^(Up|Down) \d|^No change$/);

    for (const label of Object.values(t.overview.tiles)) {
      const each = tile(label);
      expect(each.querySelector("[data-value]")?.textContent).not.toBe("");
      expect(each.querySelector("[data-before]")?.textContent).toMatch(/in the period before$/);
    }
    const cost = tile(t.overview.tiles.cost);
    expect(within(cost).getByText(formatUsd(figures.costUsd.current))).toBeInTheDocument();
    expect(cost.textContent).toContain("US$");
  });

  it("keeps the period in the address of every link", async () => {
    render(await OverviewPage(props({ range: "90" })));

    expect(screen.getByRole("link", { name: "Traffic" })).toHaveAttribute("href", "/en/admin/traffic?range=90");
    expect(screen.getByRole("link", { name: "90 days" })).toHaveAttribute("aria-current", "true");
    for (const link of screen.getAllByRole("link", { name: t.overview.more })) {
      expect(link.getAttribute("href")).toMatch(/\?range=90$/);
    }
  });

  it("shows revenue and cost side by side, says why, and has no profit figure", async () => {
    source = spied("admin-billing");
    const { container } = render(await OverviewPage(props({ range: "30" })));

    const money = screen.getByRole("region", { name: t.overview.money });
    expect(within(money).getByText(t.overview.moneyNote)).toBeInTheDocument();
    const incoming = [...(money.querySelector('[data-money="in"]')?.children ?? [])].map((line) => line.textContent);
    expect(incoming.length).toBe(2);
    expect(incoming[0]).toMatch(/^€/);
    expect(incoming[1]).toMatch(/^£/);
    expect(money.querySelector('[data-money="out"]')?.textContent).toMatch(/^US\$/);
    expect(container.textContent).not.toMatch(/profit\b(?! figure)/i);
    expect(container.textContent).not.toMatch(/\bnet\b/i);
  });

  it("says that payments are not connected instead of showing a revenue of zero", async () => {
    render(await OverviewPage(props()));

    const revenue = tile(t.overview.tiles.revenue);
    expect(within(revenue).getByText("None")).toBeInTheDocument();
    expect(within(revenue).getByText(t.overview.paymentsNote)).toBeInTheDocument();
    expect(revenue.textContent).not.toMatch(/[£€]\s?0/);
  });

  it("marks the figures as sample data only when they are", async () => {
    const real = render(await OverviewPage(props()));
    expect(screen.queryByText(t.sample)).toBeNull();
    real.unmount();

    vi.mocked(isSampleData).mockReturnValue(true);
    render(await OverviewPage(props()));
    expect(screen.getByText(t.sample)).toBeInTheDocument();
  });

  it("shows a notice and no figures when the figures cannot be read", async () => {
    vi.mocked(source.dailyUsage).mockRejectedValue(new Error("connection to 10.0.0.5 refused for owner@example.com"));

    const { container } = render(await OverviewPage(props()));

    expect(screen.getByText(t.failed.title)).toBeInTheDocument();
    expect(container.querySelector("[data-tile]")).toBeNull();
    expect(container.textContent).not.toContain("10.0.0.5");
    expect(JSON.stringify(logged.mock.calls)).not.toContain("owner@example.com");
  });

  it("says that there is nothing to read from when the service-role key is not set", async () => {
    vi.mocked(getAdminSource).mockReturnValue(null);

    const { container } = render(await OverviewPage(props()));

    expect(screen.getByText(t.failed.notConfiguredTitle)).toBeInTheDocument();
    expect(container.querySelector("[data-tile]")).toBeNull();
  });
});

describe("traffic", () => {
  it("shows the chart with its table, the pages, the referrers and the countries by name", async () => {
    render(await TrafficPage(props({ range: "30" })));

    expect(screen.getByRole("img", { name: /^Visitors and page views by day, 1 Nov 2026 to 30 Nov 2026\./ })).toBeInTheDocument();
    expect(within(screen.getByRole("table", { name: t.traffic.chart })).getAllByRole("row")).toHaveLength(31);
    expect(within(screen.getByRole("table", { name: t.traffic.pages })).getByText("/en/explore")).toBeInTheDocument();
    expect(within(screen.getByRole("table", { name: t.traffic.referrers })).getByText("search.example")).toBeInTheDocument();
    const countries = screen.getByRole("table", { name: t.traffic.countries });
    expect(within(countries).getByText("United Kingdom")).toBeInTheDocument();
    expect(within(countries).getByText("Germany")).toBeInTheDocument();
    expect(within(countries).getByText(t.traffic.unknownCountry)).toBeInTheDocument();
  });
});

describe("usage and cost", () => {
  it("labels costs as US dollars and says “price not set” for a model without a price", async () => {
    const range = parseRange({ range: "90" }, NOW);
    const figures = await getUsage(OWNER, range, { source });
    expect(figures.byModel.some((model) => model.costUsd === null)).toBe(true);

    const { container } = render(await UsagePage(props({ range: "90" })));

    const models = screen.getByRole("table", { name: t.usage.byModel });
    const unpriced = within(models).getByText("sample-model-without-a-price").closest("tr") as HTMLElement;
    expect(within(unpriced).getByText("price not set")).toBeInTheDocument();
    expect(unpriced.textContent).not.toContain("US$0");
    expect(screen.getByText(t.usage.unpricedTitle)).toBeInTheDocument();
    expect(container.textContent).toContain("Costs are in US dollars.");
    expect(within(screen.getByRole("table", { name: t.usage.byTool })).getByText("AI Interior Design")).toBeInTheDocument();
  });

  it("names the users whose use cost the most, with a link to each one's designs", async () => {
    render(await UsagePage(props({ range: "30" })));

    const users = screen.getByRole("table", { name: t.usage.byUser });
    const links = within(users).getAllByRole("link");
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.textContent).toMatch(/@example\.com$/);
      expect(link.getAttribute("href")).toMatch(/^\/en\/admin\/users\/[0-9a-f-]{36}$/);
    }
  });
});

describe("revenue", () => {
  it("has a real empty state: payments are not connected, and nothing is invented", async () => {
    const { container } = render(await RevenuePage(props()));

    expect(screen.getByText(t.revenue.notConnectedTitle)).toBeInTheDocument();
    expect(screen.getByText(`${t.revenue.notConnectedBody} ${t.revenue.realAndEmpty}`)).toBeInTheDocument();
    expect(screen.getByText(t.revenue.noPayments)).toBeInTheDocument();
    expect(screen.getByText(t.revenue.noSubscriptions)).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: t.revenue.paymentsTable })).toBeNull();
    // No amount in pounds or euros appears anywhere on the page.
    expect(container.textContent).not.toMatch(/[£€]\s?\d/);
    const mrr = tile(t.revenue.mrr);
    expect(within(mrr).getByText("None")).toBeInTheDocument();
  });

  it("shows each currency on its own, and cost in US dollars beside revenue, never one combined figure", async () => {
    source = spied("admin-billing");
    const { container } = render(await RevenuePage(props({ range: "90" })));

    const mrr = tile(t.revenue.mrr);
    const lines = [...(mrr.querySelector("[data-value]")?.children ?? [])].map((line) => line.textContent ?? "");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^€\d/);
    expect(lines[1]).toMatch(/^£\d/);

    const sides = screen.getByRole("region", { name: t.revenue.sideBySide });
    expect(within(sides).getByText(t.revenue.sideBySideNote)).toBeInTheDocument();
    expect(sides.querySelector('[data-money="out"]')?.textContent).toMatch(/^US\$/);
    expect(container.textContent).not.toMatch(/\bprofit\b/i);
    expect(screen.getByRole("table", { name: t.revenue.paymentsTable })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: t.revenue.subscriptions })).toBeInTheDocument();
    // The note that payments are not connected stays; it no longer calls the figures empty.
    expect(screen.getByText(t.revenue.notConnectedTitle)).toBeInTheDocument();
    expect(container.textContent).not.toContain(t.revenue.realAndEmpty);
  });
});

describe("orders", () => {
  it("shows outbound clicks by retailer and by design, and says that no network is connected for orders", async () => {
    const { container } = render(await OrdersPage(props({ range: "30" })));

    expect(within(screen.getByRole("table", { name: t.orders.byRetailer })).getByText("Example Home")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: t.orders.byDesign })).toBeInTheDocument();
    expect(screen.getByText(t.orders.notConnectedTitle)).toBeInTheDocument();
    expect(screen.getByText(`${t.orders.notConnectedBody} ${t.orders.realAndEmpty}`)).toBeInTheDocument();
    expect(screen.getByText(t.orders.noOrders)).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: t.orders.confirmedTitle })).toBeNull();
    expect(container.textContent).not.toMatch(/[£€]\s?\d/);
  });

  it("says why there are no clicks when there are none", async () => {
    vi.mocked(source.dailyClicks).mockResolvedValue([]);

    render(await OrdersPage(props()));

    expect(screen.getAllByText(t.orders.noClicks).length).toBeGreaterThan(0);
    expect(screen.getByText(t.orders.noClicksNote)).toBeInTheDocument();
  });
});

describe("users", () => {
  it("lists a page of 25 accounts with email, joined, designs, cost and plan, and links to each one's designs", async () => {
    render(await UsersPage(props()));

    const table = screen.getByRole("table", { name: t.users.table });
    expect(within(table).getAllByRole("row")).toHaveLength(26);
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent?.replace(/[▲▼]/g, ""))).toEqual([
      "Email address",
      "Joined",
      "Designs",
      "Cost",
      "Plan",
    ]);
    const first = within(table).getAllByRole("rowheader")[0];
    expect(within(first).getByRole("link").getAttribute("href")).toMatch(/^\/en\/admin\/users\/[0-9a-f-]{36}$/);
    expect(screen.getByText("48 accounts")).toBeInTheDocument();
    expect(source.users).toHaveBeenCalledWith({ offset: 0, limit: 25, sort: { key: "joined", dir: "desc" } });
  });

  it("is paginated, and keeps the order when moving between pages", async () => {
    render(await UsersPage(props({ sort: "cost", dir: "desc", page: "2" })));

    expect(source.users).toHaveBeenCalledWith({ offset: 25, limit: 25, sort: { key: "cost", dir: "desc" } });
    expect(within(screen.getByRole("table", { name: t.users.table })).getAllByRole("row")).toHaveLength(24);
    const pager = screen.getByRole("navigation", { name: t.users.pagination });
    expect(within(pager).getByText("Page 2 of 2")).toBeInTheDocument();
    expect(within(pager).getByRole("link", { name: "Previous" })).toHaveAttribute(
      "href",
      "/en/admin/users?sort=cost&dir=desc",
    );
    expect(within(pager).getByRole("link", { name: "Next" })).toHaveAttribute("aria-disabled", "true");
  });

  it("sorts by pressing a header: a link that asks the server for that order, from the first page", async () => {
    render(await UsersPage(props({ sort: "cost", dir: "desc", page: "2" })));

    expect(screen.getByRole("link", { name: /^Cost/ })).toHaveAttribute("href", "/en/admin/users?sort=cost&dir=asc");
    expect(screen.getByRole("link", { name: /^Email address/ })).toHaveAttribute(
      "href",
      "/en/admin/users?sort=email&dir=asc",
    );
    expect(screen.getByRole("columnheader", { name: /^Cost/ })).toHaveAttribute("aria-sort", "descending");
  });

  it("shows one account's designs as a list, without their pictures", async () => {
    const { container } = render(await UserPage({ params: Promise.resolve({ locale: "en", id: USER_ID }) }));

    expect(screen.getByRole("table", { name: t.user.designs })).toBeInTheDocument();
    expect(screen.getByText(t.user.note)).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("is the 404 for an account that does not exist", async () => {
    await expect(
      UserPage({ params: Promise.resolve({ locale: "en", id: "99999999-9999-4999-8999-999999999999" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("payments in the admin panel", () => {
  let billing: BillingSource;
  let billingState: ReturnType<typeof emptyBillingState>;

  function paymentsOn() {
    billingState = emptyBillingState();
    billing = memoryBillingSource(billingState);
    vi.mocked(paymentsEnabled).mockReturnValue(true);
    vi.mocked(getBillingSource).mockResolvedValue(billing);
  }

  async function anOrder(patch: Partial<Order>): Promise<Order> {
    const order = await billing.createOrder({
      userId: "11111111-1111-4111-8111-111111111111",
      customerEmail: "sam@example.com",
      packageCode: "smart",
      currency: "EUR",
      locale: "en",
      amountMinor: 990,
      designId: null,
      consentAt: "2026-12-17T10:00:00.000Z",
      consentVersion: "2026-12-17",
    });
    const stored = billingState.orders.find((o) => o.id === order.id)!;
    Object.assign(stored, patch);
    return stored;
  }

  const nav = () => screen.getByRole("navigation", { name: t.nav.label });

  it("has no pricing section while payments are off", async () => {
    render(await RevenuePage(props()));
    expect(within(nav()).queryByRole("link", { name: t.nav.pricing })).toBeNull();
    await expect(PricingPage(props())).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("no longer says that payments are not connected on the revenue page", async () => {
    paymentsOn();
    render(await RevenuePage(props()));
    expect(screen.queryByText(t.revenue.notConnectedTitle)).toBeNull();
    expect(within(nav()).getByRole("link", { name: t.nav.pricing })).toHaveAttribute("href", "/en/admin/pricing");
  });

  it("lists every package with a price for each currency and who changed it last", async () => {
    paymentsOn();
    await billing.setPrice({ packageCode: "smart", currency: "EUR", amountMinor: 1290, active: false, updatedBy: "owner@example.com" });

    render(await PricingPage(props()));

    const table = screen.getByRole("table", { name: t.pricing.table });
    const smart = within(table).getByText("Smart Shopping").closest("tr")!;
    expect(within(smart).getByLabelText("Smart Shopping, EUR")).toHaveValue("12.90");
    expect(within(smart).getByRole("checkbox", { name: "Smart Shopping, EUR, on sale" })).not.toBeChecked();
    expect(within(smart).getByText(/owner@example\.com/)).toBeInTheDocument();
    expect(within(smart).getByLabelText("Smart Shopping, GBP")).toHaveValue("");
    expect(within(table).getByText("Basic").closest("tr")).toBeInTheDocument();
    expect(within(table).getByText("Complete Home").closest("tr")).toBeInTheDocument();
  });

  it("saves a price in minor units", async () => {
    paymentsOn();
    const fetchMock = vi.fn(async () => Response.json({ saved: true }));
    vi.stubGlobal("fetch", fetchMock);
    render(await PricingPage(props()));

    fireEvent.change(screen.getByLabelText("Basic, EUR"), { target: { value: "5,90" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Basic, EUR" }));

    await waitFor(() => expect(routerRefresh).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/admin/prices");
    expect(JSON.parse(String(init.body))).toEqual({ package: "basic", currency: "EUR", amountMinor: 590, active: true });
    vi.unstubAllGlobals();
  });

  it("refuses to send an amount that is not a price", async () => {
    paymentsOn();
    const fetchMock = vi.fn(async () => Response.json({ saved: true }));
    vi.stubGlobal("fetch", fetchMock);
    render(await PricingPage(props()));

    fireEvent.change(screen.getByLabelText("Basic, EUR"), { target: { value: "0.10" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Basic, EUR" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(t.pricing.invalid);
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("lists the payments on the orders page, with a refund for a paid or charged order", async () => {
    paymentsOn();
    const paid = await anOrder({ status: "paid", stripeSessionId: "cs_paid", stripePaymentIntent: "pi_paid" });
    const charged = await anOrder({ status: "failed", stripePaymentIntent: "pi_failed" });
    const pending = await anOrder({ status: "pending", stripeSessionId: "cs_pending" });

    render(await OrdersPage(props()));

    const table = screen.getByRole("table", { name: t.payments.title });
    const row = (id: string) => within(table).getByText(id).closest("tr")!;
    expect(within(row("pi_paid")).getByText("sam@example.com")).toBeInTheDocument();
    expect(within(row("pi_paid")).getByText("Smart Shopping")).toBeInTheDocument();
    expect(within(row("pi_paid")).getByText("€9.90")).toBeInTheDocument();
    expect(within(row("pi_paid")).getByRole("button", { name: t.payments.refund })).toBeInTheDocument();
    expect(within(row("pi_failed")).getByText(t.payments.chargedNotFulfilled)).toBeInTheDocument();
    expect(within(row("pi_failed")).getByRole("button", { name: t.payments.refund })).toBeInTheDocument();
    expect(within(row("cs_pending")).queryByRole("button", { name: t.payments.refund })).toBeNull();
    expect([paid, charged, pending]).toHaveLength(3);
  });

  it("shows no payments section while payments are off", async () => {
    render(await OrdersPage(props()));
    expect(screen.queryByRole("table", { name: t.payments.title })).toBeNull();
  });
});
