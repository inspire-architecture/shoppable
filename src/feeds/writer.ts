import type { SupabaseClient } from "@supabase/supabase-js";
import type { StoredProduct, WritePlan } from "./plan";
import type { FeedProduct } from "./types";

// Applies a write plan. The database sits behind a small interface, so the
// order and batching are tested without a database, and the Supabase version
// is exercised end to end.

const BATCH = 500;

export type ProductRow = ReturnType<typeof toProductRow>;
export type PriceInsert = { product_id: string; price_minor: number; currency: string; availability: string; observed_at: string };

export type FeedDb = {
  loadStored(source: string, country: string, merchantIds: string[]): Promise<StoredProduct[]>;
  knownMerchants(ids: string[]): Promise<Set<string>>;
  insertMerchants(rows: WritePlan["merchants"]): Promise<void>;
  /** Upserts on (source, source_product_id) and returns the stored ids. */
  upsertProducts(rows: ProductRow[]): Promise<{ id: string; sourceProductId: string }[]>;
  insertPrices(rows: PriceInsert[]): Promise<void>;
  deactivate(ids: string[]): Promise<void>;
};

export function toProductRow(p: FeedProduct, now: Date) {
  return {
    merchant_id: p.merchantId,
    country: p.country,
    source: p.source,
    source_product_id: p.sourceProductId,
    name: p.name,
    category: p.category,
    images: p.images,
    price_minor: p.priceMinor,
    original_price_minor: p.originalPriceMinor,
    currency: p.currency,
    width_cm: p.widthCm,
    depth_cm: p.depthCm,
    height_cm: p.heightCm,
    colour: p.colour,
    availability: p.availability,
    delivery_cost_minor: p.deliveryCostMinor,
    product_url: p.productUrl,
    affiliate_url: p.affiliateUrl,
    illustrative: false,
    active: true,
    last_verified_at: now.toISOString(),
    updated_at: now.toISOString(),
  };
}

function batches<T>(items: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += BATCH) out.push(items.slice(i, i + BATCH));
  return out;
}

export async function applyPlan(db: FeedDb, plan: WritePlan, now: Date): Promise<void> {
  if (plan.merchants.length > 0) await db.insertMerchants(plan.merchants);
  const ids = new Map<string, string>();
  for (const batch of batches(plan.upserts)) {
    for (const r of await db.upsertProducts(batch.map((p) => toProductRow(p, now)))) ids.set(r.sourceProductId, r.id);
  }
  const prices: PriceInsert[] = plan.priceRows.map((r) => {
    const id = ids.get(r.sourceProductId);
    if (id === undefined) throw new Error(`no stored id for product ${r.sourceProductId} after the upsert`);
    return {
      product_id: id,
      price_minor: r.priceMinor,
      currency: r.currency,
      availability: r.availability,
      observed_at: now.toISOString(),
    };
  });
  for (const batch of batches(prices)) await db.insertPrices(batch);
  for (const batch of batches(plan.deactivate)) await db.deactivate(batch);
}

function check(error: { message: string } | null, what: string): void {
  if (error) throw new Error(`${what} failed: ${error.message}`);
}

const PAGE = 1000;

export function supabaseFeedDb(client: SupabaseClient): FeedDb {
  return {
    async loadStored(source, country, merchantIds) {
      const out: StoredProduct[] = [];
      for (const ids of batches(merchantIds)) {
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await client
            .from("products")
            .select("id, source, source_product_id, merchant_id, country, price_minor, currency, availability, active")
            .eq("source", source)
            .eq("country", country)
            .in("merchant_id", ids)
            .order("id")
            .range(from, from + PAGE - 1);
          check(error, "reading stored products");
          for (const r of data ?? []) {
            out.push({
              id: r.id,
              source: r.source,
              sourceProductId: r.source_product_id,
              merchantId: r.merchant_id,
              country: r.country,
              priceMinor: r.price_minor === null ? null : Number(r.price_minor),
              currency: r.currency,
              availability: r.availability,
              active: r.active,
            });
          }
          if ((data ?? []).length < PAGE) break;
        }
      }
      return out;
    },
    async knownMerchants(ids) {
      const known = new Set<string>();
      for (const batch of batches(ids)) {
        const { data, error } = await client.from("merchants").select("id").in("id", batch);
        check(error, "reading merchants");
        for (const r of data ?? []) known.add(r.id);
      }
      return known;
    },
    async insertMerchants(rows) {
      // ignoreDuplicates: an existing merchant, and its active flag, is never changed.
      const { error } = await client.from("merchants").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
      check(error, "writing merchants");
    },
    async upsertProducts(rows) {
      const { data, error } = await client
        .from("products")
        .upsert(rows, { onConflict: "source,source_product_id" })
        .select("id, source_product_id");
      check(error, "writing products");
      return (data ?? []).map((r) => ({ id: r.id, sourceProductId: r.source_product_id }));
    },
    async insertPrices(rows) {
      const { error } = await client.from("product_prices").insert(rows);
      check(error, "writing price history");
    },
    async deactivate(ids) {
      const { error } = await client
        .from("products")
        .update({ active: false, updated_at: new Date().toISOString() })
        .in("id", ids);
      check(error, "deactivating products");
    },
  };
}
