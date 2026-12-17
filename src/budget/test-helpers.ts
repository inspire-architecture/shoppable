// Builders for the budget engine's tests. Not used by the site.
import { money } from "./money";
import type { PackageResult } from "./optimize";
import type { Brief, Candidate } from "./types";
import { heroCategories } from "./weights";

/** A valid, in-stock EUR sofa at 500.00 with known delivery of 49.00. */
export function candidate(overrides: Partial<Candidate> = {}): Candidate {
  return {
    productId: "sofa-a",
    merchantId: "merchant-a",
    name: "Sofa A",
    category: "sofa",
    currency: "EUR",
    priceMinor: 50000,
    delivery: { kind: "known", minor: 4900 },
    merchantFeeMinor: null,
    widthCm: 200,
    availability: "in-stock",
    taxIncluded: true,
    illustrative: false,
    styleScore: 70,
    qualityScore: 70,
    ...overrides,
  };
}

/** A living room in Germany with a 1 000.00 budget and a sofa required. */
export function brief(overrides: Partial<Brief> = {}): Brief {
  return {
    budget: money(100000, "EUR"),
    reserveBasisPoints: 500,
    country: "DE",
    roomType: "Living room",
    required: [{ category: "sofa", priority: 1, quantity: 1 }],
    optional: [],
    preserved: [],
    wallLengthCm: null,
    ...overrides,
  };
}

/** A living room needing a sofa and a table, with a lamp and a rug if the budget allows. */
export function livingRoom(overrides: Partial<Brief> = {}): Brief {
  return brief({
    required: [
      { category: "sofa", priority: 1, quantity: 1 },
      { category: "table", priority: 2, quantity: 1 },
    ],
    optional: [
      { category: "lighting", priority: 3, quantity: 1 },
      { category: "rug", priority: 4, quantity: 1 },
    ],
    ...overrides,
  });
}

type Spec = [id: string, category: Candidate["category"], price: number | null, style: number, quality: number, delivery?: number];

const LIVING_ROOM: Spec[] = [
  ["sofa-cheap", "sofa", 39900, 62, 50],
  ["sofa-mid", "sofa", 89900, 80, 75, 4900],
  ["sofa-luxury", "sofa", 189900, 92, 95],
  ["sofa-ugly", "sofa", 29900, 40, 40],
  ["sofa-no-price", "sofa", null, 90, 90],
  ["table-pine", "table", 7900, 60, 45],
  ["table-oak", "table", 24900, 85, 80, 1500],
  ["table-marble", "table", 59900, 90, 90],
  ["lamp-basic", "lighting", 2900, 60, 50],
  ["lamp-arc", "lighting", 18900, 85, 80],
  ["lamp-designer", "lighting", 49900, 95, 95],
  ["rug-jute", "rug", 6900, 70, 60],
  ["rug-wool", "rug", 29900, 88, 85],
];

/** Sofas, tables, lamps and rugs at varied prices and scores, all from different merchants. */
export function livingRoomCandidates(): Candidate[] {
  return LIVING_ROOM.map(([productId, category, priceMinor, styleScore, qualityScore, delivery]) =>
    candidate({
      productId,
      merchantId: `m-${productId}`,
      name: productId,
      category,
      priceMinor,
      styleScore,
      qualityScore,
      delivery: delivery === undefined ? { kind: "free" } : { kind: "known", minor: delivery },
    }),
  );
}

/** A sofa and a table from one merchant that charges a fee per order, and a cheaper sofa elsewhere. */
export function twoItemsSameMerchant({ feeMinor }: { feeMinor: number }): Candidate[] {
  const free = { kind: "free" } as const;
  return [
    candidate({ productId: "m-sofa", merchantId: "m", category: "sofa", priceMinor: 60000, delivery: free, merchantFeeMinor: feeMinor, styleScore: 90, qualityScore: 90 }),
    candidate({ productId: "m-table", merchantId: "m", category: "table", priceMinor: 30000, delivery: free, merchantFeeMinor: feeMinor, styleScore: 80, qualityScore: 80 }),
    candidate({ productId: "n-sofa", merchantId: "n", category: "sofa", priceMinor: 40000, delivery: free, styleScore: 60, qualityScore: 60 }),
  ];
}

/** What a package spends on the room type's hero pieces. */
export function heroSpend(p: PackageResult, roomType: Brief["roomType"] = "Living room"): number {
  const heroes = heroCategories(roomType);
  return p.lines.filter((l) => heroes.has(l.category)).reduce((s, l) => s + l.lineTotalMinor, 0);
}

/** A deterministic shuffle (mulberry32), so a failing order can be replayed. */
export function shuffle<T>(items: T[], seed: number): T[] {
  let a = seed >>> 0;
  const random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
