import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describeFailure } from "@/agent/log";
import { readAuthEnv } from "@/auth/env";
import { createServiceSupabase } from "@/auth/server";
import { demoCatalog } from "./demo";
import { type LiveMarket, liveMarkets, maxAgeDays } from "./live-markets";
import { type Catalog, type CatalogQuery, type Product, productCategories } from "./types";

// The catalogue of one market: the products imported from retailer feeds
// (scripts/import-feed.ts) when the market is switched on in
// LIVE_CATALOG_MARKETS, otherwise the demo catalogue. The two are never mixed.
// A snapshot is read at most every five minutes and answers synchronously,
// like the demo catalogue, so the agents and the budget engine need no change.

type Env = Record<string, string | undefined>;

/** One product row as the database returns it, with its merchant. */
export type LiveRow = {
  id: string;
  name: string;
  category: string;
  currency: string;
  price_minor: number | null;
  delivery_cost_minor: number | null;
  availability: string;
  width_cm: number | null;
  images: string[];
  product_url: string;
  affiliate_url: string | null;
  merchant_id: string;
  merchants: { name: string; delivery_fee_minor: number | null } | null;
};

export type FetchRows = (market: LiveMarket, since: Date) => Promise<LiveRow[]>;

type Deps = { env?: Env; fetchRows?: FetchRows; now?: () => Date };

const CACHE_MS = 5 * 60_000;
/** A read that takes longer is given up, so a hanging database cannot hold up a page. */
const READ_TIMEOUT_MS = 8_000;
/** While reads fail, the last snapshot is offered for at most this long after it was read. */
const STALE_MS = 60 * 60_000;
const MAX_ROWS = 10_000;
const PAGE = 1000;
const DEFAULT_LIMIT = 8;
const CURRENCY: Record<LiveMarket, Product["currency"]> = { GB: "GBP", DE: "EUR" };

/** `at`: the last attempt to read; `readAt`: when `catalog` was read (null for a fallback). */
type Entry = { catalog: Catalog; at: number; readAt: number | null };
const cache = new Map<LiveMarket, Entry>();
const pending = new Map<LiveMarket, Promise<Catalog>>();
const liveSnapshots = new WeakSet<Catalog>();

/** For tests. */
export function clearCatalogCache(): void {
  cache.clear();
  pending.clear();
}

/** Whether a catalogue holds real products from retailer feeds. */
export function isLive(catalog: Catalog): boolean {
  return liveSnapshots.has(catalog);
}

export async function loadCatalog(market: LiveMarket, deps: Deps = {}): Promise<Catalog> {
  const env = deps.env ?? process.env;
  if (!liveMarkets(env).has(market)) {
    return demoCatalog;
  }
  const fetchRows = deps.fetchRows ?? supabaseRows(env);
  if (fetchRows === null) {
    return demoCatalog;
  }
  const now = (deps.now ?? (() => new Date()))();
  const cached = cache.get(market);
  if (cached !== undefined && now.getTime() - cached.at < CACHE_MS) {
    return cached.catalog;
  }
  const running = pending.get(market);
  if (running !== undefined) {
    return running;
  }
  const load = (async () => {
    try {
      const since = new Date(now.getTime() - maxAgeDays(env) * 86_400_000);
      const rows = await withTimeout(fetchRows(market, since), READ_TIMEOUT_MS);
      const products = rows.flatMap((row) => toProduct(row, market));
      const catalog = products.length === 0 ? demoCatalog : snapshot(products);
      cache.set(market, { catalog, at: now.getTime(), readAt: now.getTime() });
      return catalog;
    } catch (error) {
      // The last snapshot while it is recent, else the demo catalogue; either is
      // kept for the usual five minutes, so an outage is retried and logged
      // once per five minutes, not on every request.
      const recent =
        cached !== undefined && cached.readAt !== null && now.getTime() - cached.readAt <= STALE_MS ? cached : null;
      const fallback = recent?.catalog ?? demoCatalog;
      // Never the error's message: it can quote the request.
      console.error(
        `[catalog] products for ${market} could not be read (${describeFailure(error)}); showing the ${
          recent === null ? "demo catalogue" : "last products read"
        }`,
      );
      cache.set(market, { catalog: fallback, at: now.getTime(), readAt: recent?.readAt ?? null });
      return fallback;
    } finally {
      pending.delete(market);
    }
  })();
  pending.set(market, load);
  return load;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(Object.assign(new Error("read timed out"), { name: "CatalogTimeout" })),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function isHttps(url: string | null | undefined): url is string {
  return typeof url === "string" && URL.canParse(url) && new URL(url).protocol === "https:";
}

/** A row as a Product, or nothing when it cannot be priced or shown in this market. */
function toProduct(row: LiveRow, market: LiveMarket): Product[] {
  const category = (productCategories as readonly string[]).includes(row.category)
    ? (row.category as Product["category"])
    : null;
  const priceMinor = row.price_minor;
  const image = row.images[0];
  if (
    category === null ||
    priceMinor === null ||
    !Number.isSafeInteger(priceMinor) ||
    priceMinor <= 0 ||
    row.currency !== CURRENCY[market] ||
    !isHttps(image)
  ) {
    return [];
  }
  const delivery: Product["delivery"] =
    row.delivery_cost_minor === null
      ? { kind: "unknown" }
      : row.delivery_cost_minor === 0
        ? { kind: "free" }
        : { kind: "known", minor: row.delivery_cost_minor };
  const availability = row.availability === "in-stock" || row.availability === "out-of-stock" ? row.availability : "unknown";
  return [
    {
      id: row.id,
      name: row.name,
      category,
      market,
      currency: CURRENCY[market],
      price: priceMinor / 100,
      priceMinor,
      widthCm: row.width_cm === null ? null : Number(row.width_cm),
      styles: [],
      image,
      retailer: row.merchants?.name ?? null,
      url: isHttps(row.affiliate_url) ? row.affiliate_url : isHttps(row.product_url) ? row.product_url : null,
      illustrative: false,
      delivery,
      availability,
      merchantId: row.merchant_id,
      merchantFeeMinor: row.merchants?.delivery_fee_minor ?? null,
    },
  ];
}

function copy(product: Product): Product {
  return {
    ...product,
    styles: [...product.styles],
    ...(product.delivery ? { delivery: { ...product.delivery } } : {}),
  };
}

function matches(product: Product, q: CatalogQuery, words: string[]): boolean {
  if (product.market !== q.market) return false;
  if (q.category !== undefined && product.category !== q.category) return false;
  if (q.maxPrice !== undefined && product.price > q.maxPrice) return false;
  if (q.style !== undefined && !product.styles.includes(q.style)) return false;
  const name = product.name.toLowerCase();
  return words.every((word) => name.includes(word));
}

/** The same search as the demo catalogue: cheapest first, the id settling equal prices. */
function snapshot(products: Product[]): Catalog {
  const sorted = [...products].sort(
    (a, b) => (a.priceMinor ?? 0) - (b.priceMinor ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  const byId = new Map(sorted.map((product) => [product.id, product]));
  const catalog: Catalog = {
    search(q) {
      const limit = Math.max(0, Math.floor(q.limit ?? DEFAULT_LIMIT));
      const words = (q.text ?? "").toLowerCase().split(/\s+/).filter(Boolean);
      return sorted
        .filter((product) => matches(product, q, words))
        .slice(0, limit)
        .map(copy);
    },
    get(id) {
      const product = byId.get(id);
      return product ? copy(product) : undefined;
    },
  };
  liveSnapshots.add(catalog);
  return catalog;
}

const COLUMNS =
  "id, name, category, currency, price_minor, delivery_cost_minor, availability, width_cm, images, product_url, affiliate_url, merchant_id, merchants!inner(name, delivery_fee_minor)";

/** Reads sellable rows with the service role, or null while Supabase is not configured. */
function supabaseRows(env: Env): FetchRows | null {
  const authEnv = readAuthEnv(env);
  const client = authEnv === null ? null : createServiceSupabase(authEnv);
  return client === null ? null : (market, since) => readRows(client, market, since);
}

async function readRows(client: SupabaseClient, market: LiveMarket, since: Date): Promise<LiveRow[]> {
  const rows: LiveRow[] = [];
  // Page by page: the API returns at most 1000 rows per request.
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await client
      .from("products")
      .select(COLUMNS)
      .eq("active", true)
      .eq("merchants.active", true)
      .eq("country", market)
      .gte("last_verified_at", since.toISOString())
      .not("price_minor", "is", null)
      .order("price_minor", { ascending: true })
      .order("id", { ascending: true })
      .range(from, Math.min(from + PAGE, MAX_ROWS) - 1)
      .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
    if (error) {
      throw Object.assign(new Error("products query failed"), { name: "CatalogReadError" });
    }
    const page = (data ?? []) as unknown as LiveRow[];
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rows;
}
