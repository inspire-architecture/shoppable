import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import { COOKIE_NOTICE_KEY } from "@/lib/cookie-notice";
import { CookieNotice } from "./cookie-notice";

let pathname = "/en";

vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
}));

const labels = getDictionary("en").cookieNotice;

function show(props: Partial<Parameters<typeof CookieNotice>[0]> = {}) {
  return render(<CookieNotice labels={labels} policyHref="/en/legal/cookies" {...props} />);
}

function notice(): HTMLElement | null {
  return screen.queryByRole("region", { name: labels.label });
}

beforeEach(() => {
  pathname = "/en";
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("CookieNotice", () => {
  it("is shown to a visitor who has not seen it: one sentence, a link to the cookie policy and one button", () => {
    show();

    const region = notice();
    expect(region).toBeInTheDocument();
    expect(region).toHaveTextContent("This site uses only essential cookies, which keep you signed in.");
    expect((region?.textContent ?? "").match(/[.!?](\s|$)/g)).toHaveLength(1);
    expect(within(region as HTMLElement).getByRole("link", { name: "Cookie policy" })).toHaveAttribute(
      "href",
      "/en/legal/cookies",
    );
    const buttons = within(region as HTMLElement).getAllByRole("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveAccessibleName("OK");
  });

  it("offers nothing to accept or reject, because nothing is optional", () => {
    show();

    expect(notice()?.textContent).not.toMatch(/accept|reject|agree|consent|preferences|settings/i);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("is hidden after OK, and remembers that in localStorage", () => {
    show();

    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(notice()).not.toBeInTheDocument();
    expect(localStorage.getItem(COOKIE_NOTICE_KEY)).not.toBeNull();
  });

  it("is hidden when the key already exists", () => {
    localStorage.setItem(COOKIE_NOTICE_KEY, "seen");

    show();

    expect(notice()).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "OK" })).not.toBeInTheDocument();
  });

  it("does not come back on the next visit once it has been dismissed", () => {
    const first = show();
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    first.unmount();

    show();

    expect(notice()).not.toBeInTheDocument();
  });

  it("does not crash when localStorage throws, and stays away for that page view once dismissed", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });

    const view = show();
    expect(notice()).toBeInTheDocument();

    expect(() => fireEvent.click(screen.getByRole("button", { name: "OK" }))).not.toThrow();
    expect(notice()).not.toBeInTheDocument();

    // Another page of the same visit: the layout, and the notice in it, stay mounted.
    pathname = "/en/explore";
    view.rerender(<CookieNotice labels={labels} policyHref="/en/legal/cookies" />);
    expect(notice()).not.toBeInTheDocument();
  });

  it("does not crash where there is no localStorage at all", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("Access is denied.", "SecurityError");
    });

    show();
    expect(notice()).toBeInTheDocument();
    expect(() => fireEvent.click(screen.getByRole("button", { name: "OK" }))).not.toThrow();
    expect(notice()).not.toBeInTheDocument();
  });

  it("goes away when another tab dismisses it", () => {
    show();
    expect(notice()).toBeInTheDocument();

    act(() => {
      localStorage.setItem(COOKIE_NOTICE_KEY, "seen");
      window.dispatchEvent(new StorageEvent("storage", { key: COOKIE_NOTICE_KEY }));
    });

    expect(notice()).not.toBeInTheDocument();
  });

  it("is announced politely: it appears inside a live region that is there from the start", () => {
    localStorage.setItem(COOKIE_NOTICE_KEY, "seen");
    const { container } = show();

    const live = container.querySelector('[aria-live="polite"]');
    expect(live).toBeInTheDocument();
    expect(live).toBeEmptyDOMElement();

    act(() => {
      localStorage.removeItem(COOKIE_NOTICE_KEY);
      window.dispatchEvent(new StorageEvent("storage", { key: COOKIE_NOTICE_KEY }));
    });

    expect(live).toContainElement(notice());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("can be used from the keyboard: a real link and a real button, and it takes no focus by itself", () => {
    show();

    const link = screen.getByRole("link", { name: "Cookie policy" });
    const button = screen.getByRole("button", { name: "OK" });
    expect(link.tagName).toBe("A");
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveAttribute("type", "button");
    expect(link).not.toHaveAttribute("tabindex");
    expect(button).not.toHaveAttribute("tabindex");
    expect(document.body).toHaveFocus();

    button.focus();
    expect(button).toHaveFocus();
  });

  it("floats over the foot of an ordinary page, where it cannot move anything", () => {
    for (const path of ["/en", "/en/explore", "/en/tools", "/en/legal/cookies", "/en/sign-in"]) {
      pathname = path;
      const view = show();
      expect(view.container.firstElementChild, path).toHaveAttribute("data-placement", "floating");
      view.unmount();
    }
  });

  it("lies in the page, after everything else, on a tool page, so that it never covers the message box", () => {
    for (const path of ["/en/tools/interior-design", "/en/tools/wall-texture/"]) {
      pathname = path;
      const view = show();
      expect(notice(), path).toBeInTheDocument();
      expect(view.container.firstElementChild, path).toHaveAttribute("data-placement", "inline");
      view.unmount();
    }
  });

  it("never appears on admin pages, and leaves nothing behind there", () => {
    for (const path of ["/en/admin", "/en/admin/usage", "/en/admin/users/abc"]) {
      pathname = path;
      const view = show();
      expect(view.container, path).toBeEmptyDOMElement();
      view.unmount();
    }
  });

  it("has a mode for consent with categories, which is not built yet and says so loudly", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => show({ mode: "consent" })).toThrow(/consent.*not built/i);
    expect(() => show({ mode: "notice" })).not.toThrow();
    error.mockRestore();
  });
});
