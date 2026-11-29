import { type Design, designTotal } from "@/content/designs";

export type DemoStep = "upload" | "brief" | "render" | "shop";

/** One step of the loop. `at` and `duration` are milliseconds from the loop start. */
export type DemoFrame = { step: DemoStep; at: number; duration: number };

export const demoSteps: readonly DemoStep[] = ["upload", "brief", "render", "shop"];

// Timings within the "shop" step. The stylesheet (src/styles/demo.css) uses
// the same two values for the hotspots and the list rows, which it gets as
// custom properties from the component.
/** When the first hotspot and list row appear. */
export const SHOP_FIRST_ROW_MS = 600;
/** The time between one row and the next. */
export const SHOP_ROW_GAP_MS = 650;
/** How long the finished list is held before the loop starts again. */
const SHOP_HOLD_MS = 3400;
/** Rows beyond this number appear together with it, so a long list stays short in time. */
const SHOP_MAX_STAGGERED_ROWS = 8;

const UPLOAD_MS = 3200;
const BRIEF_MS = 5600;
const RENDER_MS = 4400;

/** When row `index` of the shopping list appears, in milliseconds from the start of the "shop" step. */
export function shopRowDelay(index: number): number {
  return SHOP_FIRST_ROW_MS + Math.min(index, SHOP_MAX_STAGGERED_ROWS - 1) * SHOP_ROW_GAP_MS;
}

/**
 * The budget the demo sets: the first round figure above the design's total,
 * in steps of 50 below 1,000 and of 100 from there.
 */
export function demoBudget(total: number): number {
  const step = total < 1000 ? 50 : 100;
  return (Math.floor(total / step) + 1) * step;
}

export type DemoScript = {
  frames: DemoFrame[];
  /** The length of one loop: the end of the last frame. */
  loopMs: number;
  /** The budget shown in the brief, just above the design's total. */
  budget: number;
};

/**
 * The timeline of the product demo for one design: four steps, one after the
 * other without gaps. The "shop" step lasts longer the more pieces the
 * design lists.
 */
export function buildDemoScript(design: Design): DemoScript {
  const durations: Record<DemoStep, number> = {
    upload: UPLOAD_MS,
    brief: BRIEF_MS,
    render: RENDER_MS,
    shop: shopRowDelay(design.items.length - 1) + SHOP_HOLD_MS,
  };

  let at = 0;
  const frames = demoSteps.map((step) => {
    const frame: DemoFrame = { step, at, duration: durations[step] };
    at += frame.duration;
    return frame;
  });

  return { frames, loopMs: at, budget: demoBudget(designTotal(design).amount) };
}
