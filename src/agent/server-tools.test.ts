// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { demoCatalog } from "@/catalog/demo";
import { clearCatalogCache, type LiveRow, loadCatalog } from "@/catalog/live";
import type { Catalog } from "@/catalog/types";
import { siteConfig } from "@/config/site";
import { styles } from "@/tools/styles";
import type { AgentEvent } from "./events";
import {
  PRODUCT_IMAGE_CACHE_MS,
  clearProductImageCache,
  createProductImageStore,
} from "./product-images";
import {
  MAX_PRODUCTS_PER_RENDER,
  executeServerTool,
  toolDefinitions,
  type ToolContext,
  type ToolResult,
} from "./server-tools";
import {
  PHOTO_URL,
  REFERENCE_URL,
  RENDER_URL,
  STORED_PRODUCTS_URL,
  fakeProductImageStore,
  fakeRender,
  noPhoto,
  settings,
  spyCatalog,
  tool,
  withPhoto,
} from "./test-helpers";

async function run(
  name: string,
  input: unknown,
  ctx: ToolContext,
): Promise<{ events: AgentEvent[]; result: ToolResult }> {
  const events: AgentEvent[] = [];
  const running = executeServerTool({ name, input }, ctx);
  for (;;) {
    const step = await running.next();
    if (step.done) {
      return { events, result: step.value };
    }
    events.push(step.value);
  }
}

function context(patch: Partial<ToolContext> = {}): ToolContext {
  return {
    tool: tool("interior-design"),
    settings: settings(),
    attachments: withPhoto(),
    catalog: demoCatalog,
    render: fakeRender().render,
    storeProductImage: fakeProductImageStore().storeProductImage,
    ...patch,
  };
}

const FAL = "fal-test-key-id:fal-test-key-secret";

function fingerprint(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex").slice(0, 12);
}

/**
 * The address the fake storage below gives a catalogue picture: made from the
 * file's content and from how many times that file has been uploaded, so it
 * does not depend on the order in which uploads finish.
 */
function storedUrl(imagePath: string, upload = 1): string {
  const bytes = readFileSync(path.join(process.cwd(), "public", imagePath));
  return `https://storage.example/files/${fingerprint(bytes)}-${upload}.jpg`;
}

const SOFA_IMAGE = "/catalog-demo/navy-velvet-sofa.jpg";
const LAMP_IMAGE = "/catalog-demo/chrome-arc-floor-lamp.jpg";

/**
 * The real product image store over a fake of fal storage: files are read
 * from public/ on disk, and every upload gets a storage URL of its own.
 */
function storageBackedStore(clock: { now: number } = { now: 1_000_000 }) {
  const uploaded: { url: string; type: string; falKey: string }[] = [];
  const times = new Map<string, number>();
  const storeProductImage = createProductImageStore({
    falKey: FAL,
    now: () => clock.now,
    upload: async (file, falKey) => {
      const print = fingerprint(new Uint8Array(await file.arrayBuffer()));
      const time = (times.get(print) ?? 0) + 1;
      times.set(print, time);
      const url = `https://storage.example/files/${print}-${time}.jpg`;
      uploaded.push({ url, type: file.type, falKey });
      return url;
    },
  });
  return { storeProductImage, uploaded, clock };
}

/** The demo catalogue with one product's picture replaced. */
function catalogWithImage(id: string, image: string): Catalog {
  return {
    search: (q) => demoCatalog.search(q),
    get(wanted) {
      const product = demoCatalog.get(wanted);
      return product && wanted === id ? { ...product, image } : product;
    },
  };
}

const sofaAndLamp = {
  instruction: "Replace the sofa with the navy one and add the lamp beside it.",
  products: [
    { id: "navy-velvet-sofa-gb", quantity: 1 },
    { id: "chrome-arc-floor-lamp-gb", quantity: 1 },
  ],
};

let logged: MockInstance<typeof console.error>;

beforeEach(() => {
  clearProductImageCache();
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  logged.mockRestore();
});

describe("toolDefinitions", () => {
  it("describes search_catalog and render_room for a catalogue tool", () => {
    const [search, render] = toolDefinitions(tool("interior-design"));
    expect(search.name).toBe("search_catalog");
    expect(Object.keys(search.input_schema.properties ?? {}).sort()).toEqual([
      "category",
      "maxPrice",
      "style",
      "text",
    ]);
    expect(render.name).toBe("render_room");
    expect(Object.keys(render.input_schema.properties ?? {}).sort()).toEqual([
      "instruction",
      "products",
    ]);
    expect(render.input_schema.required).toEqual(["instruction"]);
  });

  it("does not let the model choose the market", () => {
    for (const definition of toolDefinitions(tool("interior-design"))) {
      expect(Object.keys(definition.input_schema.properties ?? {})).not.toContain("market");
      expect(definition.input_schema.additionalProperties).toBe(false);
    }
  });

  it("offers only render_room, without products, to a tool that has no catalogue", () => {
    const definitions = toolDefinitions(tool("wall-texture"));
    expect(definitions.map((definition) => definition.name)).toEqual(["render_room"]);
    expect(Object.keys(definitions[0].input_schema.properties ?? {})).toEqual(["instruction"]);
  });

  it("lists the style slugs the search accepts", () => {
    const [search] = toolDefinitions(tool("interior-design"));
    const properties = search.input_schema.properties as Record<string, { enum?: string[] }>;
    expect(properties.style.enum).toEqual(styles.map((style) => style.slug));
  });
});

function liveRow(id: string, over: Partial<LiveRow> = {}): LiveRow {
  return {
    id,
    name: `Sofa ${id}`,
    category: "sofa",
    currency: "EUR",
    price_minor: 50000,
    delivery_cost_minor: null,
    availability: "unknown",
    width_cm: null,
    images: [`https://img.example/${id}.jpg`],
    product_url: `https://shop.example/${id}`,
    affiliate_url: null,
    merchant_id: "awin-501",
    merchants: { name: "Musterhaus Möbel", delivery_fee_minor: null },
    ...over,
  };
}

async function liveCatalog(rows: LiveRow[]): Promise<Catalog> {
  clearCatalogCache();
  return loadCatalog("DE", { env: { LIVE_CATALOG_MARKETS: "DE" }, fetchRows: async () => rows });
}

async function searchLive(catalog: Catalog, input: unknown): Promise<Record<string, unknown>[]> {
  const { result } = await run("search_catalog", input, context({ catalog, settings: settings({ market: "DE" }) }));
  return JSON.parse(result.content).products;
}

describe("search_catalog on live products", () => {
  it("leaves out products the shop reports out of stock, and keeps unknown stock", async () => {
    const catalog = await liveCatalog([
      liveRow("a", { availability: "out-of-stock", price_minor: 10000 }),
      liveRow("b", { availability: "unknown", price_minor: 20000 }),
      liveRow("c", { availability: "in-stock", price_minor: 30000 }),
    ]);
    expect((await searchLive(catalog, {})).map((p) => p.id)).toEqual(["b", "c"]);
  });

  it("still returns up to 8 when the cheapest are out of stock", async () => {
    const rows = Array.from({ length: 12 }, (_, i) =>
      liveRow(`p${String(i).padStart(2, "0")}`, {
        price_minor: 1000 * (i + 1),
        availability: i < 4 ? "out-of-stock" : "in-stock",
      }),
    );
    expect((await searchLive(await liveCatalog(rows), {})).map((p) => p.id)).toEqual(
      ["p04", "p05", "p06", "p07", "p08", "p09", "p10", "p11"],
    );
  });

  it("ignores a style for products that have none, so results are not empty", async () => {
    const catalog = await liveCatalog([liveRow("a")]);
    expect((await searchLive(catalog, { style: "japandi", category: "sofa" })).map((p) => p.id)).toEqual(["a"]);
  });

  it("names the retailer, and states stock and delivery only as the shop reported them", async () => {
    const catalog = await liveCatalog([
      liveRow("a", { price_minor: 10000, delivery_cost_minor: 0, availability: "in-stock" }),
      liveRow("b", { price_minor: 20000, delivery_cost_minor: 4990 }),
      liveRow("c", { price_minor: 30000 }),
    ]);
    const [a, b, c] = await searchLive(catalog, {});
    expect(a).toEqual({
      id: "a",
      name: "Sofa a",
      category: "sofa",
      price: 100,
      widthCm: null,
      styles: [],
      illustrative: false,
      retailer: "Musterhaus Möbel",
      availability: "in-stock",
      delivery: "free",
    });
    expect(b).toMatchObject({ retailer: "Musterhaus Möbel", delivery: 49.9 });
    expect(b).not.toHaveProperty("availability");
    expect(c).not.toHaveProperty("delivery");
    expect(c).not.toHaveProperty("availability");
  });
});

describe("search_catalog", () => {
  it("searches the market from the settings with the filters given", async () => {
    const { catalog, searches } = spyCatalog();
    const { events, result } = await run(
      "search_catalog",
      { category: "lighting", maxPrice: 200, style: "mid-century", text: "pendant" },
      context({ catalog, settings: settings({ market: "DE" }) }),
    );

    expect(searches).toEqual([
      { market: "DE", category: "lighting", maxPrice: 200, style: "mid-century", text: "pendant" },
    ]);
    expect(events).toEqual([{ type: "status", message: "Searching the catalogue" }]);
    expect(result.isError).toBe(false);
    const found = JSON.parse(result.content);
    expect(found.market).toBe("DE");
    expect(found.currency).toBe("EUR");
    expect(found.products).toEqual([
      {
        id: "terracotta-dome-pendant-de",
        name: "Terracotta dome pendant light with brass interior",
        category: "lighting",
        price: 119,
        widthCm: 45,
        styles: ["mid-century", "bohemian"],
        illustrative: true,
      },
    ]);
  });

  it("refuses a call that tries to set the market", async () => {
    const { catalog, searches } = spyCatalog();
    const { result } = await run(
      "search_catalog",
      { market: "DE", category: "sofa" },
      context({ catalog, settings: settings({ market: "GB" }) }),
    );
    expect(result.isError).toBe(true);
    expect(searches).toEqual([]);
  });

  it("says so when nothing matches, so the model can widen the search", async () => {
    const { result } = await run("search_catalog", { category: "decor", maxPrice: 10 }, context());
    expect(result.isError).toBe(false);
    const found = JSON.parse(result.content);
    expect(found.products).toEqual([]);
    expect(found.note).toMatch(/no products match/i);
  });

  it("returns an error for an unknown category, style or price below 0", async () => {
    for (const input of [{ category: "piano" }, { style: "Japandi" }, { maxPrice: -1 }, "sofa", null]) {
      const { result } = await run("search_catalog", input, context());
      expect(result.isError, JSON.stringify(input)).toBe(true);
    }
  });

  it("is refused for a tool that does not use the catalogue", async () => {
    const { catalog, searches } = spyCatalog();
    const { events, result } = await run(
      "search_catalog",
      { category: "sofa" },
      context({ tool: tool("wall-texture"), catalog }),
    );
    expect(result.isError).toBe(true);
    expect(searches).toEqual([]);
    expect(events).toEqual([]);
  });
});

describe("render_room", () => {
  // Review Focus 3
  it("returns a tool error telling the model to ask for the photo when none is uploaded", async () => {
    const { render, calls } = fakeRender();
    const { events, result } = await run(
      "render_room",
      { instruction: "Paint the walls sage green." },
      context({ tool: tool("wall-texture"), attachments: noPhoto, render }),
    );

    expect(result.isError).toBe(true);
    expect(result.content).toMatch(/no photo/i);
    expect(result.content).toMatch(/ask the user to upload/i);
    expect(calls).toHaveLength(0);
    expect(events).toEqual([]);
  });

  // Review Focus 2
  it("rejects products over budget, naming the total and the budget, before any image request", async () => {
    const { render, calls } = fakeRender();
    const { events, result } = await run(
      "render_room",
      {
        instruction: "Seat four at the table.",
        products: [
          { id: "oval-walnut-dining-table-de", quantity: 1 },
          { id: "rust-velvet-dining-chair-de", quantity: 4 },
        ],
      },
      context({ settings: settings({ market: "DE", budget: { max: 1000 } }), render }),
    );

    // 599 + 149 × 4 = 1195
    expect(result.isError).toBe(true);
    expect(result.content).toContain("€1,195");
    expect(result.content).toContain("€1,000");
    expect(calls).toHaveLength(0);
    expect(events).toEqual([]);
  });

  it("accepts products that cost exactly the budget", async () => {
    const { render, calls } = fakeRender();
    const { result } = await run(
      "render_room",
      {
        instruction: "Seat four at the table.",
        products: [
          { id: "oval-walnut-dining-table-de", quantity: 1 },
          { id: "rust-velvet-dining-chair-de", quantity: 4 },
        ],
      },
      context({ settings: settings({ market: "DE", budget: { max: 1195 } }), render }),
    );
    expect(result.isError).toBe(false);
    expect(calls).toHaveLength(1);
  });

  it("treats a budget of 0 as a budget: any product is over it", async () => {
    const { render, calls } = fakeRender();
    const { result } = await run(
      "render_room",
      { instruction: "Add a lamp.", products: [{ id: "black-desk-lamp-gb", quantity: 1 }] },
      context({ settings: settings({ budget: { max: 0 } }), render }),
    );
    expect(result.isError).toBe(true);
    expect(result.content).toContain("£39");
    expect(result.content).toContain("£0");
    expect(calls).toHaveLength(0);
  });

  it("sets no limit when no budget is set", async () => {
    const { render, calls } = fakeRender();
    const { result } = await run(
      "render_room",
      { instruction: "Add ten sofas.", products: [{ id: "mustard-velvet-sofa-gb", quantity: 10 }] },
      context({ render }),
    );
    expect(result.isError).toBe(false);
    expect(calls).toHaveLength(1);
  });

  // Review Focus 6
  it("returns a tool error for an unknown product id and does not render", async () => {
    const { render, calls } = fakeRender();
    const { events, result } = await run(
      "render_room",
      { instruction: "Add a sofa.", products: [{ id: "pink-cloud-sofa-gb", quantity: 1 }] },
      context({ render }),
    );

    expect(result.isError).toBe(true);
    expect(result.content).toMatch(/unknown product id/i);
    expect(result.content).toContain("pink-cloud-sofa-gb");
    expect(calls).toHaveLength(0);
    expect(events).toEqual([]);
  });

  it("treats a product of the other market as unknown", async () => {
    const { render, calls } = fakeRender();
    const { result } = await run(
      "render_room",
      { instruction: "Add a sofa.", products: [{ id: "navy-velvet-sofa-de", quantity: 1 }] },
      context({ settings: settings({ market: "GB" }), render }),
    );
    expect(result.isError).toBe(true);
    expect(result.content).toContain("navy-velvet-sofa-de");
    expect(calls).toHaveLength(0);
  });

  it("renders with the photo first and the packshots, as stored, as reference URLs", async () => {
    const { render, calls } = fakeRender();
    const { events, result } = await run(
      "render_room",
      {
        instruction: "Replace the sofa with the navy one and add the lamp beside it.",
        products: [
          { id: "navy-velvet-sofa-gb", quantity: 1 },
          { id: "chrome-arc-floor-lamp-gb", quantity: 1 },
        ],
      },
      context({ attachments: withPhoto({ photoSize: { width: 3024, height: 4032 } }), render }),
    );

    expect(calls).toEqual([
      {
        photoUrl: PHOTO_URL,
        referenceUrls: [
          `${STORED_PRODUCTS_URL}/catalog-demo/navy-velvet-sofa.jpg`,
          `${STORED_PRODUCTS_URL}/catalog-demo/chrome-arc-floor-lamp.jpg`,
        ],
        instruction: expect.stringContaining(
          "Replace the sofa with the navy one and add the lamp beside it.",
        ),
        aspect: { width: 3024, height: 4032 },
      },
    ]);
    // The image model is told which picture is which, by position.
    expect(calls[0].instruction).toContain("Image 1 is the photo of the room");
    expect(calls[0].instruction).toContain(
      "Image 2: Navy velvet three-seater sofa with chrome sled legs",
    );
    expect(calls[0].instruction).toContain(
      "Image 3: Chrome arc floor lamp with navy dome shade and marble base",
    );

    expect(events).toEqual([
      { type: "status", message: "Rendering the room" },
      {
        type: "render",
        imageUrl: RENDER_URL,
        items: [
          {
            productId: "navy-velvet-sofa-gb",
            name: "Navy velvet three-seater sofa with chrome sled legs",
            price: 683,
            quantity: 1,
            illustrative: true,
          },
          {
            productId: "chrome-arc-floor-lamp-gb",
            name: "Chrome arc floor lamp with navy dome shade and marble base",
            price: 170,
            quantity: 1,
            illustrative: true,
          },
        ],
        total: 853,
        currency: "GBP",
      },
    ]);
    expect(result.isError).toBe(false);
    expect(result.content).toContain("£853");
  });

  it("multiplies price by quantity, defaults the quantity to 1 and merges a repeated id", async () => {
    const { render, calls } = fakeRender();
    const { events } = await run(
      "render_room",
      {
        instruction: "Six chairs round the table.",
        products: [
          { id: "rust-velvet-dining-chair-de", quantity: 4 },
          { id: "oval-walnut-dining-table-de" },
          { id: "rust-velvet-dining-chair-de", quantity: 2 },
        ],
      },
      context({ settings: settings({ market: "DE" }), render }),
    );

    const rendered = events.find((event) => event.type === "render");
    expect(rendered).toMatchObject({
      items: [
        { productId: "rust-velvet-dining-chair-de", price: 149, quantity: 6 },
        { productId: "oval-walnut-dining-table-de", price: 599, quantity: 1 },
      ],
      // 149 × 6 + 599
      total: 1493,
      currency: "EUR",
    });
    expect(calls[0].referenceUrls).toHaveLength(2);
  });

  it("renders without products: an empty list and a total of 0", async () => {
    const { render, calls } = fakeRender();
    const { events, result } = await run(
      "render_room",
      { instruction: "Paint the wall behind the sofa sage green." },
      context({ tool: tool("wall-texture"), render }),
    );

    expect(calls).toEqual([
      {
        photoUrl: PHOTO_URL,
        referenceUrls: [],
        instruction: expect.stringContaining("Paint the wall behind the sofa sage green."),
        aspect: { width: 4032, height: 3024 },
      },
    ]);
    expect(events[1]).toEqual({
      type: "render",
      imageUrl: RENDER_URL,
      items: [],
      total: 0,
      currency: "GBP",
    });
    expect(result.isError).toBe(false);
  });

  it("refuses products from a tool that does not place catalogue products", async () => {
    const { render, calls } = fakeRender();
    const { result } = await run(
      "render_room",
      {
        instruction: "Paint the walls and add a sofa.",
        products: [{ id: "navy-velvet-sofa-gb", quantity: 1 }],
      },
      context({ tool: tool("wall-texture"), render }),
    );
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  it("passes the reference picture first, before the packshots, when the tool accepts one", async () => {
    const { render, calls } = fakeRender();
    await run(
      "render_room",
      { instruction: "Restyle the room like the reference." },
      context({
        tool: tool("style-transfer"),
        attachments: withPhoto({ referenceUrl: REFERENCE_URL }),
        render,
      }),
    );
    expect(calls[0].photoUrl).toBe(PHOTO_URL);
    expect(calls[0].referenceUrls).toEqual([REFERENCE_URL]);
    expect(calls[0].instruction).toContain("Image 2 is the reference picture");
  });

  it("ignores a reference picture for a tool that does not accept one", async () => {
    const { render, calls } = fakeRender();
    await run(
      "render_room",
      { instruction: "Paint the walls." },
      context({
        tool: tool("wall-texture"),
        attachments: withPhoto({ referenceUrl: REFERENCE_URL }),
        render,
      }),
    );
    expect(calls[0].referenceUrls).toEqual([]);
    expect(calls[0].instruction).not.toContain("reference picture");
  });

  it("returns an error for input that is not valid, without rendering", async () => {
    const { render, calls } = fakeRender();
    const invalid: unknown[] = [
      {},
      { instruction: "   " },
      { instruction: "x".repeat(2001) },
      { instruction: "Add a lamp.", products: [{ id: "black-desk-lamp-gb", quantity: 0 }] },
      { instruction: "Add a lamp.", products: [{ id: "black-desk-lamp-gb", quantity: 1.5 }] },
      { instruction: "Add a lamp.", products: [{ quantity: 1 }] },
      { instruction: "Add a lamp.", products: "black-desk-lamp-gb" },
      { instruction: "Add a lamp.", extra: true },
      "Add a lamp.",
    ];
    for (const input of invalid) {
      const { result } = await run("render_room", input, context({ render }));
      expect(result.isError, JSON.stringify(input)).toBe(true);
    }
    expect(calls).toHaveLength(0);
  });

  it(`refuses more than ${MAX_PRODUCTS_PER_RENDER} different products in one picture`, async () => {
    const { render, calls } = fakeRender();
    const ids = demoCatalog
      .search({ market: "GB", limit: MAX_PRODUCTS_PER_RENDER + 1 })
      .map((product) => ({ id: product.id, quantity: 1 }));
    const { result } = await run(
      "render_room",
      { instruction: "Add everything.", products: ids },
      context({ render }),
    );
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  it("reports a failed render to the model as a tool error, with no picture and no detail", async () => {
    const { render } = fakeRender(new Error("fal 502 upstream at render.ts:40 key=fal-secret"));
    const { events, result } = await run(
      "render_room",
      { instruction: "Paint the walls." },
      context({ tool: tool("wall-texture"), render }),
    );

    expect(result.isError).toBe(true);
    expect(result.content).not.toContain("fal-secret");
    expect(result.content).not.toContain("render.ts");
    expect(events).toEqual([{ type: "status", message: "Rendering the room" }]);
    const logLines = logged.mock.calls.map((call) => call.join(" ")).join("\n");
    expect(logLines).not.toContain("fal-secret");
  });

  describe("product pictures", () => {
    it("uploads each product's file to storage once and passes those URLs after the room photo", async () => {
      const { render, calls } = fakeRender();
      const { storeProductImage, uploaded } = storageBackedStore();
      const { result } = await run(
        "render_room",
        sofaAndLamp,
        context({ render, storeProductImage }),
      );

      expect(result.isError).toBe(false);
      // Each file's own bytes were uploaded, once, with the server's key.
      expect(uploaded).toHaveLength(2);
      expect(uploaded).toEqual(
        expect.arrayContaining([
          { url: storedUrl(SOFA_IMAGE), type: "image/jpeg", falKey: FAL },
          { url: storedUrl(LAMP_IMAGE), type: "image/jpeg", falKey: FAL },
        ]),
      );
      expect(calls).toHaveLength(1);
      expect(calls[0].photoUrl).toBe(PHOTO_URL);
      expect(calls[0].referenceUrls).toEqual([storedUrl(SOFA_IMAGE), storedUrl(LAMP_IMAGE)]);
      // The image service cannot reach this site on a preview or on localhost.
      for (const url of calls[0].referenceUrls) {
        expect(url).not.toContain(siteConfig.url);
        expect(url).not.toContain("catalog-demo");
      }
    });

    it("puts the stored packshots after the user's reference picture", async () => {
      const { render, calls } = fakeRender();
      const { storeProductImage } = storageBackedStore();
      await run(
        "render_room",
        sofaAndLamp,
        context({
          // No tool takes both yet; the order must hold when one does.
          tool: { ...tool("interior-design"), acceptsReference: true },
          attachments: withPhoto({ referenceUrl: REFERENCE_URL }),
          render,
          storeProductImage,
        }),
      );

      expect(calls[0].referenceUrls).toEqual([
        REFERENCE_URL,
        storedUrl(SOFA_IMAGE),
        storedUrl(LAMP_IMAGE),
      ]);
    });

    it("reuses the stored URLs for a second render instead of uploading again", async () => {
      const { render, calls } = fakeRender();
      const { storeProductImage, uploaded } = storageBackedStore();

      await run("render_room", sofaAndLamp, context({ render, storeProductImage }));
      await run("render_room", sofaAndLamp, context({ render, storeProductImage }));

      expect(uploaded).toHaveLength(2);
      expect(calls).toHaveLength(2);
      expect(calls[1].referenceUrls).toEqual([storedUrl(SOFA_IMAGE), storedUrl(LAMP_IMAGE)]);
    });

    it("uploads again once the remembered URL has expired", async () => {
      const { render, calls } = fakeRender();
      const { storeProductImage, uploaded, clock } = storageBackedStore();

      await run("render_room", sofaAndLamp, context({ render, storeProductImage }));
      clock.now += PRODUCT_IMAGE_CACHE_MS;
      await run("render_room", sofaAndLamp, context({ render, storeProductImage }));

      expect(uploaded).toHaveLength(4);
      expect(calls[0].referenceUrls).toEqual([storedUrl(SOFA_IMAGE), storedUrl(LAMP_IMAGE)]);
      expect(calls[1].referenceUrls).toEqual([storedUrl(SOFA_IMAGE, 2), storedUrl(LAMP_IMAGE, 2)]);
    });

    it("refuses a product whose picture is a path out of the catalogue folder, without rendering", async () => {
      for (const image of [
        "/catalog-demo/../../.env.local",
        "/catalog-demo/../../package.json",
        "/etc/passwd",
        "../../package.json",
      ]) {
        const { render, calls } = fakeRender();
        const { storeProductImage, uploaded } = storageBackedStore();
        const { events, result } = await run(
          "render_room",
          sofaAndLamp,
          context({
            catalog: catalogWithImage("chrome-arc-floor-lamp-gb", image),
            render,
            storeProductImage,
          }),
        );

        expect(result.isError, image).toBe(true);
        expect(result.content, image).toMatch(/nothing was rendered/i);
        expect(result.content, image).toContain("chrome-arc-floor-lamp-gb");
        expect(result.content, image).not.toContain("navy-velvet-sofa-gb");
        // The path itself is not the model's business.
        expect(result.content, image).not.toContain(image);
        expect(calls, image).toHaveLength(0);
        // Nothing is uploaded either, not even the good product's picture.
        expect(uploaded, image).toHaveLength(0);
        expect(events, image).toEqual([]);
      }
    });

    it("refuses a product whose picture is an http:// URL, without rendering", async () => {
      const { render, calls } = fakeRender();
      const { storeProductImage, uploaded } = storageBackedStore();
      const { events, result } = await run(
        "render_room",
        sofaAndLamp,
        context({
          catalog: catalogWithImage("navy-velvet-sofa-gb", "http://cdn.retailer.example/sofa.jpg"),
          render,
          storeProductImage,
        }),
      );

      expect(result.isError).toBe(true);
      expect(result.content).toMatch(/nothing was rendered/i);
      expect(result.content).toContain("navy-velvet-sofa-gb");
      expect(calls).toHaveLength(0);
      expect(uploaded).toHaveLength(0);
      expect(events).toEqual([]);
    });

    it("passes an https:// product picture through untouched, without uploading it", async () => {
      const remote = "https://cdn.retailer.example/p/navy-sofa.jpg?w=1600";
      const { render, calls } = fakeRender();
      const { storeProductImage, uploaded } = storageBackedStore();
      const { result } = await run(
        "render_room",
        sofaAndLamp,
        context({
          catalog: catalogWithImage("navy-velvet-sofa-gb", remote),
          render,
          storeProductImage,
        }),
      );

      expect(result.isError).toBe(false);
      // Only the lamp, a local file, is uploaded.
      expect(uploaded).toHaveLength(1);
      expect(calls[0].referenceUrls).toEqual([remote, storedUrl(LAMP_IMAGE)]);
    });

    it("reports a failed upload of a packshot as a tool error, with no picture and no detail", async () => {
      const { render, calls } = fakeRender();
      const { storeProductImage } = fakeProductImageStore(
        new Error("fal storage 500 at storage.ts:13 key=fal-secret"),
      );
      const { events, result } = await run(
        "render_room",
        sofaAndLamp,
        context({ render, storeProductImage }),
      );

      expect(result.isError).toBe(true);
      expect(result.content).not.toContain("fal-secret");
      expect(result.content).not.toContain("storage.ts");
      expect(calls).toHaveLength(0);
      expect(events).toEqual([{ type: "status", message: "Rendering the room" }]);
      const logLines = logged.mock.calls.map((call) => call.join(" ")).join("\n");
      expect(logLines).not.toContain("fal-secret");
    });
  });
});

// Accounts plan, Task 3: the quota and the spend cap are asked again right
// before the image call, and a finished render is handed to the caller.
describe("render_room hooks", () => {
  const input = { instruction: "Add a sofa.", products: [{ id: "navy-velvet-sofa-gb" }] };

  it("asks beforeRender after its own checks and right before the image call", async () => {
    const order: string[] = [];
    const { render } = fakeRender();
    const ctx = context({
      render: async (request) => {
        order.push("render");
        return render(request);
      },
      beforeRender: async () => {
        order.push("before");
        return null;
      },
    });

    const { result } = await run("render_room", input, ctx);

    expect(result.isError).toBe(false);
    expect(order).toEqual(["before", "render"]);
  });

  it("does not ask beforeRender for a call it refuses itself", async () => {
    const beforeRender = vi.fn(async () => null);

    await run("render_room", input, context({ attachments: noPhoto, beforeRender }));
    await run("render_room", { instruction: "x", products: [{ id: "nope" }] }, context({ beforeRender }));

    expect(beforeRender).not.toHaveBeenCalled();
  });

  it("makes no image request when beforeRender refuses, tells the user why and asks the loop to stop", async () => {
    const { render, calls } = fakeRender();
    const { storeProductImage, stored } = fakeProductImageStore();
    const ctx = context({
      render,
      storeProductImage,
      beforeRender: async () => ({ reason: "paused", message: "The tools are paused for today." }),
    });

    const { events, result } = await run("render_room", input, ctx);

    expect(calls).toHaveLength(0);
    expect(stored).toHaveLength(0);
    expect(events).toEqual([{ type: "limit", reason: "paused", message: "The tools are paused for today." }]);
    expect(result.isError).toBe(true);
    expect(result.stop).toBe(true);
  });

  it("hands a finished render to afterRender before it is shown, and shows the saved design's id", async () => {
    const seen: unknown[] = [];
    const ctx = context({
      afterRender: async (rendered) => {
        seen.push(rendered);
        return { designId: "11111111-2222-4333-8444-555555555555" };
      },
    });

    const { events, result } = await run("render_room", input, ctx);

    expect(result.isError).toBe(false);
    expect(seen).toEqual([
      {
        imageUrl: RENDER_URL,
        photoUrl: PHOTO_URL,
        items: [expect.objectContaining({ productId: "navy-velvet-sofa-gb", quantity: 1 })],
        total: demoCatalog.get("navy-velvet-sofa-gb")!.price,
        currency: "GBP",
      },
    ]);
    expect(events.at(-1)).toMatchObject({
      type: "render",
      imageUrl: RENDER_URL,
      designId: "11111111-2222-4333-8444-555555555555",
    });
  });

  it("shows the picture afterRender gives in place of the image service's, marked as a preview", async () => {
    const ctx = context({
      afterRender: async () => ({ designId: "d1", imageUrl: "/api/designs/d1/picture?kind=render", preview: true }),
    });
    const { events } = await run("render_room", input, ctx);
    expect(events.at(-1)).toMatchObject({
      type: "render",
      imageUrl: "/api/designs/d1/picture?kind=render",
      designId: "d1",
      preview: true,
    });
    expect(JSON.stringify(events)).not.toContain(RENDER_URL);
  });

  it("still shows the picture when afterRender fails or saves nothing", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = await run(
      "render_room",
      input,
      context({
        afterRender: async () => {
          throw new Error("https://v3.fal.media/files/secret/render.jpg could not be stored");
        },
      }),
    );
    const nothing = await run("render_room", input, context({ afterRender: async () => ({ designId: null }) }));

    for (const { events, result } of [failing, nothing]) {
      expect(result.isError).toBe(false);
      const shown = events.at(-1);
      expect(shown).toMatchObject({ type: "render", imageUrl: RENDER_URL });
      expect(shown).not.toHaveProperty("designId");
    }
    // The failure is logged by its kind, never with the picture's address.
    expect(logged).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logged.mock.calls)).not.toContain("fal.media");
    logged.mockRestore();
  });

  it("does not call afterRender when the render failed", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const afterRender = vi.fn(async () => ({ designId: null }));

    await run("render_room", input, context({ render: fakeRender(new Error("down")).render, afterRender }));

    expect(afterRender).not.toHaveBeenCalled();
    logged.mockRestore();
  });
});

describe("executeServerTool", () => {
  it("returns an error for a tool it does not have", async () => {
    const { events, result } = await run("delete_everything", {}, context());
    expect(result.isError).toBe(true);
    expect(result.content).toContain("delete_everything");
    expect(events).toEqual([]);
  });

  it("accepts a tool name that differs only in letter case", async () => {
    const { result } = await run("Search_Catalog", { category: "sofa" }, context());
    expect(result.isError).toBe(false);
  });
});
