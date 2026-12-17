# Product feed importer and live catalogue (stage 2) — design

Status: approved in conversation on 2026-12-17 ("Да, пиши дизайна"). Builds on
stage 1 (`docs/superpowers/specs/2026-12-17-budget-engine-design.md`, branch
`roommakeover/budget-engine`).

## Intent

RoomMakeover AI promises furniture people can actually buy, within their
budget. Today every product is one of 20 illustrative demo items. Stage 2 lets
real products in: an importer reads an affiliate network's product feed,
keeps only rows it can trust, and writes them to the product tables from
stage 1. The design agent and the budget engine then read those products
instead of the demo catalogue.

The first network is Awin, because affiliate feeds are the authorised way to
get prices, stock and links (the product owner's rule: authorised sources
only, no scraping). The owner has not yet got a publisher account or merchant
approvals, so everything is built and tested against a fictitious sample feed;
switching to a real feed is configuration, not code.

## Goals

1. A command that imports one Awin product feed (from a file or a URL) for one
   market, validates every row, and writes merchants, products and price
   history. A dry run reports without writing.
2. A report of what was imported and what was rejected, with a reason per
   row, so the owner can see why a product is missing.
3. Products that leave the feed become inactive; nothing is deleted; history
   is kept.
4. The design agent, the budget engine and saved designs all read the same
   catalogue: real products for a market that has any, otherwise the demo
   catalogue exactly as today.
5. A second network (CJ, Impact, Rakuten) can be added later as one more
   adapter file without touching validation, writing or the catalogue.

## Non-goals

- No admin UI or dashboard for imports; the report goes to the terminal.
- No market is switched on by this stage; that is the owner's step once a
  real feed is imported and the legal texts are approved.
- No scheduled runs (a cron job comes once a real feed exists).
- No adapters other than Awin.
- No AI enrichment: styles are not guessed, descriptions are not rewritten.
- No price-drop alerts or monitoring features (history is stored, not used).
- No change to the budget engine's maths, the API shapes of stage 1, or the
  markets in `siteConfig.markets` (GB, DE).
- No change to how outbound clicks are counted: a click is never a sale.

## Anti-goals (failure even if it "works")

- Any price, delivery cost, stock state, discount, dimension or style that is
  not in the feed. Unknown stays unknown (null / `"unknown"`).
- Scraping, or fetching anything other than the feed URL the owner configured.
- Demo and real products mixed in one market's catalogue: a customer must
  never get an illustrative product next to a real one.
- A broken, truncated or wrong feed wiping the live catalogue.
- A product from an inactive merchant reaching a customer.
- Non-https product, affiliate or image links reaching a customer.
- The feed URL (which carries the owner's Awin API key) appearing in logs,
  reports, errors, or the repository.

## Constraints

- Stage 1 rules hold: money is integer minor units; prices are parsed from
  decimal strings, never through floats; deterministic results.
- Tables are the stage 1 tables (`supabase/migrations/0002_products.sql`).
  A schema change is allowed only if a goal cannot be met without it.
- Writes use the service role (`createServiceSupabase` in `src/auth/server.ts`,
  env from `readAuthEnv`). The site keeps working with no Supabase configured.
- Node 22, TypeScript, zod 4, Vitest; no new runtime dependency unless the
  plan justifies it (a CSV parser is small enough to write and test here).
- The session network blocks awin.com, so the Awin column names below come
  from Awin's published feed format as remembered, not checked today. They
  live in one mapping file and must be checked against the first real feed
  (see "Open items").

## Approaches considered

| Approach | Trade-off |
|---|---|
| **A. Per-request snapshot behind the existing synchronous `Catalog` (chosen).** `loadCatalog(market)` reads the market's active products once, caches them in memory for 5 minutes, and returns an object with today's `search`/`get` interface. | Smallest change to the agent and designs code (one `await` where the catalogue is obtained). Memory grows with catalogue size; fine for thousands of products per market, needs a paged search later for hundreds of thousands. Up to 5 minutes of staleness after an import. |
| B. Make `Catalog` asynchronous and query the database on every search. | Always fresh and scales further, but changes the agent loop, the server tools and their tests, for no benefit at today's size. |
| C. Real products only in the budget engine; the agent keeps the demo. | Least work, but the agent proposes demo ids that the budget engine would not know: the two halves stop meeting. Rejected. |

## Design

### 1. Feed adapters (`src/feeds/`)

- `FeedAdapter` interface: a network name (`"awin"`), and a function that turns
  one raw record (column name → string) into a `RawProduct` or a rejection.
- `awin.ts`: the Awin column map. Assumed columns (to verify):
  `aw_product_id`, `merchant_product_id`, `merchant_id`, `merchant_name`,
  `product_name`, `description`, `merchant_category`, `category_name`,
  `search_price`, `store_price`, `rrp_price`, `currency`, `delivery_cost`,
  `in_stock`, `stock_status`, `merchant_deep_link`, `aw_deep_link`,
  `merchant_image_url`, `aw_image_url`, `colour`, `dimensions`.
  - `source` = `"awin"`, `source_product_id` = `aw_product_id`.
  - Merchant id = `awin-<merchant_id>`, name = `merchant_name`.
  - `product_url` = `merchant_deep_link`; `affiliate_url` = `aw_deep_link`.
  - Price = `search_price`; original price = `rrp_price` only when it is
    greater than the price (otherwise null: no invented discount).
  - Image = `merchant_image_url`, else `aw_image_url`.
- Reading: CSV (RFC 4180, quoted fields with commas and newlines), optionally
  gzip-compressed, read as a stream so memory does not grow with feed size.

### 2. Validation and normalisation (`src/feeds/normalize.ts`)

Each row becomes a `FeedProduct` or a `Rejection { line, sourceProductId?,
reason }`. Rules, each with its reason code:

| Field | Rule | Rejected as |
|---|---|---|
| id | non-empty | `missing-id` |
| name | non-empty, trimmed, ≤ 300 chars | `missing-name` |
| price | decimal string with `.` and up to 2 decimals → minor units; `0` or negative rejected | `bad-price` |
| currency | must equal the market's currency (GB → GBP, DE → EUR) | `wrong-currency` |
| product link | https | `bad-link` |
| affiliate link | https when present, else null | (dropped to null, not rejected) |
| image | https | `no-image` (the agent needs a picture to render) |
| category | mapped by the category rules (below) | `unmapped-category` |
| duplicates | same `source_product_id` twice in one feed: the first wins | `duplicate` |

Kept as given or left unknown, never rejected:

- **Delivery:** a parseable `delivery_cost` gives known delivery (0 = free).
  Blank or unparseable is unknown. It is treated as per piece, the stage 1
  `Delivery`. If it is really per order, totals are overstated, never
  understated, so the budget limit still holds. Confirm with the first real
  feed. *(My call.)*
- **Availability:** `in_stock` `1`/`0` or a clear `stock_status`
  (in stock / out of stock, EN and DE). Anything else is `unknown`.
- **Dimensions:** width, depth and height in cm, only from unambiguous
  patterns, for example `W200 x D90 x H80 cm`, `200 x 90 x 80 cm` in that
  documented order, or `Breite: 200 cm`. Anything else is null. Values in
  mm or m are converted; inches are not guessed.
- **Colour:** as given. **Styles:** `[]`. **Rating:** null, because Awin
  feeds do not carry reliable ratings.

### 3. Category rules (`src/feeds/categories.ts`)

An ordered list of rules mapping to the nine categories, matched
case-insensitively on `merchant_category`, then `category_name`, then
`product_name`, in English and German.

- Multi-word phrases come before single words. For example, `sofa table` and
  `Couchtisch` map to `table` before `sofa` or `Couch` can match.
- The first rule that matches wins.
- If no rule matches, the row is rejected. A guessed category would put a
  lamp in the sofa slot.
- The list is data with its own tests. Adding a phrase is a one-line change.

### 4. Writing (`src/feeds/import.ts`)

The write plan is a pure function. Given the validated products and the rows
currently stored for this source and merchant(s), it returns:

- upserts;
- price-history rows;
- products to deactivate.

The writer then applies the plan with supabase-js in batches.

- **Upsert** keys on `(source, source_product_id)`. Each upsert sets
  `last_verified_at = now()`, `updated_at = now()` and `active = true`.
- **Price history:** a `product_prices` row is written on first import, and
  whenever price, currency or availability differs from the product's stored
  values.
- **Deactivation:** a product of a merchant in this feed that is missing from
  the feed becomes `active = false`.
- **Safety guard:** if a merchant's valid rows drop below 50 % of its
  currently active products, deactivation is skipped for that merchant. The
  report says why. `--force` overrides the guard.
- **Merchants:** a merchant that is new in the feed is created active. An
  existing merchant's `active` flag is never changed by an import, so the
  owner can switch one off.
- **Dry run** (`--dry-run`) computes the plan and the report and writes
  nothing.

### 5. The command (`scripts/import-feed.ts`, `npm run import:feed`)

```
npm run import:feed -- --network awin --market DE --file ./feed.csv.gz [--dry-run] [--force]
npm run import:feed -- --network awin --market GB --url-env AWIN_FEED_URL_GB
```

- `--url-env` names an environment variable that holds the feed URL. The URL
  carries the API key, so it never appears in arguments, the shell history or
  the output.
- Only that URL is fetched, plus at most 3 https redirects. Nothing else is
  fetched. The report names each host reached, but never a full URL, so the
  owner knows which hosts to allow. Failures are reported as status codes,
  never with the URL. *(My call.)*
- The command exits with status 1 when nothing valid was found, or when
  Supabase is not configured and this is not a dry run.
- The report lists:
  - rows read;
  - products new, updated and unchanged;
  - price changes;
  - deactivations, or why they were skipped;
  - rejections per reason, with up to 5 example lines each.

### 6. Live catalogue (`src/catalog/live.ts`)

- `loadCatalog(market): Promise<Catalog>` returns a snapshot of real products
  only when three things are true:
  - the market is switched on in the env var `LIVE_CATALOG_MARKETS`, for
    example `DE` or `GB,DE`. It is off by default;
  - Supabase is configured;
  - the market has at least one sellable product.

  Otherwise it returns `demoCatalog`. *(Builder check, my call: a few imported
  products must not silently replace the whole demo catalogue, and the legal
  texts must not become false on the first import.)*
- **Sellable:** the product and its merchant are active, and the product was
  verified within `LIVE_CATALOG_MAX_AGE_DAYS`, default 7. A merchant that
  drops out of its feed therefore disappears within a week, with no stale
  prices. *(My call; the owner can change the number.)*
- There is never a mix of the two in one market.
- The snapshot is cached per market for 5 minutes, and is loaded at most
  10 000 products per market, cheapest first. More than that is logged.
- If the database is unreachable, the cached snapshot is used, then the demo
  catalogue. The error is logged once.
- `Product` gains optional fields. Demo products leave them unset; live
  products always set them:
  - `priceMinor`;
  - `delivery` (the stage 1 `Delivery`);
  - `availability`;
  - `merchantId`;
  - `merchantFeeMinor`.
- `price` stays in major units for the agent's display. It is derived as
  `priceMinor / 100` for live products.
- The agent's `search_catalog` leaves out out-of-stock products, so the agent
  does not place what the budget engine would exclude. Unknown stock stays
  in. *(My call.)*
- The style filter is ignored for products that have no style slugs, which is
  every live product, so a style search does not come back empty. The model
  is not told about this. *(My call.)*
- For a live market, the agent prompt (`src/tools/prompt.ts`) swaps the
  "illustrative, no retailer or link" rule for one that says:
  - products are real offers from the named shop;
  - prices and stock are as the shop last reported, so they can change;
  - delivery is mentioned only when known;
  - nothing is ever bought on the customer's behalf.

  *(My call.)*
- `toCandidate` (`src/budget/from-catalog.ts`) uses those fields when present.
  The budget engine then gets exact cents, real delivery and stock.
- For live products, `url` is the affiliate link when there is one, else the
  product link. `retailer` is the merchant name. `illustrative` is false.
- Callers change from `demoCatalog` to `await loadCatalog(market)`:
  - the agent route (`src/app/api/agent/[tool]/route.ts`);
  - the budget request loader (`src/budget/request.ts`);
  - saved designs (`src/designs/store.ts`, `src/designs/view.ts`).
- A saved design keeps the name, price and link it was saved with. A later
  import does not rewrite history.

### 7. Customer-facing and legal text

*(The owner decided on 2026-12-17: "Да, подготви ги". The texts are drafted
in this stage. The owner or their lawyer approves them before any market is
switched on.)*

- **Shared source.** One helper reads `LIVE_CATALOG_MARKETS`. The catalogue
  and the legal pages both use it, so they cannot disagree. With no market
  switched on, every text stays exactly as it is today.
- **Terms of use, EN and DE** (`src/content/legal/{en,de}/terms.ts`, section
  "Example designs and demo products"). When at least one market is on, the
  section names those markets and says:
  - the products placed there are real offers from the named retailers,
    reached through affiliate links;
  - the retailer is the seller, and its site is what counts;
  - name, price, stock and delivery are as the retailer last reported, and
    can change before purchase;
  - we never buy anything on the user's behalf;
  - in the other markets, products stay illustrative, with today's wording.
- **Affiliate disclosure, EN and DE.** `hasRetailerLinks` is also true when a
  market is switched on. The existing "links are live" wording then shows.
- **Other screens.** `LEGAL_UPDATED` moves to the date of the change. The
  file-header comments and the admin dictionary lines that say "demo catalogue
  only" are updated to match.
- **Review.** The PR lists the new paragraphs side by side in EN and DE for
  the owner's legal review. This is not legal advice.

### 8. Tests

- **Unit tests** (Vitest) cover:
  - the CSV reader: quotes, embedded newlines and commas, gzip, a broken line;
  - the Awin mapping;
  - every validation rule and reason code;
  - category rules, including the phrase-before-word cases;
  - dimension parsing;
  - the write plan: new, changed, unchanged, removed, the 50 % guard and
    `--force`;
  - the live catalogue: mapping, the demo fallback, no mixing, the cache, and
    the cache surviving a database error;
  - the market switch, and the legal texts with no market, one market and
    both markets switched on;
  - `toCandidate` with live fields.
- **Fixture:** `src/feeds/fixtures/awin-sample.csv`, a hand-written, clearly
  fictitious feed of about 20 rows, covering each rule. It names no real
  merchant.
- **End to end:**
  - Use the throwaway Postgres with `supabase/tests/local-stub.sql`.
  - Put PostgREST (a single binary from its GitHub releases) in front of it,
    so the real supabase-js writer runs.
  - Run the import twice, then once more with rows removed, and check the
    tables with psql.
  - If PostgREST cannot run here, test the write plan as a pure function and
    the SQL constraints with psql, and record that the writer was not run end
    to end.

  *(My call.)*

## What is left to the builder

- Module boundaries inside `src/feeds/`, beyond the files named above.
- Batch sizes, and how the snapshot is shaped in memory.
- Exact report formatting.
- The full phrase lists for the category rules, beyond the examples here.

## Open items (need the owner or a real feed)

- Check the Awin column names and the `in_stock` / `stock_status` values
  against the first real feed. Only `awin.ts` and its fixture should change.
- Allow the feed host (Awin's product data host) in the environment's network
  before the first `--url-env` import from this environment.
- A Supabase project for the live tables. The free plan is full (two active
  projects).
