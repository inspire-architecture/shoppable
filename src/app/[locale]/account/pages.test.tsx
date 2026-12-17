import { render, screen, within } from "@testing-library/react";
import { notFound, redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isAuthAvailable } from "@/auth/env";
import { paymentsEnabled } from "@/billing/config";
import { getAuthGateway } from "@/auth/server";
import { fakeGateway } from "@/auth/test-helpers";
import { getAccountSource } from "@/designs/current-source";
import { type MemoryState, memorySource } from "@/designs/memory-source";
import { ANNA, BEN, design, stateWith } from "@/designs/test-helpers";
import { getDictionary } from "@/i18n/get-dictionary";
import { getUsageSource } from "@/usage/current-source";
import { emptyUsageMemory, memoryUsageSource } from "@/usage/memory-source";
import DesignPage from "./designs/[id]/page";
import DesignsPage from "./designs/page";
import AccountPage, { generateMetadata } from "./page";
import SettingsPage from "./settings/page";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock("@/auth/env", () => ({ isAuthAvailable: vi.fn() }));
vi.mock("@/auth/server", () => ({ getAuthGateway: vi.fn() }));
vi.mock("@/designs/current-source", () => ({ getAccountSource: vi.fn() }));
vi.mock("@/billing/config", async (original) => ({
  ...(await original<typeof import("@/billing/config")>()),
  paymentsEnabled: vi.fn(() => false),
}));
// No usage store unless a test provides one: the overview then counts designs.
vi.mock("@/usage/current-source", () => ({ getUsageSource: vi.fn(async () => null) }));
vi.mock("@/designs/actions", () => ({
  updateProfileAction: vi.fn(),
  deleteDesignAction: vi.fn(),
  deleteAccountAction: vi.fn(),
}));

const { account: t, shoppingList } = getDictionary("en");

const A1 = "00000000-0000-4000-8000-00000000000a";
const A2 = "00000000-0000-4000-8000-00000000000b";
const B1 = "00000000-0000-4000-8000-0000000000b1";

let state: MemoryState;

function signIn(user: { id: string; email: string; name: string | null; emailConfirmed?: boolean } | null) {
  vi.mocked(getAuthGateway).mockResolvedValue(
    fakeGateway({
      getUser: async () =>
        user === null ? null : { emailConfirmed: true, ...user },
    }),
  );
}

const anna = { id: ANNA, email: "anna@example.com", name: "Anna Lind" };

function props(query: Record<string, string> = {}, locale = "en") {
  return { params: Promise.resolve({ locale }), searchParams: Promise.resolve(query) };
}

function designProps(id: string, locale = "en") {
  return { params: Promise.resolve({ locale, id }) };
}

beforeEach(() => {
  vi.mocked(isAuthAvailable).mockReset().mockReturnValue(true);
  vi.mocked(paymentsEnabled).mockReturnValue(false);
  vi.mocked(redirect).mockClear();
  vi.mocked(notFound).mockClear();
  state = stateWith([
    design({ id: A1, title: "Living room, Japandi", createdAt: new Date().toISOString(), total: 896 }),
    design({ id: A2, title: "Bedroom, Scandinavian", toolSlug: "virtual-staging", createdAt: "2026-09-12T09:00:00.000Z", total: 1240 }),
    design({ id: B1, userId: BEN, title: "Ben's kitchen", createdAt: "2026-11-21T09:00:00.000Z" }),
  ]);
  state.profiles.set(ANNA, { displayName: "Anna Lind", market: "DE", createdAt: "2026-08-02T10:00:00.000Z" });
  vi.mocked(getAccountSource).mockReset().mockImplementation(async () => memorySource(state));
  signIn(anna);
});

describe("every account page", () => {
  const pages = [
    ["overview", () => AccountPage(props()), "/en/account"],
    ["history", () => DesignsPage(props()), "/en/account/designs"],
    ["design", () => DesignPage(designProps(A1)), `/en/account/designs/${A1}`],
    ["settings", () => SettingsPage(props()), "/en/account/settings"],
  ] as const;

  it.each(pages)("%s: sends a signed-out visitor to sign in and back to the same page", async (_name, page, path) => {
    signIn(null);

    await expect(page()).rejects.toThrow(`NEXT_REDIRECT /en/sign-in?returnTo=${encodeURIComponent(path)}`);
    expect(getAccountSource).not.toHaveBeenCalled();
  });

  it.each(pages)("%s: shows a calm notice, and reads nothing, while accounts are not configured", async (_name, page) => {
    vi.mocked(isAuthAvailable).mockReturnValue(false);

    render(await page());

    expect(screen.getByRole("note")).toHaveTextContent(t.notConfigured.title);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("link", { name: t.notConfigured.explore })).toHaveAttribute("href", "/en/explore");
    expect(getAuthGateway).not.toHaveBeenCalled();
    expect(getAccountSource).not.toHaveBeenCalled();
  });

  it("calls notFound() for an unknown locale", async () => {
    await expect(AccountPage(props({}, "fr"))).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(DesignsPage(props({}, "fr"))).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(DesignPage(designProps(A1, "fr"))).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(SettingsPage(props({}, "fr"))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("is kept out of search engines", async () => {
    expect((await generateMetadata(props())).robots).toEqual({ index: false });
  });
});

describe("account overview", () => {
  it("greets the user by name and shows the profile", async () => {
    render(await AccountPage(props()));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Hello, Anna Lind");
    const profile = screen.getByRole("region", { name: t.overview.profile });
    expect(within(profile).getByText("Anna Lind")).toBeInTheDocument();
    expect(within(profile).getByText("anna@example.com")).toBeInTheDocument();
    expect(within(profile).getByText("Germany")).toBeInTheDocument();
    expect(within(profile).getByText("2 August 2026")).toBeInTheDocument();
  });

  it("shows this month's designs against the allowance", async () => {
    render(await AccountPage(props()));

    const month = screen.getByRole("region", { name: t.overview.month });
    expect(within(month).getByText("1 of 3")).toBeInTheDocument();
    expect(within(month).getByRole("img", { name: "1 of 3 designs made this month" })).toBeInTheDocument();
  });

  it("counts the pictures made this month, as the tools do, when usage is recorded", async () => {
    // Two pictures were made this month; one of the designs was deleted since.
    const usage = emptyUsageMemory();
    const thisMonth = new Date().toISOString();
    for (const userId of [ANNA, ANNA, BEN]) {
      usage.usage.push({
        userId,
        toolSlug: "interior-design",
        kind: "render",
        model: null,
        inputTokens: null,
        outputTokens: null,
        costUsd: 0.03,
        createdAt: thisMonth,
      });
    }
    vi.mocked(getUsageSource).mockResolvedValueOnce(memoryUsageSource(usage));

    render(await AccountPage(props()));

    const month = screen.getByRole("region", { name: t.overview.month });
    expect(within(month).getByText("2 of 3")).toBeInTheDocument();
  });

  it("links the three pages and marks the current one", async () => {
    render(await AccountPage(props()));

    const tabs = screen.getByRole("navigation", { name: t.tabs.label });
    const links = within(tabs).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      [t.tabs.overview, "/en/account"],
      [t.tabs.designs, "/en/account/designs"],
      [t.tabs.settings, "/en/account/settings"],
    ]);
    expect(links[0]).toHaveAttribute("aria-current", "page");
    expect(links[1]).not.toHaveAttribute("aria-current");
  });

  it("shows the user's latest designs and nobody else's", async () => {
    const { container } = render(await AccountPage(props()));

    const latest = screen.getByRole("region", { name: t.overview.latest });
    expect(within(latest).getAllByRole("listitem")).toHaveLength(2);
    expect(within(latest).getByText("Living room, Japandi")).toBeInTheDocument();
    expect(container.textContent).not.toContain("Ben's kitchen");
    expect(container.innerHTML).not.toContain(B1);
  });

  it("uses the general heading when there is no name, and says when the email is unconfirmed", async () => {
    state.profiles.delete(ANNA);
    signIn({ id: ANNA, email: "anna@example.com", name: null, emailConfirmed: false });

    render(await AccountPage(props()));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your account");
    expect(screen.getByText(t.overview.noName)).toBeInTheDocument();
    expect(screen.getByText(t.overview.unconfirmedTitle)).toBeInTheDocument();
  });
});

describe("design history", () => {
  it("lists the user's designs newest first, each linking to its page with its total", async () => {
    render(await DesignsPage(props()));

    const list = screen.getByRole("list", { name: t.designs.listLabel });
    const links = within(list).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      `/en/account/designs/${A1}`,
      `/en/account/designs/${A2}`,
    ]);
    expect(within(links[0]).getByText("£896")).toBeInTheDocument();
    expect(within(links[1]).getByText(/Virtual Staging · 12 September 2026/)).toBeInTheDocument();
  });

  it("shows each render through the picture route, straight from it", async () => {
    render(await DesignsPage(props()));

    const picture = screen.getByRole("img", { name: t.designs.renderAlt("Living room, Japandi") });
    expect(picture).toHaveAttribute("src", `/api/designs/${A1}/picture?kind=render`);
  });

  it("never shows another user's design", async () => {
    const { container } = render(await DesignsPage(props()));

    expect(container.textContent).not.toContain("Ben's kitchen");
    expect(container.innerHTML).not.toContain(B1);
  });

  it("has an empty state that links to the tools", async () => {
    state.designs = state.designs.filter((row) => row.userId !== ANNA);

    render(await DesignsPage(props()));

    expect(screen.getByRole("heading", { name: t.designs.emptyTitle })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.designs.emptyCta })).toHaveAttribute("href", "/en/tools");
    expect(screen.queryByRole("list", { name: t.designs.listLabel })).toBeNull();
  });

  it("pages twelve at a time with a link to the older ones", async () => {
    for (let index = 0; index < 13; index += 1) {
      state.designs.push(
        design({ title: `Extra ${index}`, createdAt: `2026-10-${String(index + 1).padStart(2, "0")}T10:00:00.000Z` }),
      );
    }

    const { unmount } = render(await DesignsPage(props()));
    expect(within(screen.getByRole("list", { name: t.designs.listLabel })).getAllByRole("listitem")).toHaveLength(12);
    const older = screen.getByRole("link", { name: t.designs.older });
    expect(older.getAttribute("href")).toMatch(/^\/en\/account\/designs\?before=2026-10-0\dT/);
    unmount();

    const before = new URL(older.getAttribute("href")!, "https://x").searchParams.get("before")!;
    render(await DesignsPage(props({ before })));
    expect(within(screen.getByRole("list", { name: t.designs.listLabel })).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByRole("link", { name: t.designs.older })).toBeNull();
    expect(screen.getByRole("link", { name: t.designs.newest })).toHaveAttribute("href", "/en/account/designs");
  });

  it("says that a design was deleted, by a fixed key only", async () => {
    const { unmount } = render(await DesignsPage(props({ notice: "deleted" })));
    expect(screen.getByRole("status")).toHaveTextContent(t.designs.deleted);
    unmount();

    const { container } = render(await DesignsPage(props({ notice: "<i>x</i>" })));
    expect(screen.queryByRole("status")).toBeNull();
    expect(container.innerHTML).not.toContain("<i>x</i>");
  });

  it("marks a design whose pictures were not kept instead of showing a broken picture", async () => {
    state.designs.push(
      design({ title: "Unlucky hallway", stored: false, photoPath: null, renderPath: null, createdAt: "2026-11-28T10:00:00.000Z" }),
    );

    render(await DesignsPage(props()));

    const card = screen.getByRole("link", { name: /Unlucky hallway/ });
    expect(within(card).getByText(t.designs.noPicture)).toBeInTheDocument();
    expect(within(card).queryByRole("img")).toBeNull();
  });
});

describe("design page", () => {
  it("shows the design with its date, its tool, before and after, and the list with the total", async () => {
    render(await DesignPage(designProps(A2)));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Bedroom, Scandinavian" })).toBeInTheDocument();
    expect(screen.getByText("12 September 2026")).toBeInTheDocument();
    expect(screen.getByText("Virtual Staging")).toBeInTheDocument();

    const images = screen.getAllByRole("img");
    expect(images.map((image) => image.getAttribute("src"))).toEqual(
      expect.arrayContaining([`/api/designs/${A2}/picture?kind=photo`, `/api/designs/${A2}/picture?kind=render`]),
    );
    expect(screen.getByRole("slider")).toBeInTheDocument();

    const list = screen.getByRole("region", { name: shoppingList.title });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getAllByText(shoppingList.illustrativeShort)).toHaveLength(2);
    expect(screen.getByTestId("shopping-list-total")).toHaveTextContent("£896");
  });

  it("shows a German page in German: the title from the brief, the tool's German name, the German date", async () => {
    render(await DesignPage(designProps(A2, "de")));

    expect(screen.getByRole("heading", { level: 1, name: "Wohnzimmer, Japandi" })).toBeInTheDocument();
    expect(screen.getByText("12. September 2026")).toBeInTheDocument();
    expect(screen.getByText("Virtuelles Einrichten")).toBeInTheDocument();
    expect(screen.getByTestId("shopping-list-total").textContent).toContain("896\u00a0£");
  });

  it("answers with the 404 page for another user's design, and shows none of it", async () => {
    await expect(DesignPage(designProps(B1))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("answers with the 404 page for an id that is not a design id or does not exist", async () => {
    await expect(DesignPage(designProps("not-an-id"))).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(DesignPage(designProps("00000000-0000-4000-8000-0000000000ff"))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("offers to delete the design with a form that carries the design's id and no user id", async () => {
    const { container } = render(await DesignPage(designProps(A1)));

    expect(screen.getByText(t.design.delete)).toBeInTheDocument();
    const button = screen.getByRole("button", { name: t.design.deleteConfirm, hidden: true });
    const form = button.closest("form")!;
    const fields = Array.from(form.querySelectorAll("input")).map((input) => [input.name, input.value]);
    expect(fields).toEqual([
      ["locale", "en"],
      ["id", A1],
    ]);
    expect(container.innerHTML).not.toContain(ANNA);
  });

  it("says that the pictures were not kept and still shows the list", async () => {
    const id = "00000000-0000-4000-8000-00000000000f";
    state.designs.push(design({ id, stored: false, photoPath: null, renderPath: null }));

    render(await DesignPage(designProps(id)));

    expect(screen.getByText(t.design.missingTitle)).toBeInTheDocument();
    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.getByRole("region", { name: shoppingList.title })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /designed/ })).toBeNull();
  });

  it("shows the render alone when the design had no room photo", async () => {
    const id = "00000000-0000-4000-8000-00000000000e";
    state.designs.push(design({ id, photoPath: null }));

    render(await DesignPage(designProps(id)));

    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.getByRole("img", { name: /the room as designed/ })).toHaveAttribute(
      "src",
      `/api/designs/${id}/picture?kind=render`,
    );
    expect(screen.getByText(t.design.renderOnly)).toBeInTheDocument();
  });
});

describe("settings page", () => {
  it("shows the profile form with the saved name and market", async () => {
    render(await SettingsPage(props()));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByLabelText(t.settings.name)).toHaveValue("Anna Lind");
    expect(screen.getByRole("radio", { name: t.settings.markets.DE })).toBeChecked();
    expect(screen.getByRole("radio", { name: t.settings.markets.GB })).not.toBeChecked();
    expect(screen.getByRole("button", { name: t.settings.save })).toBeEnabled();
  });

  it("shows the email address and a way to choose a new password", async () => {
    render(await SettingsPage(props()));

    const signIn = screen.getByRole("region", { name: t.settings.signInTitle });
    expect(within(signIn).getByText("anna@example.com")).toBeInTheDocument();
    expect(within(signIn).getByRole("link", { name: t.settings.changePassword })).toHaveAttribute(
      "href",
      "/en/forgot-password",
    );
  });

  it("asks for the email address to be typed before the account is deleted", async () => {
    render(await SettingsPage(props()));

    const section = screen.getByRole("region", { name: t.settings.deleteTitle });
    expect(within(section).getByText(t.settings.deleteBody)).toBeInTheDocument();
    expect(within(section).getByLabelText(t.settings.deleteConfirmLabel)).toHaveValue("");
    expect(within(section).getByRole("button", { name: t.settings.deleteSubmit })).toBeInTheDocument();
    expect(section.querySelector('input[name="userId"], input[name="id"]')).toBeNull();
  });
});

describe("account navigation", () => {
  const nav = () => screen.getByRole("navigation", { name: t.tabs.label });

  it.each([
    ["overview", () => AccountPage(props())],
    ["history", () => DesignsPage(props())],
    ["settings", () => SettingsPage(props())],
  ] as const)("%s: has no Orders or Projects while payments are off", async (_name, page) => {
    vi.mocked(paymentsEnabled).mockReturnValue(false);
    render(await page());
    expect(within(nav()).queryByRole("link", { name: "Orders" })).toBeNull();
    expect(within(nav()).queryByRole("link", { name: "Projects" })).toBeNull();
  });

  it.each([
    ["overview", () => AccountPage(props())],
    ["history", () => DesignsPage(props())],
    ["settings", () => SettingsPage(props())],
  ] as const)("%s: links to Orders and Projects while payments are on", async (_name, page) => {
    vi.mocked(paymentsEnabled).mockReturnValue(true);
    render(await page());
    expect(within(nav()).getByRole("link", { name: "Orders" })).toHaveAttribute("href", "/en/account/orders");
    expect(within(nav()).getByRole("link", { name: "Projects" })).toHaveAttribute("href", "/en/account/projects");
  });
});
