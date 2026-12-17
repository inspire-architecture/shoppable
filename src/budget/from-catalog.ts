import type { Product } from "@/catalog/types";
import type { Candidate } from "./types";

const DEFAULT_SCORE = 50;

/**
 * A catalogue product as an engine candidate. Catalogue prices are whole
 * major units. The catalogue states no delivery cost, stock or merchant fee,
 * so those stay unknown rather than being filled in.
 */
export function toCandidate(p: Product, scores: { style?: number; quality?: number } = {}): Candidate {
  return {
    productId: p.id,
    merchantId: p.retailer,
    name: p.name,
    category: p.category,
    currency: p.currency,
    priceMinor: p.price * 100,
    delivery: { kind: "unknown" },
    merchantFeeMinor: null,
    widthCm: p.widthCm,
    availability: "unknown",
    // Shelf prices in the UK and Germany include VAT.
    taxIncluded: true,
    illustrative: p.illustrative,
    styleScore: scores.style ?? DEFAULT_SCORE,
    qualityScore: scores.quality ?? DEFAULT_SCORE,
  };
}
