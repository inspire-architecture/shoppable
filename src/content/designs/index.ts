import boxRoomHomeOffice from "./data/box-room-home-office.json";
import compactLivingRoom from "./data/compact-living-room.json";
import datedApartmentRefresh from "./data/dated-apartment-refresh.json";
import diningRoomMakeover from "./data/dining-room-makeover.json";
import emptyFlatLivingRoom from "./data/empty-flat-living-room.json";
import smallBedroomRefresh from "./data/small-bedroom-refresh.json";
import { type Design, parseDesign } from "./schema";

export { parseDesign };
export type { Design, DesignItem } from "./schema";

// Every file in ./data must be listed here. Files are imported statically and
// validated once when this module loads, so an invalid file fails the tests
// and `next build` instead of rendering a broken page.
const files: Record<string, unknown> = {
  "box-room-home-office.json": boxRoomHomeOffice,
  "compact-living-room.json": compactLivingRoom,
  "dated-apartment-refresh.json": datedApartmentRefresh,
  "dining-room-makeover.json": diningRoomMakeover,
  "empty-flat-living-room.json": emptyFlatLivingRoom,
  "small-bedroom-refresh.json": smallBedroomRefresh,
};

function loadDesigns(): Design[] {
  const loaded: Design[] = [];
  const fileBySlug = new Map<string, string>();

  for (const [fileName, raw] of Object.entries(files)) {
    const design = parseDesign(raw, fileName);
    if (fileName !== `${design.slug}.json`) {
      throw new Error(
        `${fileName}: slug: must match the file name (expected "${fileName.replace(/\.json$/, "")}")`,
      );
    }
    const firstFile = fileBySlug.get(design.slug);
    if (firstFile) {
      throw new Error(`${fileName}: slug: already used by ${firstFile}`);
    }
    fileBySlug.set(design.slug, fileName);
    loaded.push(design);
  }

  return loaded.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
}

const designs = loadDesigns();
const designBySlug = new Map(designs.map((design) => [design.slug, design]));

/** All designs, sorted by slug. */
export function getAllDesigns(): Design[] {
  return [...designs];
}

export function getDesign(slug: string): Design | undefined {
  return designBySlug.get(slug);
}

/**
 * Sum of the known item prices in the design's currency. `complete` is false
 * when at least one item has no price, so the amount is a lower bound.
 */
export function designTotal(d: Design): { amount: number; complete: boolean } {
  let cents = 0;
  let complete = true;
  for (const item of d.items) {
    if (item.price === null) {
      complete = false;
    } else {
      cents += Math.round(item.price * 100);
    }
  }
  return { amount: cents / 100, complete };
}
