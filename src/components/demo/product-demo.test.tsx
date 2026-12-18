import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Design, getDesign } from "@/content/designs";
import { getDictionary } from "@/i18n/get-dictionary";
import { designThumbs } from "@/lib/product-thumbs";
import { buildDemoScript } from "./demo-script";
import { ProductDemo } from "./product-demo";

const labels = getDictionary("en").demo;
const design = getDesign("empty-flat-living-room")!;
const script = buildDemoScript(design);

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

function renderDemo(example: Design = design) {
  const { container } = render(
    <ProductDemo design={example} locale="en" labels={labels} thumbs={designThumbs(example)} />,
  );
  const root = container.querySelector(".demo") as HTMLElement;
  return { root, step: () => root.getAttribute("data-step") };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ProductDemo", () => {
  it("contains the after picture, every item and the total in server-rendered markup", () => {
    const html = renderToString(<ProductDemo design={design} locale="en" labels={labels} />);

    expect(html).toContain('data-step="shop"');
    expect(html).toContain('data-active="false"');
    expect(html).toContain(encodeURIComponent(design.afterImage));
    expect(html).toContain(encodeURIComponent(design.beforeImage));
    for (const item of design.items) {
      expect(html).toContain(item.name);
    }
    expect(html).toContain("£2,430");
    expect(html).toContain("£1,150");
  });

  it("renders the final step and starts no timers when reduced motion is on", () => {
    vi.useFakeTimers();
    stubMotionPreference(true);
    const { root, step } = renderDemo();

    expect(step()).toBe("shop");
    expect(root).toHaveAttribute("data-active", "false");
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(script.loopMs * 2);
    });

    expect(step()).toBe("shop");
    expect(vi.getTimerCount()).toBe(0);
    expect(screen.getByText("£2,430")).toBeInTheDocument();
    for (const item of design.items) {
      expect(screen.getByText(item.name)).toBeInTheDocument();
    }
    // Nothing loops, so there is nothing to pause.
    expect(screen.queryByRole("button", { name: labels.pause })).toBeNull();
  });

  it("stays on the final step where the motion preference cannot be read", () => {
    vi.useFakeTimers();
    const { step } = renderDemo();

    expect(step()).toBe("shop");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("carries a visible Example label and a caption that says it is an example", () => {
    renderDemo();

    const figure = screen.getByRole("figure", { name: labels.title });
    expect(within(figure).getByText("Example")).toBeVisible();
    expect(within(figure).getByText(labels.caption)).toBeVisible();
    expect(labels.caption).toMatch(/example/);
    expect(labels.caption).toMatch(/illustrative/);
  });

  it("plays the four steps in order and starts again", () => {
    vi.useFakeTimers();
    stubMotionPreference(false);
    const { root, step } = renderDemo();

    expect(root).toHaveAttribute("data-active", "true");
    expect(step()).toBe("upload");
    for (const [index, frame] of script.frames.entries()) {
      expect(step()).toBe(frame.step);
      act(() => {
        vi.advanceTimersByTime(frame.duration);
      });
      expect(step()).toBe(script.frames[(index + 1) % 4].step);
    }
    expect(step()).toBe("upload");
  });

  it("stops the timeline with the pause button, which reports its state with aria-pressed", () => {
    vi.useFakeTimers();
    stubMotionPreference(false);
    const { root, step } = renderDemo();
    const pause = screen.getByRole("button", { name: labels.pause });
    expect(pause).toHaveAttribute("aria-pressed", "false");
    expect(root).toHaveAttribute("data-running", "true");

    act(() => {
      vi.advanceTimersByTime(script.frames[0].duration);
    });
    expect(step()).toBe("brief");
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    fireEvent.click(pause);

    expect(pause).toHaveAttribute("aria-pressed", "true");
    expect(root).toHaveAttribute("data-running", "false");
    act(() => {
      vi.advanceTimersByTime(script.loopMs * 3);
    });
    expect(step()).toBe("brief");

    fireEvent.click(pause);

    expect(pause).toHaveAttribute("aria-pressed", "false");
    // One second of the step had passed before the pause; the rest follows.
    act(() => {
      vi.advanceTimersByTime(script.frames[1].duration - 1000 - 50);
    });
    expect(step()).toBe("brief");
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(step()).toBe("render");
  });

  it("jumps to a step from the progress rail and marks it as the current step", () => {
    vi.useFakeTimers();
    stubMotionPreference(false);
    const { step } = renderDemo();
    const rail = screen.getByRole("group", { name: labels.stepsLabel });
    const buttons = within(rail).getAllByRole("button");
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Step 1: Upload",
      "Step 2: Brief",
      "Step 3: Render",
      "Step 4: Shop",
    ]);
    expect(buttons[0]).toHaveAttribute("aria-current", "step");

    fireEvent.click(buttons[2]);

    expect(step()).toBe("render");
    expect(buttons[2]).toHaveAttribute("aria-current", "step");
    expect(buttons[0]).not.toHaveAttribute("aria-current");
    act(() => {
      vi.advanceTimersByTime(script.frames[2].duration);
    });
    expect(step()).toBe("shop");
  });

  it("lets a visitor with reduced motion look at each step as a still", () => {
    vi.useFakeTimers();
    stubMotionPreference(true);
    const { root, step } = renderDemo();
    const rail = screen.getByRole("group", { name: labels.stepsLabel });

    fireEvent.click(within(rail).getByRole("button", { name: "Step 2: Brief" }));

    expect(step()).toBe("brief");
    expect(root).toHaveAttribute("data-active", "false");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shows quantities, line totals and a 'from' total like the shopping list", () => {
    const dining = getDesign("dining-room-makeover")!;
    renderDemo(dining);

    const row = screen.getByText("Forest-green velvet dining chair with walnut legs").closest("li")!;
    expect(within(row).getByText("× 8")).toBeInTheDocument();
    expect(within(row).getByText("€1,512")).toBeInTheDocument();
    expect(screen.getByText("€5,162")).toBeInTheDocument();
  });

  it("marks the total of a design with a missing price as a minimum", () => {
    const incomplete: Design = {
      ...design,
      items: [design.items[0], { ...design.items[1], price: null }],
    };
    renderDemo(incomplete);

    expect(screen.getByTestId("demo-total")).toHaveTextContent(/^from £1,150$/);
  });

  it("labels every row exact or similar", () => {
    const bedroom = getDesign("small-bedroom-refresh")!;
    renderDemo(bedroom);

    const rows = within(screen.getByRole("list", { name: labels.listTitle })).getAllByRole(
      "listitem",
    );
    expect(rows).toHaveLength(bedroom.items.length);
    expect(within(rows[0]).getByText("Similar")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Exact")).toBeInTheDocument();
  });
});
