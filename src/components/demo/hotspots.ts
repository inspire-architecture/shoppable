import type { Design } from "@/content/designs";

export type Hotspot = { x: number; y: number };

// Where each piece is in the "after" picture of an example design, as
// percentages of the picture's width and height, in the order of the design's
// items. Read off the pictures in public/designs/<slug>/after.jpg.
const positions: Record<string, readonly (readonly [number, number])[]> = {
  "box-room-home-office": [
    [29, 57],
    [44, 58],
    [68, 45],
    [33.5, 42],
  ],
  "compact-living-room": [
    [49, 54],
    [79, 61],
    [50.5, 62],
    [39, 25],
  ],
  "dated-apartment-refresh": [
    [50, 53],
    [17, 66],
    [55, 63],
    [62.5, 24],
  ],
  "dining-room-makeover": [
    [49.5, 61],
    [36, 66],
    [50, 35],
    [80.5, 65],
  ],
  "empty-flat-living-room": [
    [35.5, 57],
    [60, 58],
    [47, 65],
    [24, 38],
  ],
  "small-bedroom-refresh": [
    [41, 57],
    [15, 71],
    [13.5, 57],
    [36, 82],
  ],
};

/**
 * One hotspot per item of the design. A design without recorded positions
 * gets its hotspots in a row across the lower half of the picture.
 */
export function hotspotsFor(design: Design): Hotspot[] {
  const known = positions[design.slug];
  const count = design.items.length;
  return design.items.map((_, index) => {
    const position = known?.[index];
    if (position) {
      return { x: position[0], y: position[1] };
    }
    return { x: count === 1 ? 50 : 16 + (68 * index) / (count - 1), y: 64 };
  });
}
