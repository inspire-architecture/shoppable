import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Reveal } from "./reveal";

type ObserverCallback = (entries: { isIntersecting: boolean }[]) => void;

function stubMotionPreference(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: reduce,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

/** An IntersectionObserver that never reports anything by itself. */
function stubObserver() {
  const callbacks: ObserverCallback[] = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: ObserverCallback) {
        callbacks.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
  return callbacks;
}

function belowTheFold() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    top: 5000,
    bottom: 5200,
    left: 0,
    right: 300,
    width: 300,
    height: 200,
    x: 0,
    y: 5000,
    toJSON: () => ({}),
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Reveal", () => {
  it("renders its children visible when reduced motion is on", () => {
    stubMotionPreference(true);
    stubObserver();
    belowTheFold();
    render(<Reveal>Content</Reveal>);

    const element = screen.getByText("Content");
    expect(element).toBeVisible();
    expect(element.style.opacity).toBe("");
    expect(element.style.transform).toBe("");
  });

  it("renders its children visible where the preference cannot be read", () => {
    render(<Reveal>Content</Reveal>);

    expect(screen.getByText("Content")).toBeVisible();
    expect(screen.getByText("Content").style.opacity).toBe("");
  });

  it("leaves alone what is already on screen", () => {
    stubMotionPreference(false);
    stubObserver();
    render(<Reveal>Content</Reveal>);

    expect(screen.getByText("Content").style.opacity).toBe("");
  });

  it("holds back what is below the fold until it scrolls into view", () => {
    stubMotionPreference(false);
    const callbacks = stubObserver();
    belowTheFold();
    render(<Reveal>Content</Reveal>);

    const element = screen.getByText("Content");
    expect(element.style.opacity).toBe("0");
    expect(callbacks).toHaveLength(1);
  });

  it("renders the element it is asked for, with its class", () => {
    render(
      <Reveal as="li" className="card">
        Content
      </Reveal>,
    );

    const element = screen.getByText("Content");
    expect(element.tagName).toBe("LI");
    expect(element).toHaveClass("card");
  });
});
