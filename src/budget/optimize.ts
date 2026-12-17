import { getCountry } from "@/markets/countries";
import { screen } from "./eligibility";
import { type Money, money, reserveOf, subtract, wholeUnitsDown, wholeUnitsUp } from "./money";
import type { Brief, Candidate, Category, CategoryNeed, Delivery, Eligible, Exclusion, SizeStatus } from "./types";
import { categoryGroup, heroCategories } from "./weights";

// The budget engine's optimizer. It picks at most one product per category so
// the exact known total stays within the budget minus the reserve. Money is
// integer minor units throughout; the dynamic programme works in whole major
// units with every cost rounded up and the limit rounded down, so a
// combination it accepts can never exceed the limit, and the exact total is
// checked again afterwards.

export type PackageKind = "best-value" | "balanced" | "premium";

export const PACKAGE_KINDS: readonly PackageKind[] = ["best-value", "balanced", "premium"];

/** The lowest style score Best Value accepts. */
export const BEST_VALUE_STYLE_FLOOR = 60;

/** How many times merchant fees may tighten the limit before a package is given up. */
const MAX_FEE_RESOLVES = 20;

export type PackageLine = {
  productId: string;
  name: string;
  category: Category;
  quantity: number;
  unitPriceMinor: number;
  deliveryKind: Delivery["kind"];
  /** Known delivery for all pieces of the line; 0 when free or unknown. */
  deliveryMinor: number;
  lineTotalMinor: number;
  size: SizeStatus;
  availability: Candidate["availability"];
  illustrative: boolean;
  merchantId: string | null;
  merchantFeeMinor: number | null;
};

export type PackageResult = {
  kind: PackageKind;
  lines: PackageLine[];
  merchantFeesMinor: number;
  total: Money;
  /** True when a delivery cost is unknown, so the total is a minimum. */
  totalIsMinimum: boolean;
  remainingOfBudget: Money;
  remainingOfSpendable: Money;
  byCategory: Record<string, number>;
  byGroup: Record<string, number>;
  taxNote: "included" | "not-included";
  flags: { unknownAvailability: boolean; illustrative: boolean };
};

export type EngineOk = {
  status: "ok";
  spendable: Money;
  reserve: Money;
  packages: Record<PackageKind, PackageResult | null>;
  missingReasons: Partial<Record<PackageKind, string>>;
  excluded: Exclusion[];
};

export type Unmet = { category: Category; reason: "no-eligible-product" | "budget" };

export type EngineInsufficient = {
  status: "insufficient";
  spendable: Money;
  reserve: Money;
  unmet: Unmet[];
  cheapestTotal: Money | null;
  shortfall: Money | null;
  reducedScope: { dropped: Category[]; package: PackageResult } | null;
  excluded: Exclusion[];
};

export type EngineResult = EngineOk | EngineInsufficient;

function byPriorityThenName(a: CategoryNeed, b: CategoryNeed): number {
  if (a.priority !== b.priority) return a.priority - b.priority;
  return a.category < b.category ? -1 : a.category > b.category ? 1 : 0;
}

export function toLine(e: Eligible, quantity: number): PackageLine {
  const deliveryEach = e.delivery.kind === "known" ? e.delivery.minor : 0;
  return {
    productId: e.productId,
    name: e.name,
    category: e.category,
    quantity,
    unitPriceMinor: e.priceMinor,
    deliveryKind: e.delivery.kind,
    deliveryMinor: deliveryEach * quantity,
    lineTotalMinor: e.unitCostMinor * quantity,
    size: e.size,
    availability: e.availability,
    illustrative: e.illustrative,
    merchantId: e.merchantId,
    merchantFeeMinor: e.merchantFeeMinor,
  };
}

/** Fees charged once per merchant. Where one merchant states different fees, the highest counts. */
export function merchantFees(lines: PackageLine[]): number {
  const fees = new Map<string, number>();
  for (const l of lines) {
    if (l.merchantId === null || l.merchantFeeMinor === null) continue;
    fees.set(l.merchantId, Math.max(fees.get(l.merchantId) ?? 0, l.merchantFeeMinor));
  }
  let total = 0;
  for (const fee of fees.values()) total += fee;
  return total;
}

export function exactTotal(lines: PackageLine[]): number {
  return lines.reduce((s, l) => s + l.lineTotalMinor, 0) + merchantFees(lines);
}

function needsInOrder(brief: Brief): { need: CategoryNeed; required: boolean }[] {
  return [
    ...[...brief.required].sort(byPriorityThenName).map((need) => ({ need, required: true })),
    ...[...brief.optional].sort(byPriorityThenName).map((need) => ({ need, required: false })),
  ];
}

function valueOf(kind: PackageKind, e: Eligible, heroes: ReadonlySet<Category>): number {
  const weight = kind === "premium" && heroes.has(e.category) ? 3 : 1;
  return weight * (e.styleScore + e.qualityScore);
}

/**
 * What a line costs for choosing it. With `withFee`, the product's merchant
 * fee is added to every line from that merchant. That can count one fee
 * twice, never less than once, so a selection that fits on these costs also
 * fits on its exact total.
 */
function lineCost(e: Eligible, quantity: number, withFee: boolean): number {
  const fee = withFee && e.merchantId !== null && e.merchantFeeMinor !== null ? e.merchantFeeMinor : 0;
  return e.unitCostMinor * quantity + fee;
}

/** The lower exact total wins; on a tie, the first. */
function cheaper(a: PackageLine[] | null, b: PackageLine[] | null): PackageLine[] | null {
  if (a === null) return b;
  if (b === null) return a;
  return exactTotal(b) < exactTotal(a) ? b : a;
}

/**
 * Best Value: the cheapest piece meeting the style floor in every required
 * category; optional categories stay empty. Pieces are ranked once without
 * and once with their merchant fee, and the selection with the lower exact
 * total is kept, so a fee cannot make a dearer-looking choice win.
 */
function cheapestLines(eligible: Eligible[], brief: Brief, styleFloor: number): PackageLine[] | null {
  return cheaper(rankedLines(eligible, brief, styleFloor, false), rankedLines(eligible, brief, styleFloor, true));
}

function rankedLines(eligible: Eligible[], brief: Brief, styleFloor: number, withFee: boolean): PackageLine[] | null {
  const lines: PackageLine[] = [];
  for (const need of [...brief.required].sort(byPriorityThenName)) {
    let best: Eligible | null = null;
    for (const e of eligible) {
      if (e.category !== need.category || e.styleScore < styleFloor) continue;
      const cost = lineCost(e, need.quantity, withFee);
      const bestCost = best === null ? 0 : lineCost(best, need.quantity, withFee);
      if (
        best === null ||
        cost < bestCost ||
        (cost === bestCost && e.styleScore + e.qualityScore > best.styleScore + best.qualityScore)
      ) {
        best = e;
      }
    }
    if (best === null) return null;
    lines.push(toLine(best, need.quantity));
  }
  return lines;
}

/**
 * Balanced and Premium: a multiple-choice knapsack over categories. Each
 * required category takes exactly one piece, each optional one at most one.
 * `capacityUnits` is the limit in whole major units.
 */
function knapsackLines(
  kind: "balanced" | "premium",
  eligible: Eligible[],
  brief: Brief,
  capacityUnits: number,
  withFee: boolean,
): PackageLine[] | null {
  if (capacityUnits < 0) return null;
  const heroes = heroCategories(brief.roomType);
  const steps = needsInOrder(brief);
  const width = capacityUnits + 1;
  // value[j]: the best value of a selection costing exactly j units so far.
  let value = new Float64Array(width).fill(-Infinity);
  value[0] = 0;
  // choice[k][j]: the index in `eligible` chosen for step k when ending at j, or -1 for none.
  const choice: Int32Array[] = [];
  // A whole line (all its pieces) is rounded up once, not each piece.
  const units = (e: Eligible, quantity: number): number =>
    wholeUnitsUp(money(lineCost(e, quantity, withFee), brief.budget.currency));

  for (const { need, required } of steps) {
    const next = new Float64Array(width).fill(-Infinity);
    const picked = new Int32Array(width).fill(-2);
    if (!required) {
      for (let j = 0; j < width; j++) {
        if (value[j] > next[j]) {
          next[j] = value[j];
          picked[j] = -1;
        }
      }
    }
    for (let i = 0; i < eligible.length; i++) {
      const e = eligible[i];
      if (e.category !== need.category) continue;
      const cost = units(e, need.quantity);
      if (cost > capacityUnits) continue;
      const v = valueOf(kind, e, heroes);
      for (let j = 0; j + cost < width; j++) {
        if (value[j] === -Infinity) continue;
        const candidateValue = value[j] + v;
        if (candidateValue > next[j + cost]) {
          next[j + cost] = candidateValue;
          picked[j + cost] = i;
        }
      }
    }
    value = next;
    choice.push(picked);
  }

  let bestJ = -1;
  for (let j = 0; j < width; j++) {
    if (value[j] > (bestJ < 0 ? -Infinity : value[bestJ])) bestJ = j;
  }
  if (bestJ < 0) return null;

  const lines: PackageLine[] = [];
  let j = bestJ;
  for (let k = steps.length - 1; k >= 0; k--) {
    const i = choice[k][j];
    if (i === -1) continue;
    const quantity = steps[k].need.quantity;
    lines.push(toLine(eligible[i], quantity));
    j -= units(eligible[i], quantity);
  }
  return lines.reverse();
}

/**
 * The lines of one package whose exact total, merchant fees included, is at
 * most spendable, or null when none fits.
 */
export function packageFor(
  kind: PackageKind,
  eligible: Eligible[],
  brief: Brief,
  capacityUnits: number,
): PackageLine[] | null {
  const limitMinor = limits(brief).spendable.minor;
  if (kind === "best-value") {
    const lines = cheapestLines(eligible, brief, BEST_VALUE_STYLE_FLOOR);
    return lines !== null && exactTotal(lines) <= limitMinor ? lines : null;
  }
  // Two solves: one on prices alone, tightened while fees push it over, and
  // one with every fee already counted, which always fits when it finds
  // anything. The higher value wins; on a tie, the lower total.
  const plain = resolveForFees(kind, eligible, brief, capacityUnits, limitMinor);
  const feeAware = knapsackLines(kind, eligible, brief, capacityUnits, true);
  const fitting = feeAware !== null && exactTotal(feeAware) <= limitMinor ? feeAware : null;
  if (plain === null || fitting === null) return plain ?? fitting;
  const heroes = heroCategories(brief.roomType);
  const valueOfLines = (lines: PackageLine[]): number =>
    lines.reduce((s, l) => s + valueOf(kind, eligible.find((e) => e.productId === l.productId)!, heroes), 0);
  const a = valueOfLines(plain);
  const b = valueOfLines(fitting);
  if (a !== b) return b > a ? fitting : plain;
  return cheaper(plain, fitting);
}

function resolveForFees(
  kind: "balanced" | "premium",
  eligible: Eligible[],
  brief: Brief,
  capacityUnits: number,
  limitMinor: number,
): PackageLine[] | null {
  let capacity = capacityUnits;
  for (let attempt = 0; attempt <= MAX_FEE_RESOLVES; attempt++) {
    const lines = knapsackLines(kind, eligible, brief, capacity, false);
    if (lines === null) return null;
    const total = exactTotal(lines);
    if (total <= limitMinor) return lines;
    // Fees pushed this selection over: rule it out and try again below its cost.
    const selectionUnits = wholeUnitsUp(
      money(lines.reduce((s, l) => s + l.lineTotalMinor, 0), brief.budget.currency),
    );
    const overageUnits = Math.ceil((total - limitMinor) / 100);
    capacity = Math.min(capacity - overageUnits, selectionUnits - 1);
  }
  return null;
}

export function buildResult(
  kind: PackageKind,
  lines: PackageLine[],
  brief: Brief,
  spendable: Money,
  reserve: Money,
): PackageResult {
  void reserve;
  const currency = brief.budget.currency;
  const fees = merchantFees(lines);
  const total = money(exactTotal(lines), currency);
  const byCategory: Record<string, number> = {};
  const byGroup: Record<string, number> = {};
  for (const l of lines) {
    byCategory[l.category] = (byCategory[l.category] ?? 0) + l.lineTotalMinor;
    const group = categoryGroup(l.category);
    byGroup[group] = (byGroup[group] ?? 0) + l.lineTotalMinor;
  }
  return {
    kind,
    lines,
    merchantFeesMinor: fees,
    total,
    totalIsMinimum: lines.some((l) => l.deliveryKind === "unknown"),
    remainingOfBudget: subtract(brief.budget, total),
    remainingOfSpendable: subtract(spendable, total),
    byCategory,
    byGroup,
    taxNote: getCountry(brief.country)?.shelfPricesIncludeTax === false ? "not-included" : "included",
    flags: {
      unknownAvailability: lines.some((l) => l.availability === "unknown"),
      illustrative: lines.some((l) => l.illustrative),
    },
  };
}

const MISSING: Record<PackageKind, string> = {
  "best-value": "no product meets the style floor in every required category within the budget",
  balanced: "no combination fills every required category within the budget",
  premium: "no combination fills every required category within the budget",
};

export function limits(brief: Brief): { spendable: Money; reserve: Money; capacityUnits: number } {
  const reserve = reserveOf(brief.budget, brief.reserveBasisPoints);
  const spendable = subtract(brief.budget, reserve);
  return { spendable, reserve, capacityUnits: wholeUnitsDown(spendable) };
}

export function optimize(candidates: Candidate[], brief: Brief): EngineResult {
  const { eligible, excluded } = screen(candidates, brief);
  const { spendable, reserve, capacityUnits } = limits(brief);

  const packages = {} as Record<PackageKind, PackageResult | null>;
  const missingReasons: Partial<Record<PackageKind, string>> = {};
  for (const kind of PACKAGE_KINDS) {
    const lines = packageFor(kind, eligible, brief, capacityUnits);
    packages[kind] = lines === null ? null : buildResult(kind, lines, brief, spendable, reserve);
    if (lines === null) missingReasons[kind] = MISSING[kind];
  }

  // The knapsack rounds every cost up to whole units, so it can miss a
  // selection whose exact total still fits. The cheapest selection is checked
  // exactly and stands in for any package the knapsack could not build.
  const cheapest = cheapestLines(eligible, brief, 0);
  const cheapestTotal = cheapest === null ? null : exactTotal(cheapest);
  if (cheapest !== null && cheapestTotal !== null && cheapestTotal <= spendable.minor) {
    for (const kind of ["balanced", "premium"] as const) {
      if (packages[kind] === null) {
        packages[kind] = buildResult(kind, cheapest, brief, spendable, reserve);
        delete missingReasons[kind];
      }
    }
  }

  if (packages.balanced !== null) {
    return { status: "ok", spendable, reserve, packages, missingReasons, excluded };
  }

  const withoutProducts = brief.required.filter(
    (need) => !eligible.some((e) => e.category === need.category),
  );
  const unmet: Unmet[] =
    withoutProducts.length > 0
      ? [...withoutProducts].sort(byPriorityThenName).map((need) => ({
          category: need.category,
          reason: "no-eligible-product" as const,
        }))
      : [...brief.required].sort(byPriorityThenName).map((need) => ({
          category: need.category,
          reason: "budget" as const,
        }));

  return {
    status: "insufficient",
    spendable,
    reserve,
    unmet,
    cheapestTotal: cheapestTotal === null ? null : money(cheapestTotal, brief.budget.currency),
    shortfall: cheapestTotal === null ? null : money(cheapestTotal - spendable.minor, brief.budget.currency),
    reducedScope: reducedScope(eligible, brief, spendable, reserve, capacityUnits),
    excluded,
  };
}

/**
 * Drops required categories, least important first, until a Balanced package
 * fits. At least one required category is always kept, so the reduced scope
 * is never an empty room.
 */
function reducedScope(
  eligible: Eligible[],
  brief: Brief,
  spendable: Money,
  reserve: Money,
  capacityUnits: number,
): EngineInsufficient["reducedScope"] {
  const order = [...brief.required].sort(byPriorityThenName);
  const dropped: Category[] = [];
  while (order.length > 1) {
    dropped.push(order.pop()!.category);
    const smaller: Brief = { ...brief, required: [...order] };
    const lines = packageFor("balanced", eligible, smaller, capacityUnits) ?? fitsExactly(eligible, smaller, spendable);
    if (lines !== null) {
      return { dropped, package: buildResult("balanced", lines, smaller, spendable, reserve) };
    }
  }
  return null;
}

function fitsExactly(eligible: Eligible[], brief: Brief, spendable: Money): PackageLine[] | null {
  const lines = cheapestLines(eligible, brief, 0);
  return lines !== null && exactTotal(lines) <= spendable.minor ? lines : null;
}
