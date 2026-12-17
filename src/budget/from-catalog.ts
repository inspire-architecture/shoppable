import type { Product } from "@/catalog/types";
import type { Candidate } from "./types";

const DEFAULT_SCORE = 50;

/**
 * A catalogue product as an engine candidate. A product from a retailer feed
 * brings its exact price in minor units and what the feed said about
 * delivery, stock and the merchant. A demo product's price is in whole major
 * units, and it states no delivery cost, stock or merchant fee, so those stay
 * unknown rather than being filled in.
 */
export function toCandidate(p: Product, scores: { style?: number; quality?: number } = {}): Candidate {
  return {
    productId: p.id,
    merchantId: p.merchantId ?? p.retailer,
    name: p.name,
    category: p.category,
    currency: p.currency,
    priceMinor: p.priceMinor ?? p.price * 100,
    delivery: p.delivery ?? { kind: "unknown" },
    merchantFeeMinor: p.merchantFeeMinor ?? null,
    widthCm: p.widthCm,
    availability: p.availability ?? "unknown",
    // Shelf prices in the UK and Germany include VAT.
    taxIncluded: true,
    illustrative: p.illustrative,
    styleScore: scores.style ?? DEFAULT_SCORE,
    qualityScore: scores.quality ?? DEFAULT_SCORE,
  };
}
