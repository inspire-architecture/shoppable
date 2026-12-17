import { screen } from "./eligibility";
import { type Money, money } from "./money";
import { buildResult, exactTotal, limits, type PackageLine, type PackageResult, toLine } from "./optimize";
import type { Brief, Candidate, Category, Eligible } from "./types";

// Swapping one product in a chosen package. The total is recomputed exactly on
// the server; a swap that would break the limit is refused with alternatives
// that keep it.

export type Selection = { category: Category; productId: string }[];

export type ReplaceResult =
  | { status: "ok"; package: PackageResult }
  | { status: "over-budget"; overage: Money; alternatives: PackageLine[] }
  | {
      status: "invalid";
      reason:
        | "unknown-product"
        | "not-eligible"
        | "category-mismatch"
        | "category-not-selected"
        | "category-not-requested"
        | "duplicate-selection";
    };

const MAX_ALTERNATIVES = 5;

function quantityFor(brief: Brief, category: Category): number {
  return [...brief.required, ...brief.optional].find((n) => n.category === category)?.quantity ?? 1;
}

export function replace(
  selection: Selection,
  category: Category,
  productId: string,
  candidates: Candidate[],
  brief: Brief,
): ReplaceResult {
  const known = new Map(candidates.map((c) => [c.productId, c]));
  const wanted = known.get(productId);
  if (wanted === undefined || selection.some((s) => !known.has(s.productId))) {
    return { status: "invalid", reason: "unknown-product" };
  }
  if (wanted.category !== category || selection.some((s) => known.get(s.productId)!.category !== s.category)) {
    return { status: "invalid", reason: "category-mismatch" };
  }
  const requested = new Set([...brief.required, ...brief.optional].map((n) => n.category));
  if (!requested.has(category) || selection.some((s) => !requested.has(s.category))) {
    return { status: "invalid", reason: "category-not-requested" };
  }
  // The selection is the client's: one product per category, each product once.
  if (
    new Set(selection.map((s) => s.category)).size !== selection.length ||
    new Set(selection.map((s) => s.productId)).size !== selection.length
  ) {
    return { status: "invalid", reason: "duplicate-selection" };
  }
  if (!selection.some((s) => s.category === category)) {
    return { status: "invalid", reason: "category-not-selected" };
  }

  const { eligible } = screen(candidates, brief);
  const byId = new Map(eligible.map((e) => [e.productId, e]));
  if (!byId.has(productId)) return { status: "invalid", reason: "not-eligible" };

  const others: PackageLine[] = [];
  for (const s of selection) {
    if (s.category === category) continue;
    const e = byId.get(s.productId);
    if (e === undefined) return { status: "invalid", reason: "not-eligible" };
    others.push(toLine(e, quantityFor(brief, s.category)));
  }

  const { spendable, reserve } = limits(brief);
  const quantity = quantityFor(brief, category);
  const order = selection.map((s) => s.category);
  const withLine = (e: Eligible): PackageLine[] =>
    [...others, toLine(e, quantity)].sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));

  const lines = withLine(byId.get(productId)!);
  const total = exactTotal(lines);
  if (total <= spendable.minor) {
    return { status: "ok", package: buildResult("balanced", lines, brief, spendable, reserve) };
  }

  const alternatives = eligible
    .filter((e) => e.category === category && e.productId !== productId)
    .filter((e) => exactTotal(withLine(e)) <= spendable.minor)
    .sort(
      (a, b) =>
        b.styleScore + b.qualityScore - (a.styleScore + a.qualityScore) ||
        a.unitCostMinor - b.unitCostMinor ||
        (a.productId < b.productId ? -1 : a.productId > b.productId ? 1 : 0),
    )
    .slice(0, MAX_ALTERNATIVES)
    .map((e) => toLine(e, quantity));

  return {
    status: "over-budget",
    overage: money(total - spendable.minor, brief.budget.currency),
    alternatives,
  };
}
