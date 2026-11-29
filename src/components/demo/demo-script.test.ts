import { describe, expect, it } from "vitest";
import { type Design, designTotal, getAllDesigns, getDesign } from "@/content/designs";
import { buildDemoScript, demoBudget, shopRowDelay } from "./demo-script";
import { hotspotsFor } from "./hotspots";

const design = getDesign("empty-flat-living-room")!;

function withItems(count: number): Design {
  return {
    ...design,
    items: Array.from({ length: count }, (_, index) => ({
      ...design.items[0],
      name: `Piece ${index + 1}`,
    })),
  };
}

describe("buildDemoScript", () => {
  it("has the four steps in order", () => {
    const { frames } = buildDemoScript(design);

    expect(frames.map((frame) => frame.step)).toEqual(["upload", "brief", "render", "shop"]);
  });

  it("starts at zero and leaves no gaps between the steps", () => {
    const { frames } = buildDemoScript(design);

    expect(frames[0].at).toBe(0);
    for (let index = 1; index < frames.length; index += 1) {
      const previous = frames[index - 1];
      expect(frames[index].at).toBe(previous.at + previous.duration);
    }
    for (const frame of frames) {
      expect(frame.duration).toBeGreaterThan(0);
    }
  });

  it("loops at the end of the last frame", () => {
    const { frames, loopMs } = buildDemoScript(design);
    const lastFrame = frames[frames.length - 1];

    expect(loopMs).toBe(lastFrame.at + lastFrame.duration);
  });

  it("gives a longer list more time in the shop step, and nothing else", () => {
    const short = buildDemoScript(withItems(2));
    const long = buildDemoScript(withItems(7));

    expect(long.frames[3].duration).toBeGreaterThan(short.frames[3].duration);
    expect(long.frames.slice(0, 3).map((frame) => frame.duration)).toEqual(
      short.frames.slice(0, 3).map((frame) => frame.duration),
    );
    // Every row has appeared before the step ends.
    expect(long.frames[3].duration).toBeGreaterThan(shopRowDelay(6));
  });

  it("keeps the loop bounded for a very long list", () => {
    expect(buildDemoScript(withItems(40)).loopMs).toBe(buildDemoScript(withItems(8)).loopMs);
  });

  it("sets a budget just above the design's total", () => {
    for (const example of getAllDesigns()) {
      const total = designTotal(example).amount;
      const { budget } = buildDemoScript(example);
      expect(budget).toBeGreaterThan(total);
      expect(budget - total).toBeLessThanOrEqual(100);
    }
  });
});

describe("demoBudget", () => {
  it.each([
    [2545, 2600],
    [2600, 2700],
    [596, 600],
    [600, 650],
    [1000, 1100],
    [45.5, 50],
  ])("puts a total of %d under a budget of %d", (total, budget) => {
    expect(demoBudget(total)).toBe(budget);
  });
});

describe("hotspotsFor", () => {
  it("gives every item of every example design a place inside the picture", () => {
    for (const example of getAllDesigns()) {
      const hotspots = hotspotsFor(example);
      expect(hotspots).toHaveLength(example.items.length);
      for (const { x, y } of hotspots) {
        expect(x).toBeGreaterThanOrEqual(8);
        expect(x).toBeLessThanOrEqual(92);
        expect(y).toBeGreaterThanOrEqual(8);
        expect(y).toBeLessThanOrEqual(92);
      }
    }
  });

  it("spreads the hotspots of an unknown design across the picture", () => {
    const hotspots = hotspotsFor({ ...withItems(7), slug: "not-recorded" });

    expect(hotspots).toHaveLength(7);
    expect(new Set(hotspots.map((spot) => spot.x)).size).toBe(7);
    expect(hotspotsFor({ ...withItems(1), slug: "not-recorded" })).toEqual([{ x: 50, y: 64 }]);
  });
});
