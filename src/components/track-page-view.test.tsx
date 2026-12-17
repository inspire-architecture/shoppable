import { render } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TrackPageView } from "./track-page-view";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));

const fetchMock = vi.fn(
  async (input: RequestInfo | URL, init?: RequestInit) =>
    new Response(null, { status: input && init ? 204 : 204 }),
);

function setNavigator(values: { doNotTrack?: string | null; globalPrivacyControl?: boolean }) {
  Object.defineProperty(navigator, "doNotTrack", { value: values.doNotTrack ?? null, configurable: true });
  Object.defineProperty(navigator, "globalPrivacyControl", {
    value: values.globalPrivacyControl,
    configurable: true,
  });
}

function sent(): { path: string; referrer: string }[] {
  return fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
}

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  setNavigator({});
  Object.defineProperty(document, "referrer", { value: "https://news.example/story", configurable: true });
  vi.mocked(usePathname).mockReturnValue("/en/explore");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("TrackPageView", () => {
  it("renders nothing and sends one POST for a page view, with the path and the referrer", () => {
    const { container } = render(<TrackPageView />);

    expect(container).toBeEmptyDOMElement();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/track");
    expect(init?.method).toBe("POST");
    expect(sent()).toEqual([{ path: "/en/explore", referrer: "https://news.example/story" }]);
  });

  it("sends once per page: not again on a re-render, again on the next page, then without a referrer", () => {
    const { rerender } = render(<TrackPageView />);
    rerender(<TrackPageView />);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.mocked(usePathname).mockReturnValue("/en/tools");
    rerender(<TrackPageView />);

    expect(sent()).toEqual([
      { path: "/en/explore", referrer: "https://news.example/story" },
      { path: "/en/tools", referrer: "" },
    ]);
  });

  it("sends nothing when the browser says Do Not Track", () => {
    for (const doNotTrack of ["1", "yes"]) {
      setNavigator({ doNotTrack });
      const { unmount } = render(<TrackPageView />);
      unmount();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends nothing when the browser sends Global Privacy Control", () => {
    setNavigator({ globalPrivacyControl: true });
    render(<TrackPageView />);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends nothing for the admin panel or an API path", () => {
    for (const path of ["/en/admin", "/en/admin/traffic", "/admin", "/api/agent/status"]) {
      vi.mocked(usePathname).mockReturnValue(path);
      const { unmount } = render(<TrackPageView />);
      unmount();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps quiet when the request fails", () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(() => render(<TrackPageView />)).not.toThrow();
  });

  it("stores nothing in the browser", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const before = document.cookie;

    render(<TrackPageView />);

    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).toBe(before);
    setItem.mockRestore();
  });
});
