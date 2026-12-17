// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseDimensions } from "./dimensions";

const none = { widthCm: null, depthCm: null, heightCm: null };

describe("parseDimensions", () => {
  it.each([
    ["W200 x D90 x H80 cm", { widthCm: 200, depthCm: 90, heightCm: 80 }],
    ["B 200 x T 90 x H 80 cm", { widthCm: 200, depthCm: 90, heightCm: 80 }],
    ["200 x 90 x 80 cm", { widthCm: 200, depthCm: 90, heightCm: 80 }],
    ["2000 x 900 x 800 mm", { widthCm: 200, depthCm: 90, heightCm: 80 }],
    ["2 x 0.9 x 0.8 m", { widthCm: 200, depthCm: 90, heightCm: 80 }],
    ["W 120.5 x D 60 x H 75 cm", { widthCm: 120.5, depthCm: 60, heightCm: 75 }],
    ["Breite: 200 cm", { widthCm: 200, depthCm: null, heightCm: null }],
    ["Width: 180cm", { widthCm: 180, depthCm: null, heightCm: null }],
  ])("reads %s", (text, expected) => {
    expect(parseDimensions(text)).toEqual(expected);
  });

  it.each(["approx. 6ft wide", "80 x 80", "", "200 x 90 cm", "W200 x D90 x H80 inches"])("leaves %j unknown", (text) => {
    expect(parseDimensions(text)).toEqual(none);
  });

  it("leaves null unknown", () => {
    expect(parseDimensions(null)).toEqual(none);
    expect(parseDimensions(undefined)).toEqual(none);
  });

  it.each(["1.200 x 900 x 800 mm", "1,200 x 900 x 800 mm", "Breite: 1.200 mm", "0 x 0 x 0 cm", "W0 x D90 x H80 cm", "2 x 3 x 4 mm"])(
    "never invents a size from %j",
    (text) => {
      expect(parseDimensions(text)).toEqual({ widthCm: null, depthCm: null, heightCm: null });
    },
  );

  it("still reads decimal sizes", () => {
    expect(parseDimensions("1,5 x 0,9 x 0,75 m")).toEqual({ widthCm: 150, depthCm: 90, heightCm: 75 });
  });
});
