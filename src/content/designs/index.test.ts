import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import {
  type Design,
  designPieceCount,
  designTotal,
  getAllDesigns,
  getDesign,
  localizeDesign,
  parseDesign,
} from "./index";
import { designThumbs, productThumb } from "@/lib/product-thumbs";

function validRaw() {
  return {
    slug: "test-room",
    title: "Test room",
    roomType: "Living room",
    style: "Warm mid-century",
    country: "GB",
    currency: "GBP",
    beforeImage: "/designs/test-room/before.jpg",
    afterImage: "/designs/test-room/after.jpg",
    isExample: true,
    items: [
      {
        name: "Three-seater sofa",
        category: "sofa",
        retailer: null,
        price: 1200,
        url: null,
        match: "exact",
        widthCm: 210,
      },
      {
        name: "Floor lamp",
        category: "lighting",
        retailer: "Example Retailer",
        price: 150.5,
        url: "https://retailer.example/floor-lamp",
        match: "similar",
        widthCm: null,
      },
    ],
  };
}

function withItem(patch: Record<string, unknown>) {
  const raw = validRaw();
  return { ...raw, items: [{ ...raw.items[0], ...patch }, raw.items[1]] };
}

describe("getAllDesigns", () => {
  it("returns the six seed designs sorted by slug", () => {
    expect(getAllDesigns().map((d) => d.slug)).toEqual([
      "box-room-home-office",
      "compact-living-room",
      "dated-apartment-refresh",
      "dining-room-makeover",
      "empty-flat-living-room",
      "small-bedroom-refresh",
    ]);
  });

  it("registers every JSON file in the data directory", () => {
    const files = readdirSync(path.join(import.meta.dirname, "data")).filter((f) =>
      f.endsWith(".json"),
    );
    expect(files.map((f) => f.replace(/\.json$/, "")).sort()).toEqual(
      getAllDesigns().map((d) => d.slug),
    );
  });

  it("does not let a caller reorder or empty the shared list", () => {
    getAllDesigns().reverse().pop();
    expect(getAllDesigns().map((d) => d.slug)).toEqual([
      "box-room-home-office",
      "compact-living-room",
      "dated-apartment-refresh",
      "dining-room-makeover",
      "empty-flat-living-room",
      "small-bedroom-refresh",
    ]);
  });
});

describe("seed designs", () => {
  it.each(getAllDesigns())("$slug is a labelled example with five or six unlinked items", (design) => {
    expect(design.isExample).toBe(true);
    expect(design.items.length).toBeGreaterThanOrEqual(5);
    expect(design.items.length).toBeLessThanOrEqual(6);
    for (const item of design.items) {
      expect(item.retailer).toBeNull();
      expect(item.url).toBeNull();
      expect(Number.isInteger(item.price)).toBe(true);
    }
  });

  it.each(getAllDesigns())("$slug has both images on disk", (design) => {
    for (const image of [design.beforeImage, design.afterImage]) {
      expect(existsSync(path.join(process.cwd(), "public", image))).toBe(true);
    }
  });

  it.each(getAllDesigns())("$slug is priced in the currency of its market", (design) => {
    expect(siteConfig.markets).toContainEqual({
      country: design.country,
      currency: design.currency,
    });
  });

  it("lists eight dining chairs in the dining room, so it has thirteen pieces", () => {
    const design = getDesign("dining-room-makeover")!;
    const chair = design.items.find((item) => item.category === "chair");

    expect(chair).toMatchObject({ price: 189, quantity: 8 });
    expect(designPieceCount(design)).toBe(13);
    expect(designTotal(design)).toEqual({ amount: 5162, complete: true });
  });

  it("covers the UK in pounds and Germany in euros", () => {
    expect(getDesign("empty-flat-living-room")).toMatchObject({
      country: "GB",
      currency: "GBP",
    });
    expect(getDesign("dated-apartment-refresh")).toMatchObject({
      country: "DE",
      currency: "EUR",
    });
  });
});

describe("getDesign", () => {
  it("finds a design by slug", () => {
    expect(getDesign("empty-flat-living-room")?.slug).toBe(
      "empty-flat-living-room",
    );
  });

  it("returns undefined for an unknown slug", () => {
    expect(getDesign("nope")).toBeUndefined();
  });

  it("returns undefined for inherited property names", () => {
    expect(getDesign("toString")).toBeUndefined();
    expect(getDesign("__proto__")).toBeUndefined();
  });
});

describe("designTotal", () => {
  it("sums all prices and reports a complete total", () => {
    const design = parseDesign(validRaw(), "test-room.json");
    expect(designTotal(design)).toEqual({ amount: 1350.5, complete: true });
  });

  it("sums only known prices and reports an incomplete total when one is missing", () => {
    const design = parseDesign(withItem({ price: null }), "test-room.json");
    expect(designTotal(design)).toEqual({ amount: 150.5, complete: false });
  });

  it("multiplies each price by the quantity", () => {
    const design = parseDesign(withItem({ quantity: 3 }), "test-room.json");
    expect(designTotal(design)).toEqual({ amount: 3750.5, complete: true });
  });

  it("ignores the quantity of an item without a price", () => {
    const design = parseDesign(
      withItem({ price: null, quantity: 3 }),
      "test-room.json",
    );
    expect(designTotal(design)).toEqual({ amount: 150.5, complete: false });
  });

  it("does not accumulate floating-point error across a quantity", () => {
    const design = parseDesign(
      withItem({ price: 0.1, quantity: 3 }),
      "test-room.json",
    );
    expect(designTotal({ ...design, items: [design.items[0]] }).amount).toBe(0.3);
  });

  it("does not accumulate floating-point error", () => {
    const base = parseDesign(validRaw(), "test-room.json");
    const design: Design = {
      ...base,
      items: [0.1, 0.2, 0.3].map((price) => ({ ...base.items[0], price })),
    };
    expect(designTotal(design).amount).toBe(0.6);
  });
});

describe("designPieceCount", () => {
  it("counts one piece per item when no quantity is given", () => {
    expect(designPieceCount(parseDesign(validRaw(), "test-room.json"))).toBe(2);
  });

  it("counts every piece of an item with a quantity", () => {
    const design = parseDesign(withItem({ quantity: 4 }), "test-room.json");
    expect(designPieceCount(design)).toBe(5);
  });
});

describe("parseDesign", () => {
  it("accepts a valid design", () => {
    expect(parseDesign(validRaw(), "test-room.json").slug).toBe("test-room");
  });

  it("defaults the quantity to 1 when the file does not give one", () => {
    const design = parseDesign(validRaw(), "test-room.json");
    expect(design.items.map((item) => item.quantity)).toEqual([1, 1]);
  });

  it("keeps a quantity given in the file", () => {
    const design = parseDesign(withItem({ quantity: 4 }), "test-room.json");
    expect(design.items.map((item) => item.quantity)).toEqual([4, 1]);
  });

  it.each([0, 1.5, -2, "2", null])("rejects a quantity of %j", (quantity) => {
    expect(() => parseDesign(withItem({ quantity }), "broken.json")).toThrow(
      /^broken\.json: items\.0\.quantity: /,
    );
  });

  it("names the file and the field for a negative price", () => {
    const parse = () => parseDesign(withItem({ price: -5 }), "broken.json");
    expect(parse).toThrow(Error);
    expect(parse).toThrow(/^broken\.json: items\.0\.price: /);
  });

  it("rejects a zero price", () => {
    expect(() => parseDesign(withItem({ price: 0 }), "broken.json")).toThrow(
      "items.0.price",
    );
  });

  it("names the file and the field for an unknown currency", () => {
    const parse = () =>
      parseDesign({ ...validRaw(), currency: "USD" }, "broken.json");
    expect(parse).toThrow(/^broken\.json: currency: /);
  });

  it("rejects a currency that does not belong to the design's country", () => {
    expect(() =>
      parseDesign({ ...validRaw(), currency: "EUR" }, "broken.json"),
    ).toThrow("broken.json: currency: ");
  });

  it("rejects an http:// URL", () => {
    expect(() =>
      parseDesign(
        withItem({ url: "http://retailer.example/sofa" }),
        "broken.json",
      ),
    ).toThrow("broken.json: items.0.url: ");
  });

  it("rejects a URL that is not a URL", () => {
    expect(() =>
      parseDesign(withItem({ url: "retailer.example/sofa" }), "broken.json"),
    ).toThrow("items.0.url");
  });

  it("names the field for a missing image", () => {
    const raw: Record<string, unknown> = validRaw();
    delete raw.afterImage;
    expect(() => parseDesign(raw, "broken.json")).toThrow(
      "broken.json: afterImage: ",
    );
  });

  it("rejects an image outside the design's own folder", () => {
    expect(() =>
      parseDesign(
        { ...validRaw(), beforeImage: "https://cdn.example/before.jpg" },
        "broken.json",
      ),
    ).toThrow("broken.json: beforeImage: ");
  });

  it("rejects a slug that is not kebab-case", () => {
    expect(() =>
      parseDesign({ ...validRaw(), slug: "Test Room" }, "broken.json"),
    ).toThrow("broken.json: slug: ");
  });

  it("rejects a design without items", () => {
    expect(() =>
      parseDesign({ ...validRaw(), items: [] }, "broken.json"),
    ).toThrow("broken.json: items: ");
  });

  it("rejects an unknown category and an unknown match label", () => {
    expect(() =>
      parseDesign(withItem({ category: "curtains" }), "broken.json"),
    ).toThrow("items.0.category");
    expect(() =>
      parseDesign(withItem({ match: "close" }), "broken.json"),
    ).toThrow("items.0.match");
  });

  it("reports every problem in the file, one per line", () => {
    let message = "";
    try {
      parseDesign(
        { ...withItem({ price: -5 }), currency: "USD" },
        "broken.json",
      );
    } catch (error) {
      message = (error as Error).message;
    }
    const lines = message.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines.every((line) => line.startsWith("broken.json: "))).toBe(true);
    expect(message).toContain("currency");
    expect(message).toContain("items.0.price");
  });

  it("names the file when the content is not an object", () => {
    expect(() => parseDesign(null, "broken.json")).toThrow(/^broken\.json: /);
  });
});

describe("German content", () => {
  it("accepts the optional German fields and nothing else", () => {
    const raw = validRaw();
    const german = {
      ...raw,
      titleDe: "Testraum",
      roomTypeDe: "Wohnzimmer",
      styleDe: "Warmes Mid-Century",
      items: [{ ...raw.items[0], nameDe: "Dreisitzer-Sofa" }, raw.items[1]],
    };
    expect(parseDesign(german, "test-room.json").titleDe).toBe("Testraum");
    expect(parseDesign(raw, "test-room.json").titleDe).toBeUndefined();
    expect(() => parseDesign({ ...raw, titleDE: "Testraum" }, "test-room.json")).toThrow(/titleDE/);
    expect(() => parseDesign({ ...german, titleDe: " " }, "test-room.json")).toThrow(
      "test-room.json: titleDe: must not be empty",
    );
  });

  it("shows the German fields on German pages and the English ones elsewhere", () => {
    const design = parseDesign(
      { ...validRaw(), titleDe: "Testraum", roomTypeDe: "Wohnzimmer", items: [{ ...validRaw().items[0], nameDe: "Dreisitzer-Sofa" }, validRaw().items[1]] },
      "test-room.json",
    );

    expect(localizeDesign(design, "en")).toBe(design);
    const german = localizeDesign(design, "de");
    expect(german.title).toBe("Testraum");
    expect(german.roomType).toBe("Wohnzimmer");
    // No German style: the English one.
    expect(german.style).toBe("Warm mid-century");
    expect(german.items.map((item) => item.name)).toEqual(["Dreisitzer-Sofa", "Floor lamp"]);
    expect(german.items[0].price).toBe(1200);
    expect(german.slug).toBe("test-room");
  });

  it("gives every one of the six designs and each of their items a German text that differs from the English", () => {
    for (const design of getAllDesigns()) {
      expect(design.titleDe, design.slug).toBeDefined();
      expect(design.titleDe).not.toBe(design.title);
      expect(design.roomTypeDe).not.toBe(design.roomType);
      expect(design.styleDe, design.slug).toBeDefined();
      for (const item of design.items) {
        expect(item.nameDe, `${design.slug}: ${item.name}`).toBeDefined();
        expect(item.nameDe).not.toBe(item.name);
      }
    }
  });

  it("finds the packshot of an item by its German name too", () => {
    for (const design of getAllDesigns()) {
      for (const item of design.items) {
        expect(productThumb(item.nameDe ?? ""), item.name).toBe(productThumb(item.name));
      }
    }
    expect(designThumbs(localizeDesign(getAllDesigns()[0], "de"))).toEqual(designThumbs(getAllDesigns()[0]));
  });
});
