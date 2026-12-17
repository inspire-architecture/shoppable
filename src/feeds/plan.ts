import type { FeedProduct } from "./types";

// What an import will change, worked out without touching the database, so
// it can be tested and shown in a dry run before anything is written.

export type StoredProduct = {
  id: string;
  source: string;
  sourceProductId: string;
  merchantId: string;
  country: string;
  priceMinor: number | null;
  currency: string;
  availability: string;
  active: boolean;
};

export type PriceRow = { sourceProductId: string; priceMinor: number; currency: string; availability: string };

export type WritePlan = {
  /** Merchants not stored yet. Existing merchants are never changed by an import. */
  merchants: { id: string; name: string; country: string; currency: string }[];
  upserts: FeedProduct[];
  priceRows: PriceRow[];
  /** Stored product ids to switch off. */
  deactivate: string[];
  /** Merchants whose deactivation was skipped because too few rows came through. */
  guarded: { merchantId: string; valid: number; active: number }[];
  counts: { new: number; updated: number; unchanged: number; priceChanges: number };
};

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * `stored` holds the stored rows of the same source and market for the
 * merchants in `products`. Products of other merchants are never touched.
 */
export function planWrites(
  products: FeedProduct[],
  stored: StoredProduct[],
  knownMerchantIds: ReadonlySet<string>,
  options: { force: boolean },
): WritePlan {
  const sorted = [...products].sort((a, b) => byText(a.sourceProductId, b.sourceProductId));
  const storedById = new Map(stored.map((s) => [s.sourceProductId, s]));
  const plan: WritePlan = {
    merchants: [],
    upserts: [],
    priceRows: [],
    deactivate: [],
    guarded: [],
    counts: { new: 0, updated: 0, unchanged: 0, priceChanges: 0 },
  };

  const newMerchants = new Map<string, WritePlan["merchants"][number]>();
  for (const p of sorted) {
    if (!knownMerchantIds.has(p.merchantId) && !newMerchants.has(p.merchantId)) {
      newMerchants.set(p.merchantId, { id: p.merchantId, name: p.merchantName, country: p.country, currency: p.currency });
    }
    plan.upserts.push(p);
    const before = storedById.get(p.sourceProductId);
    const row: PriceRow = {
      sourceProductId: p.sourceProductId,
      priceMinor: p.priceMinor,
      currency: p.currency,
      availability: p.availability,
    };
    if (before === undefined) {
      plan.counts.new++;
      plan.priceRows.push(row);
      continue;
    }
    const priceChanged = before.priceMinor !== p.priceMinor || before.currency !== p.currency;
    const changed = priceChanged || before.availability !== p.availability || !before.active;
    if (!changed) {
      plan.counts.unchanged++;
      continue;
    }
    plan.counts.updated++;
    if (before.priceMinor !== p.priceMinor) plan.counts.priceChanges++;
    plan.priceRows.push(row);
  }
  plan.merchants = [...newMerchants.values()].sort((a, b) => byText(a.id, b.id));

  const inFeed = new Set(sorted.map((p) => p.sourceProductId));
  const merchants = [...new Set(sorted.map((p) => p.merchantId))].sort(byText);
  for (const merchantId of merchants) {
    const active = stored.filter((s) => s.merchantId === merchantId && s.active);
    const valid = sorted.filter((p) => p.merchantId === merchantId).length;
    const missing = active.filter((s) => !inFeed.has(s.sourceProductId));
    if (missing.length === 0) continue;
    if (valid * 2 < active.length && !options.force) {
      plan.guarded.push({ merchantId, valid, active: active.length });
      continue;
    }
    plan.deactivate.push(...missing.map((s) => s.id));
  }
  plan.deactivate.sort(byText);
  return plan;
}
