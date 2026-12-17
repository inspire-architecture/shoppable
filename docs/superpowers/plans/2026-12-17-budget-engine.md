# Budget Intelligence Engine (stage 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deterministic, server-side engine that turns a budget and product candidates into three furnishing packages that never exceed the budget, with honest results for missing data and insufficient budgets, plus the country configuration and product tables later stages build on.

**Architecture:** Pure TypeScript modules under `src/budget/` (money, eligibility, optimizer, replacement) and `src/markets/` (countries), with no I/O. Two Next.js route handlers load products through the existing `Catalog` interface and run the engine. A Supabase migration adds merchants, products and price history; nothing reads them yet.

**Tech Stack:** Next.js 16 route handlers, TypeScript, zod 4, Vitest (colocated `*.test.ts`), Postgres/Supabase SQL with psql-run RLS tests.

**Spec:** `docs/superpowers/specs/2026-12-17-budget-engine-design.md`

## Global Constraints

- Money is `{ minor: number; currency: Currency }` with `minor` a safe integer. No float arithmetic on money anywhere; major-unit input is parsed from decimal strings.
- `Currency` is `"EUR" | "GBP" | "USD"`, exponent 2 for each.
- A package is returned only when its exact known total (prices × quantity + known delivery + known merchant fees) ≤ spendable, where spendable = budget − reserve and the reserve is rounded **up**.
- Default reserve 500 basis points (5 %). Best Value style floor 60. Default score 50 when the caller sends none.
- Never invent prices, delivery costs, availability or exchange rates. Unknown delivery makes `totalIsMinimum: true`.
- Same input in any order → identical output. Ties break by higher value, then lower cost, then product id ascending.
- API bounds: budget ≤ 100 000 major units, ≤ 200 candidate ids, ≤ 9 categories, quantity 1–12. Same-origin only (`isSameOrigin` from `@/auth/same-origin`).
- Do not change `siteConfig.markets`, `0001_accounts.sql`, or any UI.
- Every commit ends with the two attribution lines:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and
  `Claude-Session: https://claude.ai/code/session_015GRYNDYjy2wyYLffdnAoWz`

## Review Focus

- A total exactly equal to spendable is valid (≤, not <) — test in Task 4.
- Reserve rounding on small or odd budgets (1 cent, 999 cents) never makes spendable larger than budget × (1 − reserve) — test in Task 1.
- Shuffled candidate order yields byte-identical packages — test in Task 4.
- Quantity > 1 (four dining chairs) multiplies price and per-item delivery — test in Task 4.
- Oversized or zero-budget requests return 400 quickly instead of running the optimizer — test in Task 7.

---

### Task 1: Money

**Files:**
- Create: `src/budget/money.ts`
- Test: `src/budget/money.test.ts`

**Interfaces:**
- Produces:
  - `type Currency = "EUR" | "GBP" | "USD"`; `type Money = { minor: number; currency: Currency }`
  - `money(minor: number, currency: Currency): Money` — throws `RangeError` unless `Number.isSafeInteger(minor)`
  - `parseMajor(value: string, currency: Currency): Money` — accepts `"12"`, `"12.5"`, `"12.50"`; throws on `"12.505"`, `"1e3"`, `"-1"`, `""`, `"12,50"`
  - `add(a, b)`, `subtract(a, b)`, `sum(items: Money[], currency: Currency)`, `multiply(m: Money, n: number)` (n a non-negative integer), `compare(a, b): -1 | 0 | 1` — all throw `TypeError` on mixed currencies, `RangeError` on unsafe results
  - `reserveOf(budget: Money, basisPoints: number): Money` — ceil(budget × bp / 10 000), computed in integers
  - `wholeUnitsUp(m: Money): number` and `wholeUnitsDown(m: Money): number` (ceil/floor of minor / 100)
  - `formatMoney(m: Money, locale: string): string` via `Intl.NumberFormat`

- [ ] **Step 1: Write the failing tests**

```ts
it("parses decimal strings without floating point", () => {
  expect(parseMajor("1299.99", "EUR")).toEqual({ minor: 129999, currency: "EUR" });
  expect(parseMajor("0.1", "GBP").minor + parseMajor("0.2", "GBP").minor).toBe(30);
  for (const bad of ["12.505", "1e3", "-1", "", "12,50", "abc"]) expect(() => parseMajor(bad, "EUR")).toThrow();
});
it("refuses to add different currencies", () => {
  expect(() => add(money(1, "EUR"), money(1, "GBP"))).toThrow(TypeError);
});
it("rounds the reserve up so spendable never grows", () => {
  expect(reserveOf(money(1, "EUR"), 500).minor).toBe(1);
  expect(reserveOf(money(999, "EUR"), 500).minor).toBe(50); // 49.95 → 50
  expect(reserveOf(money(260000, "GBP"), 500).minor).toBe(13000);
  expect(reserveOf(money(260000, "GBP"), 0).minor).toBe(0);
});
it("converts to whole units conservatively", () => {
  expect(wholeUnitsUp(money(129901, "EUR"))).toBe(1300);
  expect(wholeUnitsDown(money(129999, "EUR"))).toBe(1299);
});
it("rejects unsafe integers", () => {
  expect(() => money(Number.MAX_SAFE_INTEGER + 1, "EUR")).toThrow(RangeError);
  expect(() => money(1.5, "EUR")).toThrow(RangeError);
});
```

- [ ] **Step 2: Run** `npx vitest run src/budget/money.test.ts` — expected FAIL (module not found).
- [ ] **Step 3: Implement** `src/budget/money.ts` with the interfaces above. `parseMajor` uses the regex `/^(0|[1-9]\d*)(\.\d{1,2})?$/` and builds minor units from the integer and fraction strings.
- [ ] **Step 4: Run** the test file — expected PASS.
- [ ] **Step 5: Commit** `feat(budget): add integer money arithmetic`.

### Task 2: Countries

**Files:**
- Create: `src/markets/countries.ts`
- Test: `src/markets/countries.test.ts`

**Interfaces:**
- Consumes: `Currency` from Task 1.
- Produces:
  - `type CountryCode = "DE" | "FR" | "GB" | "US" | "IT" | "ES" | "NL" | "BG"`
  - `type Country = { code: CountryCode; name: string; currency: Currency; language: string; vatBasisPoints: number | null; shelfPricesIncludeTax: boolean; postalCode: RegExp; coverage: "not-covered" | "covered"; vatSource: string; vatAsOf: string }`
  - `countries: readonly Country[]`, `getCountry(code: string): Country | undefined`, `isValidPostalCode(code: CountryCode, value: string): boolean`

Values (VAT as standard rate; `vatSource: "standard VAT rate as known on 2026-12-17; re-verify before covering the country"`, `vatAsOf: "2026-12-17"`; all `coverage: "not-covered"`):

| code | currency | language | vat bp | includes tax | postal code |
|---|---|---|---|---|---|
| DE | EUR | de | 1900 | true | `^\d{5}$` |
| FR | EUR | fr | 2000 | true | `^\d{5}$` |
| GB | GBP | en | 2000 | true | `^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$` (case-insensitive) |
| US | USD | en | null | false | `^\d{5}(-\d{4})?$` |
| IT | EUR | it | 2200 | true | `^\d{5}$` |
| ES | EUR | es | 2100 | true | `^\d{5}$` |
| NL | EUR | nl | 2100 | true | `^\d{4} ?[A-Z]{2}$` (case-insensitive) |
| BG | EUR | bg | 2000 | true | `^\d{4}$` |

- [ ] **Step 1: Write the failing tests**

```ts
it("lists the eight markets, none covered yet", () => {
  expect(countries.map((c) => c.code)).toEqual(["DE", "FR", "GB", "US", "IT", "ES", "NL", "BG"]);
  expect(countries.every((c) => c.coverage === "not-covered")).toBe(true);
});
it("prices Bulgaria in euro and the US before tax", () => {
  expect(getCountry("BG")?.currency).toBe("EUR");
  expect(getCountry("US")).toMatchObject({ currency: "USD", vatBasisPoints: null, shelfPricesIncludeTax: false });
});
it("checks postal codes per country", () => {
  expect(isValidPostalCode("DE", "10115")).toBe(true);
  expect(isValidPostalCode("GB", "sw1a 1aa")).toBe(true);
  expect(isValidPostalCode("NL", "1012AB")).toBe(true);
  expect(isValidPostalCode("BG", "1000")).toBe(true);
  expect(isValidPostalCode("DE", "1011")).toBe(false);
});
it("returns undefined for unknown codes", () => expect(getCountry("XX")).toBeUndefined());
```

- [ ] **Step 2: Run** `npx vitest run src/markets/countries.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** `src/markets/countries.ts` from the table.
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat(markets): add the country configuration`.

### Task 3: Types, eligibility and size check

**Files:**
- Create: `src/budget/types.ts`, `src/budget/eligibility.ts`, `src/budget/weights.ts`
- Test: `src/budget/eligibility.test.ts`

**Interfaces:**
- Consumes: `Money`, `Currency` (Task 1); `CountryCode` (Task 2); `Product["category"]` from `@/catalog/types`; `RoomType` from `@/tools/room-types`.
- Produces in `types.ts`:
  - `type Category = Product["category"]`
  - `type Delivery = { kind: "known"; minor: number } | { kind: "free" } | { kind: "unknown" }`
  - `type Candidate = { productId: string; merchantId: string | null; name: string; category: Category; currency: Currency; priceMinor: number | null; delivery: Delivery; merchantFeeMinor: number | null; widthCm: number | null; availability: "in-stock" | "out-of-stock" | "unknown"; taxIncluded: boolean; illustrative: boolean; styleScore: number; qualityScore: number }` (scores integers 0–100)
  - `type CategoryNeed = { category: Category; priority: number; quantity: number }`
  - `type Brief = { budget: Money; reserveBasisPoints: number; country: CountryCode; roomType: RoomType; required: CategoryNeed[]; optional: CategoryNeed[]; preserved: Category[]; wallLengthCm: number | null }`
  - `type SizeStatus = "fits" | "too-wide" | "not-checked"`
  - `type ExclusionReason = "no-price" | "currency" | "out-of-stock" | "too-wide" | "not-requested" | "preserved"`
  - `type Exclusion = { productId: string; reason: ExclusionReason }`
  - `type Eligible = Candidate & { size: SizeStatus; unitCostMinor: number }` where `unitCostMinor = priceMinor + known delivery minor` (free = 0, unknown = 0 and flagged by `delivery.kind`)
- Produces in `eligibility.ts`: `screen(candidates: Candidate[], brief: Brief): { eligible: Eligible[]; excluded: Exclusion[] }` — eligible sorted by category, then productId.
- Produces in `weights.ts`:
  - `WALL_CATEGORIES: ReadonlySet<Category> = new Set(["sofa", "bed", "storage"])`
  - `heroCategories(roomType: RoomType): ReadonlySet<Category>` — Living room: sofa, table; Bedroom: bed; Dining room: table, chair; Home office: table, chair; Studio flat: sofa, bed; every other room type: empty set.
  - `categoryGroup(c: Category): "furniture" | "lighting" | "textiles" | "decor" | "storage"` — sofa, armchair, chair, bed, table → furniture; rug → textiles.

Rules for `screen` (first matching reason wins, in this order): `preserved` if the category is in `brief.preserved`; `not-requested` if not in required or optional; `no-price` if `priceMinor === null`; `currency` if `currency !== brief.budget.currency`; `out-of-stock`; `too-wide` only when `brief.wallLengthCm !== null`, the category is in `WALL_CATEGORIES`, `widthCm !== null` and `widthCm > wallLengthCm`. Size is `"fits"` when those three conditions hold with `widthCm <= wallLengthCm`, else `"not-checked"`.

- [ ] **Step 1: Write the failing tests** (a `candidate(overrides)` helper builds a valid in-stock EUR sofa at 50 000 with known delivery 4 900)

```ts
it("excludes products without a price instead of guessing", () => {
  const r = screen([candidate({ productId: "a", priceMinor: null })], brief());
  expect(r.eligible).toEqual([]);
  expect(r.excluded).toEqual([{ productId: "a", reason: "no-price" }]);
});
it("excludes another currency rather than converting it", () => {
  expect(screen([candidate({ currency: "GBP" })], brief()).excluded[0].reason).toBe("currency");
});
it("keeps unknown availability and unknown delivery, adding only known delivery to the cost", () => {
  const [e] = screen([candidate({ availability: "unknown", delivery: { kind: "unknown" } })], brief()).eligible;
  expect(e.unitCostMinor).toBe(50000);
  expect(screen([candidate()], brief()).eligible[0].unitCostMinor).toBe(54900);
});
it("checks width only against a measured wall and only for wall pieces", () => {
  const b = brief({ wallLengthCm: 200 });
  expect(screen([candidate({ widthCm: 210 })], b).excluded[0].reason).toBe("too-wide");
  expect(screen([candidate({ widthCm: 200 })], b).eligible[0].size).toBe("fits");
  expect(screen([candidate({ widthCm: null })], b).eligible[0].size).toBe("not-checked");
  expect(screen([candidate({ category: "lighting", widthCm: 300 })], brief({ wallLengthCm: 200, optional: [{ category: "lighting", priority: 1, quantity: 1 }] })).eligible[0].size).toBe("not-checked");
  expect(screen([candidate({ widthCm: 210 })], brief()).eligible[0].size).toBe("not-checked");
});
it("skips preserved and unrequested categories", () => {
  expect(screen([candidate()], brief({ preserved: ["sofa"] })).excluded[0].reason).toBe("preserved");
  expect(screen([candidate({ category: "rug" })], brief()).excluded[0].reason).toBe("not-requested");
});
```

- [ ] **Step 2: Run** `npx vitest run src/budget/eligibility.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** the three files.
- [ ] **Step 4: Run** — expected PASS. Also `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `feat(budget): screen candidates and check sizes`.

### Task 4: Packages

**Files:**
- Create: `src/budget/optimize.ts`
- Test: `src/budget/optimize.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces:
  - `type PackageKind = "best-value" | "balanced" | "premium"`
  - `type PackageLine = { productId: string; name: string; category: Category; quantity: number; unitPriceMinor: number; deliveryKind: Delivery["kind"]; deliveryMinor: number; lineTotalMinor: number; size: SizeStatus; availability: Candidate["availability"]; illustrative: boolean; merchantId: string | null }`
  - `type PackageResult = { kind: PackageKind; lines: PackageLine[]; merchantFeesMinor: number; total: Money; totalIsMinimum: boolean; remainingOfBudget: Money; remainingOfSpendable: Money; byCategory: Record<string, number>; byGroup: Record<string, number>; taxNote: "included" | "not-included"; flags: { unknownAvailability: boolean; illustrative: boolean } }`
  - `type EngineOk = { status: "ok"; spendable: Money; reserve: Money; packages: Record<PackageKind, PackageResult | null>; missingReasons: Partial<Record<PackageKind, string>>; excluded: Exclusion[] }`
  - `optimize(candidates: Candidate[], brief: Brief): EngineOk | EngineInsufficient` (`EngineInsufficient` defined in Task 5; until then the insufficient branch throws `Error("not implemented")`)
  - `packageFor(kind: PackageKind, eligible: Eligible[], brief: Brief, capacityUnits: number): PackageLine[] | null` (exported for Task 5 and 6)
  - `buildResult(kind: PackageKind, lines: PackageLine[], brief: Brief, spendable: Money, reserve: Money): PackageResult`

Algorithm decisions:
- `lineTotalMinor = (priceMinor + known delivery) × quantity` where quantity comes from the matching `CategoryNeed`.
- `spendable = budget − reserveOf(budget, reserveBasisPoints)`; capacity = `wholeUnitsDown(spendable)`; item cost units = `wholeUnitsUp(lineTotal)`.
- **Best Value:** for each required category, the eligible candidate with `styleScore ≥ 60` and the lowest `lineTotalMinor`; ties → higher `styleScore + qualityScore`, then productId. Optional categories are left empty. Null if a required category has no such candidate or the exact total exceeds spendable (`missingReasons["best-value"] = "no product meets the style floor within the budget"`).
- **Balanced / Premium:** multiple-choice knapsack DP over categories in a fixed order (required first by priority then category name, then optional). Item value = `w × (styleScore + qualityScore)` with `w = 1` (Balanced) or `w = 3` for `heroCategories(roomType)` and `1` otherwise (Premium). Required categories must take one item; optional categories may take none (value 0, cost 0). Pick the state with max value; ties → lower cost units, then the lexicographically smaller list of product ids. Iterate candidates in productId order and replace only on strictly better, so the result is order-independent.
- Merchant fees: after selection, add each distinct merchant's `merchantFeeMinor` (non-null) once. If the exact total exceeds spendable, lower capacity by `wholeUnitsUp(overage)` and re-solve, at most 5 times; then give up with reason `"merchant delivery fees exceed the budget"`.
- `totalIsMinimum` = any line with `deliveryKind === "unknown"`. `taxNote` = `"not-included"` when `getCountry(brief.country).shelfPricesIncludeTax === false`.
- Premium is reported as null when it would be identical to Balanced? **No** — return it anyway; identical packages are allowed.

- [ ] **Step 1: Write the failing tests** (helpers from Task 3's test reused via `src/budget/test-helpers.ts`, created in this step)

```ts
it("never returns a package above spendable", () => {
  // budget 1 000.00, reserve 5 % → spendable 950.00
  const r = optimize(livingRoomCandidates(), brief({ budget: money(100000, "EUR") }));
  assert(r.status === "ok");
  for (const p of Object.values(r.packages)) if (p) expect(p.total.minor).toBeLessThanOrEqual(95000);
});
it("accepts a total exactly equal to spendable", () => {
  const r = optimize([candidate({ productId: "s", priceMinor: 95000, delivery: { kind: "free" } })], brief({ budget: money(100000, "EUR") }));
  assert(r.status === "ok");
  expect(r.packages.balanced?.total.minor).toBe(95000);
});
it("orders the three packages by intent", () => {
  const r = optimize(livingRoomCandidates(), brief({ budget: money(300000, "EUR") }));
  assert(r.status === "ok");
  const { "best-value": bv, balanced, premium } = r.packages;
  expect(bv!.total.minor).toBeLessThanOrEqual(balanced!.total.minor);
  expect(heroSpend(premium!)).toBeGreaterThanOrEqual(heroSpend(balanced!));
});
it("is independent of input order", () => {
  const c = livingRoomCandidates();
  expect(optimize([...c].reverse(), brief())).toEqual(optimize(c, brief()));
  expect(optimize(shuffle(c, 42), brief())).toEqual(optimize(c, brief()));
});
it("multiplies price and delivery by quantity", () => {
  const b = brief({ roomType: "Dining room", required: [{ category: "chair", priority: 1, quantity: 4 }] });
  const r = optimize([candidate({ category: "chair", priceMinor: 9900, delivery: { kind: "known", minor: 500 } })], b);
  assert(r.status === "ok");
  expect(r.packages.balanced!.total.minor).toBe(4 * 10400);
});
it("marks totals with unknown delivery as minimums", () => {
  const r = optimize([candidate({ delivery: { kind: "unknown" } })], brief());
  assert(r.status === "ok");
  expect(r.packages.balanced!.totalIsMinimum).toBe(true);
});
it("adds a merchant fee once and still respects the limit", () => {
  // two items from merchant m with fee 50.00; spendable 950.00
  const r = optimize(twoItemsSameMerchant({ feeMinor: 5000 }), brief({ budget: money(100000, "EUR") }));
  assert(r.status === "ok");
  expect(r.packages.balanced!.merchantFeesMinor).toBe(5000);
  expect(r.packages.balanced!.total.minor).toBeLessThanOrEqual(95000);
});
it("breaks the total down by category and group", () => {
  const r = optimize(livingRoomCandidates(), brief({ budget: money(300000, "EUR") }));
  assert(r.status === "ok");
  const p = r.packages.balanced!;
  const lines = p.lines.reduce((s, l) => s + l.lineTotalMinor, 0);
  expect(Object.values(p.byCategory).reduce((a, b) => a + b, 0)).toBe(lines);
  expect(Object.values(p.byGroup).reduce((a, b) => a + b, 0)).toBe(lines);
  expect(p.total.minor).toBe(lines + p.merchantFeesMinor);
  expect(p.remainingOfBudget.minor).toBe(300000 - p.total.minor);
});
it("says prices exclude tax in the US", () => {
  const r = optimize([candidate({ currency: "USD" })], brief({ country: "US", budget: money(100000, "USD") }));
  assert(r.status === "ok");
  expect(r.packages.balanced!.taxNote).toBe("not-included");
});
```

- [ ] **Step 2: Run** `npx vitest run src/budget/optimize.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** `optimize.ts` and `test-helpers.ts` (`candidate`, `brief`, `livingRoomCandidates` with ≥ 3 sofas, 3 tables, 3 lamps, 2 rugs at varied prices/scores, `twoItemsSameMerchant`, `heroSpend`, seeded `shuffle`).
- [ ] **Step 4: Run** — expected PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5: Commit** `feat(budget): optimize three packages within the budget`.

### Task 5: Insufficient budget and reduced scope

**Files:**
- Modify: `src/budget/optimize.ts`
- Test: `src/budget/insufficient.test.ts`

**Interfaces:**
- Produces:
  - `type Unmet = { category: Category; reason: "no-eligible-product" | "budget" }`
  - `type EngineInsufficient = { status: "insufficient"; spendable: Money; reserve: Money; unmet: Unmet[]; cheapestTotal: Money | null; shortfall: Money | null; reducedScope: { dropped: Category[]; package: PackageResult } | null; excluded: Exclusion[] }`

Rules: the result is `insufficient` when Balanced cannot be built. `unmet` lists required categories with no eligible candidate (`no-eligible-product`); if every required category has one, every required category is listed with `budget`. `cheapestTotal` = sum of the cheapest eligible line per required category (null when any has none); `shortfall = cheapestTotal − spendable` (null with it). `reducedScope`: drop required categories one at a time, highest `priority` number first (ties by category name), re-running Balanced each time; the first success is returned with the dropped list; null if none.

- [ ] **Step 1: Write the failing tests**

```ts
it("explains a budget that is too small and never fabricates a package", () => {
  const r = optimize(livingRoomCandidates(), brief({ budget: money(20000, "EUR") }));
  expect(r.status).toBe("insufficient");
  assert(r.status === "insufficient");
  expect(r.shortfall!.minor).toBe(r.cheapestTotal!.minor - r.spendable.minor);
  expect(r.shortfall!.minor).toBeGreaterThan(0);
});
it("offers a reduced scope by dropping the least important category first", () => {
  const b = brief({ budget: money(60000, "EUR"), required: [
    { category: "sofa", priority: 1, quantity: 1 }, { category: "rug", priority: 3, quantity: 1 }, { category: "table", priority: 2, quantity: 1 }] });
  const r = optimize(livingRoomCandidates(), b);
  assert(r.status === "insufficient");
  expect(r.reducedScope!.dropped).toEqual(["rug"]);
  expect(r.reducedScope!.package.total.minor).toBeLessThanOrEqual(r.spendable.minor);
});
it("names categories that have no usable product", () => {
  const r = optimize([candidate({ category: "table", priceMinor: null })], brief({ required: [{ category: "table", priority: 1, quantity: 1 }] }));
  assert(r.status === "insufficient");
  expect(r.unmet).toEqual([{ category: "table", reason: "no-eligible-product" }]);
  expect(r.cheapestTotal).toBeNull();
  expect(r.reducedScope).toBeNull();
});
it("treats a zero budget as insufficient", () => {
  expect(optimize(livingRoomCandidates(), brief({ budget: money(0, "EUR") })).status).toBe("insufficient");
});
```

- [ ] **Step 2: Run** `npx vitest run src/budget/insufficient.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** the insufficient branch in `optimize.ts`.
- [ ] **Step 4: Run** all budget tests — expected PASS.
- [ ] **Step 5: Commit** `feat(budget): explain insufficient budgets and offer a reduced scope`.

### Task 6: Replacement

**Files:**
- Create: `src/budget/replace.ts`
- Test: `src/budget/replace.test.ts`

**Interfaces:**
- Consumes: `screen`, `buildResult`, `PackageResult`, `Candidate`, `Brief`.
- Produces:
  - `type Selection = { category: Category; productId: string }[]`
  - `type ReplaceResult = { status: "ok"; package: PackageResult } | { status: "over-budget"; overage: Money; alternatives: PackageLine[] } | { status: "invalid"; reason: "unknown-product" | "not-eligible" | "category-mismatch" | "category-not-selected" }`
  - `replace(selection: Selection, category: Category, productId: string, candidates: Candidate[], brief: Brief): ReplaceResult`

Rules: the product must exist in candidates, pass `screen`, and match `category`; `category` must be in `selection`. Totals use the same exact arithmetic and merchant fees as Task 4 and the same spendable. Over the limit → up to 5 eligible alternatives in that category that keep the total ≤ spendable, sorted by `styleScore + qualityScore` desc, then lineTotal asc, then productId. Result `package.kind` is `"balanced"`.

- [ ] **Step 1: Write the failing tests**

```ts
it("recalculates the total when a product is swapped", () => {
  const r = replace(sel, "sofa", "sofa-cheap", livingRoomCandidates(), brief());
  assert(r.status === "ok");
  expect(r.package.total.minor).toBe(expectedTotalWith("sofa-cheap"));
});
it("refuses a swap that breaks the budget and offers ones that fit", () => {
  const r = replace(sel, "sofa", "sofa-luxury", livingRoomCandidates(), brief({ budget: money(150000, "EUR") }));
  assert(r.status === "over-budget");
  expect(r.overage.minor).toBeGreaterThan(0);
  expect(r.alternatives.length).toBeGreaterThan(0);
  for (const alt of r.alternatives) expect(totalWithAlternative(alt)).toBeLessThanOrEqual(142500);
});
it("rejects products that are unknown, ineligible or in another category", () => {
  expect(replace(sel, "sofa", "nope", livingRoomCandidates(), brief())).toEqual({ status: "invalid", reason: "unknown-product" });
  expect(replace(sel, "sofa", "table-oak", livingRoomCandidates(), brief()).status).toBe("invalid");
  expect(replace(sel, "sofa", "sofa-no-price", livingRoomCandidates(), brief())).toEqual({ status: "invalid", reason: "not-eligible" });
});
```

- [ ] **Step 2: Run** `npx vitest run src/budget/replace.test.ts` — expected FAIL.
- [ ] **Step 3: Implement** `replace.ts`; extend `test-helpers.ts` with `sofa-cheap`, `sofa-luxury`, `sofa-no-price`, `table-oak` ids if missing.
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat(budget): replace a product without breaking the budget`.

### Task 7: Catalogue adapter and API routes

**Files:**
- Create: `src/budget/from-catalog.ts`, `src/budget/schema.ts`, `src/app/api/budget/packages/route.ts`, `src/app/api/budget/replace/route.ts`
- Test: `src/budget/from-catalog.test.ts`, `src/app/api/budget/packages/route.test.ts`, `src/app/api/budget/replace/route.test.ts`

**Interfaces:**
- Consumes: `Catalog`, `Product` (`@/catalog/types`), the demo catalogue export in `@/catalog/demo`, `isSameOrigin` (`@/auth/same-origin`), Tasks 1–6.
- Produces:
  - `toCandidate(p: Product, scores?: { style?: number; quality?: number }): Candidate` — `priceMinor = p.price * 100` (catalogue prices are whole major units), `delivery: { kind: "unknown" }`, `merchantId: p.retailer`, `merchantFeeMinor: null`, `availability: "unknown"`, `taxIncluded: true`, `illustrative: p.illustrative`, scores default 50.
  - `packagesRequest` and `replaceRequest` zod schemas in `schema.ts`. Fields: `budget` (decimal string, parsed with `parseMajor`; > 0 and ≤ 100 000 major), `currency`, `country` (CountryCode), `roomType` (`isRoomType`), `reserveBasisPoints` (0–3000, default 500), `required` / `optional` (`{ category, priority 1–9, quantity 1–12 }`, combined ≤ 9, no duplicates), `preserved`, `wallLengthCm` (1–5000 or null), `productIds` (1–200, unique), `scores` (record id → `{ style?, quality? }` integers 0–100); replace adds `selection`, `category`, `productId`.
  - `POST` handlers. Responses: 403 not same-origin; 400 `{ error: "invalid-request", issues }`; 422 `{ error: "country-not-served" }` when the country's currency/market is not in `siteConfig.markets` or its currency differs from `currency`; 200 with the engine result. Products are loaded only by id from the catalogue; unknown ids are dropped and listed as `{ productId, reason: "unknown-product" }` in `excluded`.

- [ ] **Step 1: Write the failing tests**

```ts
// from-catalog.test.ts
it("converts catalogue prices to minor units and never invents delivery", () => {
  const c = toCandidate(demoProduct("navy-velvet-sofa-gb"));
  expect(Number.isInteger(c.priceMinor)).toBe(true);
  expect(c.delivery).toEqual({ kind: "unknown" });
  expect(c.illustrative).toBe(true);
});

// packages/route.test.ts (environment node, request helper like src/app/api/track/route.test.ts)
it("returns packages within the budget for the demo catalogue", async () => {
  const res = await POST(req({ ...validBody, budget: "2600", currency: "GBP", country: "GB" }));
  expect(res.status).toBe(200);
  const body = await res.json();
  for (const p of Object.values(body.packages)) if (p) expect((p as any).total.minor).toBeLessThanOrEqual(247000);
});
it("ignores any price the browser sends", async () => {
  const res = await POST(req({ ...validBody, prices: { "navy-velvet-sofa-gb": 1 } }));
  expect(res.status).toBe(400); // strict schema: unknown key
});
it("rejects oversized or empty budgets fast", async () => {
  for (const budget of ["0", "100000.01", "-5", "1e9"]) expect((await POST(req({ ...validBody, budget }))).status).toBe(400);
  expect((await POST(req({ ...validBody, productIds: Array.from({ length: 201 }, (_, i) => `p${i}`) }))).status).toBe(400);
});
it("refuses cross-origin requests", async () => {
  expect((await POST(req(validBody, { origin: "https://evil.example" }))).status).toBe(403);
});
it("says when a country has no products yet", async () => {
  expect((await POST(req({ ...validBody, country: "FR", currency: "EUR" }))).status).toBe(422);
});

// replace/route.test.ts
it("refuses a replacement that breaks the budget and returns alternatives", async () => {
  const res = await POST(req(overBudgetReplaceBody));
  expect(res.status).toBe(200);
  expect((await res.json()).status).toBe("over-budget");
});
```

- [ ] **Step 2: Run** `npx vitest run src/budget/from-catalog.test.ts src/app/api/budget` — expected FAIL.
- [ ] **Step 3: Implement** the adapter, schemas (use `z.strictObject`) and the two routes. Find valid demo ids with `grep -o '"slug": "[^"]*"' src/catalog/data/demo.json` (ids are `<slug>-gb` / `<slug>-de`).
- [ ] **Step 4: Run** `npm test` (whole suite), `npm run lint`, `npm run typecheck` — expected all PASS.
- [ ] **Step 5: Commit** `feat(budget): expose the engine through two API routes`.

### Task 8: Product tables

**Files:**
- Create: `supabase/migrations/0002_products.sql`, `supabase/tests/products-rls.sql`
- Modify: `supabase/README.md` (one section: what 0002 adds and how to run its test)

**Interfaces:**
- Produces tables (all `create table if not exists`, RLS enabled):
  - `public.merchants (id text primary key, name text not null, country text not null, website text, affiliate_network text, affiliate_programme_id text, delivery_policy text, delivery_fee_minor bigint check (delivery_fee_minor >= 0), currency text not null check (currency in ('EUR','GBP','USD')), active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now())`
  - `public.products (id uuid primary key default gen_random_uuid(), merchant_id text not null references public.merchants(id) on delete cascade, country text not null, source text not null, source_product_id text not null, name text not null, category text not null check (category in ('sofa','armchair','chair','bed','table','lighting','rug','storage','decor')), images text[] not null default '{}', price_minor bigint check (price_minor >= 0), original_price_minor bigint check (original_price_minor >= 0), currency text not null check (currency in ('EUR','GBP','USD')), width_cm numeric, depth_cm numeric, height_cm numeric, material text, colour text, styles text[] not null default '{}', availability text not null default 'unknown' check (availability in ('in-stock','out-of-stock','unknown')), delivery_eligible boolean, delivery_cost_minor bigint check (delivery_cost_minor >= 0), product_url text not null check (product_url like 'https://%'), affiliate_url text check (affiliate_url like 'https://%'), rating numeric check (rating between 0 and 5), rating_count integer check (rating_count >= 0), rating_source text, illustrative boolean not null default false, active boolean not null default true, last_verified_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (source, source_product_id))`
  - `public.product_prices (id bigint generated always as identity primary key, product_id uuid not null references public.products(id) on delete cascade, price_minor bigint check (price_minor >= 0), currency text not null, availability text not null, observed_at timestamptz not null default now())`
  - Indexes: `products (country, category, price_minor)`, `product_prices (product_id, observed_at desc)`.
  - Policies: `anon` and `authenticated` may `select` from `merchants` where `active` and from `products` where `active`; no other grants; `product_prices` has no policy for `anon`/`authenticated` (service role only).

- [ ] **Step 1: Write the failing RLS test** `supabase/tests/products-rls.sql`, in the style of `supabase/tests/rls.sql` (one transaction, rolled back): as owner insert an active and an inactive merchant/product and a price row; as `anon`: sees 1 merchant and 1 product, sees 0 rows in `product_prices`, insert into `products` fails; as `authenticated`: same; inserting `price_minor = -1` or `product_url = 'http://x'` fails as owner; prints `products RLS tests passed`.
- [ ] **Step 2: Run** against a throwaway Postgres prepared with `supabase/tests/local-stub.sql` and both migrations (commands in `supabase/README.md`); expected FAIL before the migration exists. If no Postgres is available, install it with `apt-get install -y postgresql` and start it; if that is not possible, record that the SQL test was not run.
- [ ] **Step 3: Write** `0002_products.sql` exactly as above, idempotent (re-runnable).
- [ ] **Step 4: Run** the migration twice and the test — expected `products RLS tests passed`.
- [ ] **Step 5: Update** `supabase/README.md` and **commit** `feat(db): add merchants, products and price history`.
