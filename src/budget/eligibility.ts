import type { Brief, Candidate, Eligible, Exclusion, ExclusionReason, SizeStatus } from "./types";
import { WALL_CATEGORIES } from "./weights";

function exclusionReason(c: Candidate, brief: Brief): ExclusionReason | null {
  if (brief.preserved.includes(c.category)) return "preserved";
  const requested = [...brief.required, ...brief.optional].some((n) => n.category === c.category);
  if (!requested) return "not-requested";
  if (c.priceMinor === null) return "no-price";
  if (c.currency !== brief.budget.currency) return "currency";
  if (c.availability === "out-of-stock") return "out-of-stock";
  if (sizeStatus(c, brief) === "too-wide") return "too-wide";
  return null;
}

function sizeStatus(c: Candidate, brief: Brief): SizeStatus {
  if (brief.wallLengthCm === null || c.widthCm === null || !WALL_CATEGORIES.has(c.category)) {
    return "not-checked";
  }
  return c.widthCm <= brief.wallLengthCm ? "fits" : "too-wide";
}

function byCategoryThenId(a: Candidate, b: Candidate): number {
  if (a.category !== b.category) return a.category < b.category ? -1 : 1;
  return a.productId < b.productId ? -1 : a.productId > b.productId ? 1 : 0;
}

/**
 * Splits candidates into those the engine may choose and those it may not,
 * with the reason. Nothing missing is filled in.
 */
export function screen(
  candidates: Candidate[],
  brief: Brief,
): { eligible: Eligible[]; excluded: Exclusion[] } {
  const eligible: Eligible[] = [];
  const excluded: Exclusion[] = [];
  for (const c of [...candidates].sort(byCategoryThenId)) {
    const reason = exclusionReason(c, brief);
    if (reason !== null || c.priceMinor === null) {
      excluded.push({ productId: c.productId, reason: reason ?? "no-price" });
      continue;
    }
    const delivery = c.delivery.kind === "known" ? c.delivery.minor : 0;
    eligible.push({
      ...c,
      priceMinor: c.priceMinor,
      size: sizeStatus(c, brief),
      unitCostMinor: c.priceMinor + delivery,
    });
  }
  return { eligible, excluded };
}
