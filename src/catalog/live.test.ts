// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { demoCatalog } from "./demo";
import { clearCatalogCache, isLive, type LiveRow, loadCatalog } from "./live";

const NOW = new Date("2026-12-17T12:00:00Z");
const ON = { LIVE_CATALOG_MARKETS: "DE" };

function row(over: Partial<LiveRow> = {}): LiveRow {
  return {
    id: "6f1c2b9e-0000-4000-8000-000000000001",
    name: "Samtsofa Oslo",
    category: "sofa",
    currency: "EUR",
    price_minor: 89900,
    delivery_cost_minor: null,
    availability: "in-stock",
    width_cm: 214,
    images: ["https://img.example/sofa.jpg", "https://img.example/sofa-2.jpg"],
    product_url: "https://musterhaus.example/sofa",
    affiliate_url: "https://www.awin1.com/cread.php?p=1",
    merchant_id: "awin-501",
    merchants: { name: "Musterhaus Möbel", delivery_fee_minor: 4900 },
    ...over,
  };
}

function deps(rows: LiveRow[] | (() => Promise<LiveRow[]>), env: Record<string, string> = ON) {
  const fetchRows = vi.fn(typeof rows === "function" ? rows : async () => rows);
  let now = NOW;
  return {
    fetchRows,
    advance(ms: number) {
      now = new Date(now.getTime() + ms);
    },
    deps: { env, fetchRows, now: () => now },
  };
}

beforeEach(() => clearCatalogCache());
afterEach(() => vi.restoreAllMocks());

describe("loadCatalog: when the demo catalogue is used", () => {
  it("uses the demo catalogue for a market that is not switched on, without reading the database", async () => {
    const d = deps([row()], { LIVE_CATALOG_MARKETS: "GB" });
    expect(await loadCatalog("DE", d.deps)).toBe(demoCatalog);
    expect(d.fetchRows).not.toHaveBeenCalled();
  });

  it("uses the demo catalogue when the market is on but Supabase is not configured", async () => {
    expect(await loadCatalog("DE", { env: ON, now: () => NOW })).toBe(demoCatalog);
  });

  it("uses the demo catalogue, never an empty one, when the market is on with no sellable products", async () => {
    const catalog = await loadCatalog("DE", deps([]).deps);
    expect(catalog).toBe(demoCatalog);
    expect(isLive(catalog)).toBe(false);
  });
});

describe("loadCatalog: a market switched on", () => {
  it("market on with rows: only live products, none from the demo", async () => {
    const catalog = await loadCatalog("DE", deps([row()]).deps);
    expect(isLive(catalog)).toBe(true);
    expect(catalog.get("mustard-velvet-sofa-gb")).toBeUndefined();
    expect(catalog.search({ market: "DE" }).map((p) => p.id)).toEqual([row().id]);
  });

  it("maps a row to a Product exactly", async () => {
    const catalog = await loadCatalog("DE", deps([row()]).deps);
    expect(catalog.get(row().id)).toEqual({
      id: "6f1c2b9e-0000-4000-8000-000000000001",
      name: "Samtsofa Oslo",
      category: "sofa",
      market: "DE",
      currency: "EUR",
      price: 899,
      priceMinor: 89900,
      widthCm: 214,
      styles: [],
      image: "https://img.example/sofa.jpg",
      retailer: "Musterhaus Möbel",
      url: "https://www.awin1.com/cread.php?p=1",
      illustrative: false,
      delivery: { kind: "unknown" },
      availability: "in-stock",
      merchantId: "awin-501",
      merchantFeeMinor: 4900,
    });
  });

  it("reads delivery as free, known or unknown and falls back to the product link", async () => {
    const catalog = await loadCatalog(
      "DE",
      deps([
        row({ id: "a", delivery_cost_minor: 0, affiliate_url: null }),
        row({ id: "b", delivery_cost_minor: 1990, merchants: { name: "M", delivery_fee_minor: null } }),
      ]).deps,
    );
    expect(catalog.get("a")).toMatchObject({ delivery: { kind: "free" }, url: "https://musterhaus.example/sofa" });
    expect(catalog.get("b")).toMatchObject({ delivery: { kind: "known", minor: 1990 }, merchantFeeMinor: null });
  });

  it("leaves out rows that could not be shown or priced", async () => {
    const catalog = await loadCatalog(
      "DE",
      deps([
        row({ id: "no-price", price_minor: null }),
        row({ id: "no-image", images: [] }),
        row({ id: "http-image", images: ["http://img.example/x.jpg"] }),
        row({ id: "pounds", currency: "GBP" }),
        row({ id: "lamp-shop", category: "fridge" }),
        row({ id: "ok" }),
      ]).deps,
    );
    expect(catalog.search({ market: "DE", limit: 50 }).map((p) => p.id)).toEqual(["ok"]);
  });

  it("passes since = now − maxAgeDays", async () => {
    const d = deps([row()], { ...ON, LIVE_CATALOG_MAX_AGE_DAYS: "3" });
    await loadCatalog("DE", d.deps);
    expect(d.fetchRows).toHaveBeenCalledWith("DE", new Date("2026-12-14T12:00:00Z"));
  });

  it("search keeps today's semantics", async () => {
    const catalog = await loadCatalog(
      "DE",
      deps([
        row({ id: "sofa-big", name: "Ecksofa Bergen", price_minor: 129900 }),
        row({ id: "sofa-small", name: "Sofa Oslo klein", price_minor: 49900 }),
        row({ id: "chair", name: "Stuhl Oslo", category: "chair", price_minor: 9900 }),
        row({ id: "sofa-mid", name: "Sofa Oslo", price_minor: 79900 }),
      ]).deps,
    );
    const ids = (q: Parameters<typeof catalog.search>[0]) => catalog.search(q).map((p) => p.id);
    expect(ids({ market: "DE" })).toEqual(["chair", "sofa-small", "sofa-mid", "sofa-big"]);
    expect(ids({ market: "DE", category: "sofa" })).toEqual(["sofa-small", "sofa-mid", "sofa-big"]);
    expect(ids({ market: "DE", maxPrice: 799 })).toEqual(["chair", "sofa-small", "sofa-mid"]);
    expect(ids({ market: "DE", text: "OSLO sofa" })).toEqual(["sofa-small", "sofa-mid"]);
    expect(ids({ market: "DE", limit: 2 })).toEqual(["chair", "sofa-small"]);
    expect(ids({ market: "GB" })).toEqual([]);
    expect(ids({ market: "DE", style: "japandi" })).toEqual([]);
  });

  it("hands out copies, so a caller cannot change the snapshot", async () => {
    const catalog = await loadCatalog("DE", deps([row()]).deps);
    catalog.get(row().id)!.styles.push("japandi");
    catalog.search({ market: "DE" })[0].name = "changed";
    expect(catalog.get(row().id)).toMatchObject({ styles: [], name: "Samtsofa Oslo" });
  });
});

describe("loadCatalog: the cache", () => {
  it("reads the database once within 5 minutes and again after", async () => {
    const d = deps([row()]);
    await loadCatalog("DE", d.deps);
    d.advance(4 * 60_000);
    await loadCatalog("DE", d.deps);
    expect(d.fetchRows).toHaveBeenCalledTimes(1);
    d.advance(60_001);
    await loadCatalog("DE", d.deps);
    expect(d.fetchRows).toHaveBeenCalledTimes(2);
  });

  it("keeps the last snapshot when a later read fails", async () => {
    let fail = false;
    const d = deps(async () => {
      if (fail) throw new Error("connection refused");
      return [row()];
    });
    const first = await loadCatalog("DE", d.deps);
    fail = true;
    d.advance(6 * 60_000);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await loadCatalog("DE", d.deps)).toBe(first);
  });

  it("uses the demo catalogue and logs once when the first read fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = deps(async () => {
      throw new Error("connection refused");
    });
    expect(await loadCatalog("DE", d.deps)).toBe(demoCatalog);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("does not read again for 5 minutes after a failed first read, and logs it once", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = deps(async () => {
      throw new Error("connection refused");
    });
    await loadCatalog("DE", d.deps);
    d.advance(60_000);
    expect(await loadCatalog("DE", d.deps)).toBe(demoCatalog);
    expect(d.fetchRows).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
    d.advance(5 * 60_000);
    await loadCatalog("DE", d.deps);
    expect(d.fetchRows).toHaveBeenCalledTimes(2);
  });

  it("stops offering a snapshot more than an hour old while reads keep failing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let fail = false;
    const d = deps(async () => {
      if (fail) throw new Error("connection refused");
      return [row()];
    });
    const first = await loadCatalog("DE", d.deps);
    fail = true;
    d.advance(30 * 60_000);
    expect(await loadCatalog("DE", d.deps)).toBe(first);
    d.advance(31 * 60_000);
    expect(await loadCatalog("DE", d.deps)).toBe(demoCatalog);
  });

  it("does not wait for a database that does not answer", async () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(console, "error").mockImplementation(() => {});
      const d = deps(() => new Promise<LiveRow[]>(() => {}));
      const loading = loadCatalog("DE", d.deps);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(await loading).toBe(demoCatalog);
    } finally {
      vi.useRealTimers();
    }
  });
});
