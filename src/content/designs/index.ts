import type { Locale } from "@/i18n/locales";
import { designFiles as files } from "./files";
import { type Design, type DesignItem, parseDesign } from "./schema";

export { parseDesign };
export type { Design, DesignItem } from "./schema";

// The files of ./data are listed in ./files.ts. They are validated once when
// this module loads, so an invalid file fails the tests and `next build`
// instead of rendering a broken page.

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

function lineCents(item: DesignItem): number | null {
  return item.price === null ? null : Math.round(item.price * 100) * item.quantity;
}

/**
 * Price of one line of the list: the item's price times its quantity, or null
 * when the item has no price.
 */
export function lineTotal(item: DesignItem): number | null {
  const cents = lineCents(item);
  return cents === null ? null : cents / 100;
}

/**
 * Sum of the known line totals (price times quantity) in the design's
 * currency. `complete` is false when at least one item has no price, so the
 * amount is a lower bound.
 */
export function designTotal(d: Design): { amount: number; complete: boolean } {
  let cents = 0;
  let complete = true;
  for (const item of d.items) {
    const line = lineCents(item);
    if (line === null) {
      complete = false;
    } else {
      cents += line;
    }
  }
  return { amount: cents / 100, complete };
}

/** Number of pieces in the design: each item counted as often as its quantity. */
export function designPieceCount(d: Design): number {
  return d.items.reduce((count, item) => count + item.quantity, 0);
}

/**
 * A design as a page in `locale` shows it. On a German page the title, the
 * room type, the style and each item's name are the German ones where the
 * file gives them, and the English ones where it does not. Everything else,
 * the slug and the prices included, stays as it is.
 */
export function localizeDesign(design: Design, locale: Locale): Design {
  if (locale !== "de") {
    return design;
  }
  return {
    ...design,
    title: design.titleDe ?? design.title,
    roomType: design.roomTypeDe ?? design.roomType,
    style: design.styleDe ?? design.style,
    items: design.items.map((item) => ({ ...item, name: item.nameDe ?? item.name })),
  };
}
