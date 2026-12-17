# Budget Intelligence Engine, stage 1: design

Dec 17, 2026 · approved by the owner in chat ("Започни етап 1") after the stage was described there.

## Intent

RoomMakeover AI (the Roomlinq codebase, extended) promises a room furnished
within the customer's budget. The budget is a hard limit: no package the site
presents as valid may cost more than the customer said. This stage builds the
part that guarantees it: deterministic money arithmetic, the optimizer that
picks one product per category within the limit, the three packages, the
country configuration, and the database tables that will hold real products.
It is the foundation the product source (stage 2), payments (stage 3) and the
design engine (stage 4) build on.

The competitor analysis of 2026-12-17 (reports/, not committed) found no public
evidence that any competitor enforces a total room budget including delivery,
and that size mismatch drives a large share of furniture returns. Following its
recommendation, known delivery costs and a simple size check are part of this
stage, not later ones.

## Goals

- All money is integer minor units (cents, pence). No floating point touches a
  price, a total or a budget. Inputs in major units are parsed from decimal
  strings.
- A deterministic optimizer, run server-side, that selects at most one product
  per furnishing category so the known total (prices plus known delivery) is at
  most the budget minus a configurable contingency reserve.
- Three packages from the same candidates and the same limit: Best Value,
  Balanced, Premium Within Budget. Each is either within the limit or absent.
- An honest result when the budget is too small: which required categories
  cannot be met, the cheapest possible total, the shortfall, and a reduced
  scope that does fit.
- Product replacement: recalculate the total; refuse a replacement that would
  break the limit and return alternatives that keep it.
- Missing data is never filled in: a product without a price is excluded; an
  unknown delivery cost makes the total a minimum ("from"), never a guarantee.
- A size check against one wall length the customer gives: "fits along the
  wall", "too wide", or "not checked". Never "verified fit".
- Country configuration for DE, FR, GB, US, IT, ES, NL, BG: currency, language,
  VAT, whether shelf prices include tax, postal-code format, and coverage
  status. Every country starts as not covered.
- Supabase migration for merchants, products and price history, with
  row-level security.
- Two API routes that run the engine on server-side product data, never on
  prices sent by the browser.
- Automated tests for budget limits, currency handling, missing prices,
  replacements and insufficient budgets.

## Non-goals (later stages)

- Any real product source or connector (stage 2). Until then the engine runs on
  the existing illustrative catalogue, whose products keep their label.
- Customer-facing UI for the packages and live budget panel (stage 4, with the
  design engine). This stage exposes the engine through the API only.
- Payments, AI ranking, room analysis, price monitoring, affiliate adapters.
- Currency conversion. A product priced in another currency than the
  customer's is excluded; rates are never invented.
- Sales tax calculation for the US.
- Renaming the site from Roomlinq to RoomMakeover AI.

## Anti-goals

- A package presented as valid while its known total exceeds the limit.
- A total that looks final while a delivery cost or tax is unknown.
- A price, delivery cost, discount or availability that no source provided.
- The browser deciding a price or a total.

## Constraints

- Existing stack: Next.js 16, TypeScript, zod 4, Vitest, Supabase. Existing
  tables from 0001_accounts.sql are not changed.
- The site must still build and run without Supabase variables, as today.
- Prices on consumer sites in the EU and UK include VAT; US prices do not
  include sales tax, which varies by state and city.
- Bulgaria uses the euro from 1 January 2026.
- VAT rates in the configuration carry a source note and an as-of date and
  must be re-verified before a country is switched on.

## Approaches

| Approach | How | Trade-off |
| --- | --- | --- |
| Greedy by score per euro | Fill categories in priority order with the best value item that still fits | Simple and fast, but not optimal and order-dependent; can leave budget unused or miss a better combination |
| Exhaustive search with branch and bound | Try combinations, prune by remaining budget and an upper bound on score | Exact, but worst case is exponential in categories × candidates |
| **Dynamic programming over cost (chosen)** | Multiple-choice knapsack: one item or none per category, cost in whole major units rounded up, exact minor-unit total verified afterwards | Optimal for the rounded costs, predictable run time (≈ budget units × categories × candidates), deterministic. Rounding up is conservative: it can only miss a combination within less than one major unit per item of the limit, never exceed it |

Merchant-level delivery fees (one fee per merchant order) are not additive per
item. They are handled by solving with per-line costs, adding merchant fees,
and if the result is over the limit, re-solving with the limit lowered by the
overage, a bounded number of times. The final check is always the exact
minor-unit total.

## Design

### Money (`src/budget/money.ts`)

- `Currency`: EUR, GBP, USD, each with its minor-unit exponent (2).
- `Money = { minor: number; currency: Currency }`, `minor` a safe integer.
- `parseMajor("1299.99", "EUR")` → 129999 from a decimal string; rejects more
  decimals than the currency has, negatives where not allowed, and floats.
- `add`, `sum`, `subtract`, `compare` refuse mixed currencies and unsafe
  integers. `formatMoney(money, locale)` uses Intl.
- `basisPoints(minor, bp)` for the reserve: rounds the reserve up, so the
  spendable amount is rounded down.

### Countries (`src/markets/countries.ts`)

One record per country: code, English name, currency, default language,
standard VAT in basis points (null for the US), `shelfPricesIncludeTax`,
postal-code regex, `coverage: "not-covered" | "covered"`. All start
`not-covered`; a country becomes covered only when a product source is
connected (stage 2). The existing `siteConfig.markets` (GB, DE) is unchanged.

### Candidate products and the brief (`src/budget/types.ts`)

- `Candidate`: product id, merchant id, category, currency, price in minor
  units or null, delivery `{ kind: "known"; minor } | { kind: "free" } |
  { kind: "unknown" }`, optional merchant-level delivery fee, width in cm or
  null, availability `in-stock | out-of-stock | unknown`, `taxIncluded`,
  `illustrative`, and two scores 0–100 supplied by the caller: `styleScore`
  (fit to the brief, later from AI ranking) and `qualityScore` (materials,
  verified rating where available). Scores never affect money.
- `Brief`: budget (Money), reserve in basis points (default 500 = 5 %),
  country, room type, required categories each with a priority (1 = most
  important) and a quantity (default 1; four dining chairs cost four times),
  optional categories, categories to preserve (the customer keeps their own;
  no product is chosen), optional wall length in cm for the size check.

### Eligibility

A candidate is excluded, with a recorded reason, when: no price; currency
differs from the budget's; out of stock; too wide for the given wall (only
when a wall length was given and the width is known); category preserved or
not requested. Unknown availability is allowed and flagged.

### Optimizer (`src/budget/optimize.ts`)

Spendable = budget − reserve (reserve rounded up). Line cost = price + known
delivery. DP over categories; state = whole major units spent (each line cost
rounded up); value per package objective:

- **Best Value:** fill every required category with candidates whose
  styleScore ≥ a floor (default 60); minimise total cost; ties broken by
  higher score, then product id.
- **Balanced:** maximise Σ category weight × (styleScore + qualityScore) / 2.
- **Premium Within Budget:** as Balanced, but the room type's hero categories
  (e.g. sofa, bed, dining table) weigh three times as much.

Required categories must all be filled; optional ones are filled when they add
value within the limit. After DP, merchant fees are added and the exact total
checked; over the limit triggers the bounded re-solve. Ties are broken by
product id so the same input always gives the same output.

### Results

`PackageResult`: package kind, lines (product, line cost, delivery status,
size status), known total, `totalIsMinimum` when any delivery is unknown,
remaining budget against the full budget and against spendable, category
breakdown (per category and per group: furniture = sofa, armchair, chair,
bed, table; lighting; textiles = rug; decor; storage), tax note (included / not included, US), flags (unknown
availability, illustrative products). A package missing from the result was
not possible; the reason is given.

When no combination fills all required categories within spendable:
`{ status: "insufficient", cheapestTotal, shortfall, unmet: [...],
reducedScope }`, where reducedScope drops required categories from the lowest
priority upward until a Balanced package fits, and names what was dropped. If
nothing fits at all, reducedScope is null.

### Replacement (`src/budget/replace.ts`)

`replace(selection, category, productId, candidates, brief)` recomputes the
exact total. Within the limit: the new selection. Over: `{ status:
"over-budget", overage, alternatives }` with up to five eligible products in
that category that keep the total within the limit, best Balanced score first.

### Size check

When a wall length is given: a wall-placed category (sofa, bed, storage,
sideboard-like tables) with a known width is "fits" when width ≤ wall length,
"too-wide" otherwise; unknown width or no wall length is "not-checked". The
UI wording later is "fits along the wall you measured", never "verified fit".

### API

- `POST /api/budget/packages`: body = brief + candidate product ids + scores
  (scores may come from the client until AI ranking exists; prices may not).
  The server loads products through the `Catalog` interface, builds
  candidates, runs the engine, returns the result. zod-validated; 400 on bad
  input.
- `POST /api/budget/replace`: body = brief + current selection ids +
  category + new product id. Same rules.

Both accept same-origin requests only (like `/api/track`), bound their input
(budget at most 100 000 in major units, at most 200 candidates, at most 9
categories, quantity at most 12) so a request cannot make the optimizer run
long, and return the illustrative label for demo products. The engine is pure
computation with no paid calls, so no quota applies. A request for a country
the catalogue has no products for gets 422 "no products for this country yet".

### Database (`supabase/migrations/0002_products.sql`)

- `merchants`: id, name, country, website, affiliate network and programme id
  (nullable), delivery policy text, merchant delivery fee in minor units
  (nullable), currency, active.
- `products`: id, merchant, country, source (connector name) and source
  product id (unique together), name, category, images (text[]), price minor,
  original price minor (nullable, only when the source verifies it), currency,
  width/depth/height cm, material, colour, styles text[], availability,
  delivery eligible (nullable), delivery cost minor (nullable = unknown),
  product URL, affiliate URL, rating and rating count (nullable, with source),
  illustrative, last verified at, created/updated at.
- `product_prices`: product, price minor, currency, availability, observed at
  — the history the price-monitoring agent of phase 2 will read.
- RLS: anyone may read active products and merchants; only the service role
  writes. Price history readable by the service role only.
- `supabase/tests/` gets RLS tests in the style of the existing ones.

## Left to the builder

Default category weights and hero categories per room type, the Best Value
style floor, the DP iteration bound for merchant fees, file layout inside
`src/budget/`, and how the demo catalogue maps to candidates (its products
have no delivery data: delivery "unknown").
