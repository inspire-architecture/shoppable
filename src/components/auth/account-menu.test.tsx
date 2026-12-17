import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { AccountMenu } from "./account-menu";

const pathname = vi.hoisted(() => ({ value: "/en/explore" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

const labels = getDictionary("en").auth.menu;
const fetchMock = vi.fn<typeof fetch>();

function answer(body: unknown, ok = true) {
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status: ok ? 200 : 500 }));
}

function renderMenu() {
  return render(<AccountMenu locale="en" labels={labels} />);
}

async function signedIn() {
  answer({ signedIn: true, name: "Sam Taylor", initial: "S" });
  renderMenu();
  return screen.findByRole("button", { name: `${labels.open}: Sam Taylor` });
}

beforeEach(() => {
  pathname.value = "/en/explore";
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AccountMenu, signed out", () => {
  it("is a Sign in link from the first render, in a landmark of its own", () => {
    answer({ signedIn: false });
    renderMenu();

    const nav = screen.getByRole("navigation", { name: labels.label });
    expect(within(nav).getByRole("link", { name: labels.signIn })).toHaveAttribute(
      "href",
      "/en/sign-in?returnTo=%2Fen%2Fexplore",
    );
  });

  it("asks the server once, without caching, and stays a link for a signed-out visitor", async () => {
    answer({ signedIn: false });
    renderMenu();

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith("/auth/session", {
      credentials: "same-origin",
      cache: "no-store",
      signal: expect.any(AbortSignal),
    });
    expect(screen.getByRole("link", { name: labels.signIn })).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("stays a link when the server cannot be reached or answers nonsense", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const { unmount } = renderMenu();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByRole("link", { name: labels.signIn })).toBeInTheDocument();
    unmount();

    answer({ signedIn: "yes", initial: 5 });
    renderMenu();
    await act(async () => {});
    expect(screen.getByRole("link", { name: labels.signIn })).toBeInTheDocument();
  });

  it("does not ask to come back to a sign-in page", () => {
    pathname.value = "/en/sign-up";
    answer({ signedIn: false });
    renderMenu();

    expect(screen.getByRole("link", { name: labels.signIn })).toHaveAttribute("href", "/en/sign-in");
  });
});

describe("AccountMenu, signed in", () => {
  it("shows a button with the user's initial that names the menu and the user", async () => {
    const button = await signedIn();

    expect(button).toHaveTextContent("S");
    expect(button).toHaveAttribute("aria-haspopup", "menu");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.queryByRole("link", { name: labels.signIn })).toBeNull();
  });

  it("opens a menu with Account, My designs and Sign out, and focuses the first item", async () => {
    const button = await signedIn();

    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("menu", { name: labels.label });
    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([labels.account, labels.designs, labels.signOut]);
    expect(items[0]).toHaveAttribute("href", "/en/account");
    expect(items[1]).toHaveAttribute("href", "/en/account/designs");
    expect(items[0]).toHaveFocus();
  });

  it("signs out with a POST form to the sign-out route", async () => {
    fireEvent.click(await signedIn());

    const signOut = screen.getByRole("menuitem", { name: labels.signOut });
    const form = signOut.closest("form")!;
    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "/auth/sign-out");
    expect(form.querySelector('input[name="locale"]')).toHaveValue("en");
    expect(signOut).toHaveAttribute("type", "submit");
  });

  it("moves through the items with the arrow keys, Home and End, and wraps", async () => {
    fireEvent.click(await signedIn());
    const [account, designs, signOut] = screen.getAllByRole("menuitem");

    fireEvent.keyDown(account, { key: "ArrowDown" });
    expect(designs).toHaveFocus();
    fireEvent.keyDown(designs, { key: "End" });
    expect(signOut).toHaveFocus();
    fireEvent.keyDown(signOut, { key: "ArrowDown" });
    expect(account).toHaveFocus();
    fireEvent.keyDown(account, { key: "ArrowUp" });
    expect(signOut).toHaveFocus();
    fireEvent.keyDown(signOut, { key: "Home" });
    expect(account).toHaveFocus();
  });

  it("opens from the keyboard with the down arrow", async () => {
    const button = await signedIn();

    fireEvent.keyDown(button, { key: "ArrowDown" });

    expect(screen.getAllByRole("menuitem")[0]).toHaveFocus();
  });

  it("closes with Escape and gives focus back to the button", async () => {
    const button = await signedIn();
    fireEvent.click(button);

    fireEvent.keyDown(screen.getAllByRole("menuitem")[1], { key: "Escape" });

    expect(screen.queryByRole("menu")).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("closes when focus leaves it and when something else is pressed", async () => {
    const button = await signedIn();

    fireEvent.click(button);
    fireEvent.keyDown(screen.getAllByRole("menuitem")[2], { key: "Tab" });
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.click(button);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("closes when a link in it is followed", async () => {
    fireEvent.click(await signedIn());

    fireEvent.click(screen.getByRole("menuitem", { name: labels.designs }));

    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("AccountMenu, the admin item", () => {
  it("shows no admin link to a signed-in user who is not an administrator", async () => {
    fireEvent.click(await signedIn());

    const items = within(screen.getByRole("menu")).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([labels.account, labels.designs, labels.signOut]);
    expect(document.body.innerHTML).not.toMatch(/admin/i);
  });

  it("shows no admin link to a signed-out visitor", () => {
    answer({ signedIn: false });
    const { container } = renderMenu();

    expect(container.innerHTML).not.toMatch(/admin/i);
  });

  it("adds an Admin item for an administrator, between My designs and Sign out", async () => {
    answer({ signedIn: true, name: "Olga", initial: "O", admin: true });
    renderMenu();
    fireEvent.click(await screen.findByRole("button", { name: `${labels.open}: Olga` }));

    const items = within(screen.getByRole("menu")).getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      labels.account,
      labels.designs,
      labels.admin,
      labels.signOut,
    ]);
    expect(screen.getByRole("menuitem", { name: labels.admin })).toHaveAttribute("href", "/en/admin");
  });

  it("links a German page's Admin item to the English admin panel, which has no German version", async () => {
    pathname.value = "/de/explore";
    answer({ signedIn: true, name: "Olga", initial: "O", admin: true });
    render(<AccountMenu locale="de" labels={labels} />);
    fireEvent.click(await screen.findByRole("button", { name: `${labels.open}: Olga` }));

    expect(screen.getByRole("menuitem", { name: labels.admin })).toHaveAttribute("href", "/en/admin");
    expect(screen.getByRole("menuitem", { name: labels.account })).toHaveAttribute("href", "/de/account");
  });

  it("does not take anything but true for it", async () => {
    answer({ signedIn: true, name: "Sam Taylor", initial: "S", admin: "yes" });
    renderMenu();

    // An answer it does not understand leaves the signed-out control.
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByRole("menuitem", { name: labels.admin })).toBeNull();
  });
});
