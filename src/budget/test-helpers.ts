// Builders for the budget engine's tests. Not used by the site.
import { money } from "./money";
import type { Brief, Candidate } from "./types";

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
