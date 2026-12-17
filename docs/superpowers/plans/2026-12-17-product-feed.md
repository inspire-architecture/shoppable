# Product Feed Importer and Live Catalogue (Stage 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An importer turns an Awin product feed into validated rows in the stage 1 product tables. Behind a per-market switch, the design agent, the budget engine and saved designs then read those real products instead of the demo catalogue. Legal texts follow the same switch.

**Architecture:**
- `src/feeds/` holds pure modules: a CSV reader, an Awin adapter, normalisation, category and dimension rules, and a write plan. A thin Supabase writer and a CLI script (`scripts/import-feed.ts`) wrap them.
- `src/catalog/live.ts` returns a cached, synchronous `Catalog` snapshot per market, or the demo catalogue.
- Callers obtain the catalogue with `await loadCatalog(market)`.

**Tech Stack:** TypeScript, Node 22 (`node:zlib`, `node:stream`, `fetch`), zod 4, Vitest, supabase-js 2, tsx for the script. For the end-to-end run: Postgres 16 and PostgREST.

**Spec:** `docs/superpowers/specs/2026-12-17-product-feed-design.md` (stage 1: `docs/superpowers/specs/2026-12-17-budget-engine-design.md`)

## Global Constraints

- **Money:** integer minor units, parsed from decimal strings. Never float arithmetic on feed prices.
- **Never invent data:** no price, delivery cost, stock, discount, dimension or style that is not in the feed. Unknown stays `null` / `"unknown"`. Styles are always `[]`.
- **Links:** product, affiliate and image links reach customers only when they start with `https://`.
- **No mixing:** demo and real products are never mixed in one market's catalogue.
- **Market switch:** `LIVE_CATALOG_MARKETS` (comma list of `GB`/`DE`) is off by default. With no market on, every customer-facing text and behaviour is exactly as today.
- **Sellable product:** the product and its merchant are active, and `last_verified_at` is within `LIVE_CATALOG_MAX_AGE_DAYS` (default 7).
- **Feed URL secrecy:** the feed URL (it carries the API key) never appears in arguments, logs, reports, errors or the repository. Only host names may be printed.
- **Fetching:** only the configured URL is fetched, with at most 3 https redirects.
- **Merchants:** an import never changes an existing merchant's `active` flag. New merchants are created active.
- **No new runtime dependency.** Dev tooling for the end-to-end run may be downloaded into the scratch area, not added to `package.json`.
- **Unchanged:** stage 1 API shapes, `siteConfig.markets`, and migrations `0001`/`0002`.
- **Attribution:** every commit ends with:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_015GRYNDYjy2wyYLffdnAoWz`

## Review Focus

- **Decimal commas or thousands separators in a price** (`"1.299,00"`, `"1,299.00"`): rejected as `bad-price`, never read as 1.299 or 1299 by accident. Test in Task 3.
- **A feed for the wrong market** (a GBP feed imported with `--market DE`): every row is rejected as `wrong-currency`, and nothing is deactivated. Test in Task 4.
- **A truncated feed** (the download is cut off mid-file): the 50 % guard keeps the catalogue, and a broken last line is a rejection, not a crash. Test in Tasks 1 and 4.
- **A market switched on with zero sellable products:** the demo catalogue is shown, never an empty one. Test in Task 6.
- **A feed URL in an error:** a failed fetch prints only the status and the host. Test in Task 5.

---

### Task 1: CSV reader

**Files:**
- Create: `src/feeds/csv.ts`
- Test: `src/feeds/csv.test.ts`

**Interfaces:**
- Produces: `readCsv(input: AsyncIterable<Uint8Array | string>): AsyncGenerator<CsvRecord>`.
  - `CsvRecord = { line: number; fields: Record<string, string> } | { line: number; error: "column-count" | "unterminated-quote" }`.
  - The first record is the header. `line` is the 1-based physical line where the record starts.
- Produces: `maybeGunzip(input: AsyncIterable<Uint8Array>): AsyncIterable<Uint8Array>`. It decompresses when the first two bytes are `1f 8b`, and passes the input through otherwise.

- [ ] **Step 1: Write failing tests** `csv.test.ts` (`// @vitest-environment node`):
  - "reads a header and rows": `a,b\n1,2\n` gives one record `{line:2, fields:{a:"1",b:"2"}}`.
  - "keeps commas and newlines inside quotes, and doubled quotes": `"x, y"`, `"line1\nline2"` and `"say ""hi"""` read as `x, y`, `line1\nline2` and `say "hi"`.
  - "handles CRLF and a missing final newline".
  - "splits records across chunk boundaries": feed the same text one byte per chunk and get identical output.
  - "reports a row with the wrong number of columns and continues": gives `{line:3, error:"column-count"}`, and the next row is still read.
  - "reports an unterminated quote at the end of input" (a truncated feed): gives `{error:"unterminated-quote"}`, with no throw.
  - "gunzips gzip input and passes plain input through": use `gzipSync` from `node:zlib`.
- [ ] **Step 2: Run** `npx vitest run src/feeds/csv.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** a character-level state machine over decoded text, using `TextDecoder` with `stream: true`. It does not hold the whole file. `maybeGunzip` uses `zlib.createGunzip()` through `Readable.from`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(feeds): read CSV feeds as a stream`.

### Task 2: Category and dimension rules

**Files:**
- Create: `src/feeds/categories.ts`, `src/feeds/dimensions.ts`
- Test: `src/feeds/categories.test.ts`, `src/feeds/dimensions.test.ts`

**Interfaces:**
- Produces: `mapCategory(texts: (string | null | undefined)[]): Category | null`.
  - `texts` are tried in order: merchant category, network category, product name.
  - Within each text, rules are tried in list order; the first match wins.
  - `Category` comes from `@/budget/types`.
- Produces: `CATEGORY_RULES: readonly { category: Category; phrases: readonly string[] }[]`. Phrases are lower-case EN and DE, matched on word boundaries, case-insensitively, with umlauts kept.
- Produces: `parseDimensions(text: string | null | undefined): { widthCm: number | null; depthCm: number | null; heightCm: number | null }`.

- [ ] **Step 1: Write failing tests:**
  - `mapCategory`:
    - `["Living Room > Sofas"]` → `"sofa"`; `["Wohnzimmer > Couchtische"]` → `"table"`; `["Sofa table"]` → `"table"`. These are phrase-before-word cases.
    - `["Esszimmerstühle"]` → `"chair"`; `["Sessel"]` → `"armchair"`; `["Stehleuchte"]` → `"lighting"`; `["Teppich"]` → `"rug"`; `["Kommode"]` → `"storage"`; `["Boxspringbett"]` → `"bed"`; `["Vase"]` → `"decor"`.
    - `[null, "", "Fridge freezer"]` → `null`.
    - `[null, "Furniture", "Oak dining chair"]` → `"chair"`: it falls through to the name when earlier texts do not match.
  - `parseDimensions`:
    - `"W200 x D90 x H80 cm"` → 200/90/80.
    - `"B 200 x T 90 x H 80 cm"` → 200/90/80.
    - `"200 x 90 x 80 cm"` → 200/90/80, in the documented width × depth × height order.
    - `"2000 x 900 x 800 mm"` → 200/90/80.
    - `"Breite: 200 cm"` → width 200, others null.
    - `"approx. 6ft wide"` → all null. `"80 x 80"` with no unit → all null. `null` → all null.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** `mapCategory` lower-cases the text and tests each phrase with a regex `(^|[^\p{L}])phrase` using the `u` flag. Compound German words (`Couchtische`) need a prefix match on the phrase `couchtisch`, so match the phrase at a word start, not at a word end. Order the list so `couchtisch`, `sofa table`, `coffee table`, `beistelltisch` and `esstisch` come before `sofa`, `couch` and `tisch`. Dimensions use anchored regexes for the patterns above only. The units are cm, mm and m. Return null for anything else.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(feeds): map feed categories and sizes`.

### Task 3: Feed products, Awin adapter and validation

**Files:**
- Create: `src/feeds/types.ts`, `src/feeds/awin.ts`, `src/feeds/normalize.ts`, `src/feeds/fixtures/awin-sample.csv`
- Test: `src/feeds/normalize.test.ts`, `src/feeds/awin.test.ts`

**Interfaces:**
- Consumes: `CsvRecord` (Task 1), `mapCategory` and `parseDimensions` (Task 2), and `parseMajor` from `@/budget/money`.
- Produces in `types.ts`:
  - `FeedMarket = "GB" | "DE"`; `MARKET_CURRENCY: Record<FeedMarket, "GBP" | "EUR">`.
  - `RawProduct`: the adapter output, all strings or null. Fields: `sourceProductId`, `merchantId`, `merchantName`, `name`, `categoryTexts: string[]`, `price`, `originalPrice`, `currency`, `deliveryCost`, `inStock`, `stockStatus`, `productUrl`, `affiliateUrl`, `imageUrl`, `colour`, `dimensions`.
  - `FeedProduct` maps 1:1 to the `products` columns, in camelCase:
    - `source`, `sourceProductId`, `merchantId`, `merchantName`, `country`, `name`, `category`;
    - `images: string[]`;
    - `priceMinor: number`, `originalPriceMinor: number | null`, `currency`;
    - `widthCm`, `depthCm`, `heightCm`;
    - `colour`;
    - `availability: "in-stock" | "out-of-stock" | "unknown"`;
    - `deliveryCostMinor: number | null`;
    - `productUrl`, `affiliateUrl: string | null`.
  - `RejectReason = "missing-id" | "missing-name" | "bad-price" | "wrong-currency" | "bad-link" | "no-image" | "unmapped-category" | "duplicate" | "bad-row"`.
  - `Rejection = { line: number; sourceProductId: string | null; reason: RejectReason }`.
  - `FeedAdapter = { network: string; toRaw(fields: Record<string, string>): RawProduct }`.
- Produces: `awinAdapter: FeedAdapter`, using the spec §1 column map. `merchantId` becomes `awin-<merchant_id>`. `imageUrl` is `merchant_image_url`, else `aw_image_url`.
- Produces: `normalize(raw: RawProduct, line: number, market: FeedMarket, source: string): FeedProduct | Rejection`.
- Produces: `async function* normalizeFeed(records: AsyncIterable<CsvRecord>, adapter: FeedAdapter, market: FeedMarket): AsyncGenerator<FeedProduct | Rejection>`. It applies `duplicate` (the first id wins) and maps CSV errors to `bad-row`.

- [ ] **Step 1: Write the fixture.** About 20 rows with the Awin header from spec §1. The merchants are fictitious, `Musterhaus Möbel` and `Example Interiors`. The rows cover each reason and keep rule:
  - a valid sofa, table, chair and lamp;
  - `search_price` `0`, `-5`, `1.299,00`, `1,299.00` and `12.345`;
  - a GBP row;
  - an `http://` link and no image;
  - an unmapped category and a duplicate id;
  - `rrp_price` lower than the price;
  - delivery `""`, `"0"` and `"4.95"`;
  - `in_stock` `1`/`0`/`""`, and `stock_status` `"in stock"`, `"Auf Lager"`, `"out of stock"` and `"nicht vorrätig"`.

  Put a header comment in the test file, not in the CSV, saying the data is fictitious and the column names still need checking against a real feed.
- [ ] **Step 2: Write failing tests** `normalize.test.ts`:
  - **One test per reason code** with the exact reason. Prices `"0"`, `"-5"`, `"1.299,00"`, `"1,299.00"` and `"12.345"` are all `bad-price`. `"499.9"` gives 49990.
  - **Currency:** `GBP` with market `DE` is `wrong-currency`.
  - **Links:** an `http://` affiliate URL becomes `affiliateUrl: null`, while the row is still accepted. An `http://` product URL is `bad-link`.
  - **Original price:** `originalPriceMinor` is null when the rrp is ≤ the price or unparseable, and set when it is higher.
  - **Delivery:** `""` → null, `"0"` → 0, `"4.95"` → 495, `"free"` → null.
  - **Availability:** `in_stock` `"1"`/`"0"` → in/out. `stockStatus` `"in stock"`/`"Auf Lager"` → in-stock; `"out of stock"`/`"nicht vorrätig"` → out-of-stock; anything else → unknown.
  - **Name:** trimmed to 300 characters at most. Longer is cut, not rejected.

  `awin.test.ts`, test "reads the sample feed":
  - `normalizeFeed(readCsv(file stream), awinAdapter, "DE")` gives exactly the expected counts of accepted rows and of each reason, as constants in the test;
  - the first accepted product deep-equals a literal `FeedProduct`;
  - the duplicate is rejected on its second occurrence.
- [ ] **Step 3: Run** `npx vitest run src/feeds`. Expected: FAIL.
- [ ] **Step 4: Implement** `types.ts`, `awin.ts` and `normalize.ts`. Prices use `parseMajor` from stage 1, which already rejects commas and more than 2 decimals. `0` is then rejected separately. `images` is `[imageUrl]`.
- [ ] **Step 5: Run.** Expected: PASS.
- [ ] **Step 6: Commit** `feat(feeds): validate Awin feed rows`.

### Task 4: Write plan

**Files:**
- Create: `src/feeds/plan.ts`
- Test: `src/feeds/plan.test.ts`

**Interfaces:**
- Consumes: `FeedProduct` (Task 3).
- Produces:
  - `StoredProduct = { id: string; source: string; sourceProductId: string; merchantId: string; country: string; priceMinor: number | null; currency: string; availability: string; active: boolean }`.
  - `WritePlan`, with these fields:
    - `merchants: { id: string; name: string; country: string; currency: string }[]` (new only);
    - `upserts: FeedProduct[]`;
    - `priceRows: { sourceProductId: string; priceMinor: number; currency: string; availability: string }[]`;
    - `deactivate: string[]` (stored product ids);
    - `guarded: { merchantId: string; valid: number; active: number }[]`;
    - `counts: { new: number; updated: number; unchanged: number; priceChanges: number }`.
  - `planWrites(products: FeedProduct[], stored: StoredProduct[], knownMerchantIds: ReadonlySet<string>, options: { force: boolean }): WritePlan`.
  - `stored` is every stored row of the same `source` and `country` for the merchants present in `products`. Deactivation is limited to those merchants, in that market.

- [ ] **Step 1: Write failing tests:**
  - **"new product: upsert and a price row".**
  - **"same price and stock: upsert (to refresh last_verified_at), no price row, counted unchanged".**
  - **"price, currency or availability changed: a price row, counted updated and a price change"** (the last only when the price changed).
  - **"product missing from the feed: deactivated".**
  - **Inactive stored products:**
    - an already-inactive stored product that is still missing is not listed again;
    - a stored inactive product that is back in the feed is upserted, which reactivates it, with a price row.
  - **50 % guard:**
    - a merchant with 10 active stored products and 4 valid rows → `deactivate` has none of its products, and `guarded` = `[{merchantId, valid:4, active:10}]`;
    - with 5 rows → deactivates the 5 missing ones;
    - `force: true` with 4 rows → deactivates 6.
  - **"wrong-market feed: zero valid products plans nothing"** (Review Focus).
  - **"a merchant not in knownMerchantIds is listed once in merchants".**
  - **"output order is stable":** sort upserts and price rows by `sourceProductId`, deactivate by id.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `planWrites` as a pure function. The guard is skipped when `valid * 2 < active`, unless `force` is set.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(feeds): plan imports without touching the database`.

### Task 5: Writer, fetch and the import command

**Files:**
- Create: `src/feeds/fetch-feed.ts`, `src/feeds/writer.ts`, `src/feeds/report.ts`, `scripts/import-feed.ts`
- Modify: `package.json` (script `"import:feed": "tsx scripts/import-feed.ts"`), `supabase/README.md` (section "Importing a product feed")
- Test: `src/feeds/fetch-feed.test.ts`, `src/feeds/report.test.ts`, `src/feeds/writer.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4. `readAuthEnv` from `@/auth/env`; build a service client with `createClient(url, serviceRoleKey, { auth: { persistSession: false } })`, matching `createServiceSupabase`.
- Produces:
  - `fetchFeed(url: string, fetchImpl?: typeof fetch): Promise<{ body: AsyncIterable<Uint8Array>; hosts: string[] }>`.
    - Use `redirect: "manual"` and follow at most 3 `https:` `Location`s.
    - Throws `FeedFetchError` with `{ status: number | null; host: string }` only.
  - `loadStored(client, source, country, merchantIds): Promise<{ stored: StoredProduct[]; knownMerchantIds: Set<string> }>`.
  - `applyPlan(client, plan, market): Promise<void>`. It upserts in batches of 500, with conflict target `source,source_product_id`, setting `last_verified_at`/`updated_at` to now and `active` to true. It then inserts price rows (resolving `product_id` by source id after the upsert) and deactivates in batches.
  - `formatReport(input: { rowsRead: number; plan: WritePlan; rejections: Rejection[]; hosts: string[]; dryRun: boolean }): string`. It lists up to 5 example lines per reason.
  - CLI: `--network awin --market GB|DE` with either `--file <path>` or `--url-env <VAR>`, plus optional `--dry-run` and `--force`.
    - Exit 1 when no valid products were found, or when Supabase is not configured and this is not a dry run.

- [ ] **Step 1: Write failing tests:**
  - `fetch-feed.test.ts`, with a fake `fetchImpl`:
    - follows 2 redirects and reports the hosts;
    - refuses an `http:` redirect;
    - refuses a 4th redirect;
    - on a 403 the thrown error's message and every property have no `?`, no path and no key. Use the test URL `https://feeds.example/p?apikey=SECRET`; `JSON.stringify(error)` and `String(error)` must not contain `SECRET` or `apikey` (Review Focus).
  - `report.test.ts`:
    - the report includes counts, reasons with examples and hosts;
    - a dry run says "dry run, nothing written";
    - guarded merchants are named with the valid/active numbers.
  - `writer.test.ts`: `applyPlan` with a recording fake client gets batches of at most 500 and the conflict target `source,source_product_id`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the three modules and the script. The script reads the file (`fs.createReadStream`) or the URL from `process.env[<VAR>]`, then pipes it through `maybeGunzip` → `readCsv` → `normalizeFeed`. It then runs `loadStored` → `planWrites` → `applyPlan`, skipped on a dry run, and prints `formatReport`. Wrap the whole run so that any error prints `error.message` only and never the URL.
- [ ] **Step 4: Run** `npx vitest run src/feeds`. Expected: PASS.
- [ ] **Step 5: End-to-end run, as a recorded check (not a Vitest test).**
  1. Start the throwaway Postgres 16, as in stage 1, with `local-stub.sql`, `0001` and `0002`.
  2. Download the PostgREST static Linux binary from its GitHub releases into the scratchpad.
  3. Run it with `db-anon-role=anon`, a JWT secret, and the database URI.
  4. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to a JWT with `role: service_role` signed with that secret, plus the other `readAuthEnv` variables with dummy values.
  5. Run `npm run import:feed -- --network awin --market DE --file src/feeds/fixtures/awin-sample.csv` twice.
     Expected: the second run reports 0 new and 0 price changes.
  6. Run once more with a copy of the fixture missing 2 valid rows.
     Expected: 2 deactivated, or the guard message if fewer than half remain.
  7. Check the counts with psql.
  8. If PostgREST cannot run, record "end-to-end not run" in the ledger.
- [ ] **Step 6: Write** the README section (the command, `--url-env`, dry run, guard, the hosts to allow) and **commit** `feat(feeds): import a feed into the product tables`.

### Task 6: Live catalogue and the market switch

**Files:**
- Create: `src/catalog/live-markets.ts`, `src/catalog/live.ts`
- Modify:
  - `src/catalog/types.ts`: optional live fields on `Product`.
  - `src/budget/from-catalog.ts`.
  - `src/budget/request.ts`: `loadCandidates` becomes async.
  - `src/app/api/budget/packages/route.ts`, `src/app/api/budget/replace/route.ts`.
  - `src/app/api/agent/[tool]/route.ts`.
  - `src/designs/store.ts`; `src/designs/view.ts` (`toShoppingListDesign` takes a `Catalog`).
  - `src/app/[locale]/account/designs/[id]/page.tsx`.
- Test: `src/catalog/live.test.ts`, `src/catalog/live-markets.test.ts`, `src/budget/from-catalog.test.ts` (extend). Update the existing tests of the changed callers.

**Interfaces:**
- Produces:
  - `liveMarkets(env?: Record<string, string | undefined>): ReadonlySet<"GB" | "DE">`. It parses `LIVE_CATALOG_MARKETS`, trims and upper-cases each entry, and ignores anything but GB/DE.
  - `maxAgeDays(env?): number`. It reads `LIVE_CATALOG_MAX_AGE_DAYS`, defaults to 7, and allows only integers from 1 to 365; anything else gives 7.
- `Product` gains optional fields, which live products always set:
  - `priceMinor?: number`;
  - `delivery?: Delivery`;
  - `availability?: "in-stock" | "out-of-stock" | "unknown"`;
  - `merchantId?: string`;
  - `merchantFeeMinor?: number | null`.
- Produces: `loadCatalog(market: "GB" | "DE", deps?: { env?; fetchRows?: (market, since: Date) => Promise<LiveRow[]>; now?: () => Date }): Promise<Catalog>`.
  - The default `fetchRows` uses the service client from `@/auth/server`. It selects active products of active merchants with `last_verified_at >= since`, `country = market`, ordered by `price_minor` ascending, at most 10 000 rows, joined to the merchant's name and `delivery_fee_minor`.
  - `clearCatalogCache(): void` is for tests.
- Product mapping:
  - `id` is the product uuid; `price` = `priceMinor / 100`; `retailer` is the merchant name;
  - `url` = `affiliate_url ?? product_url`; `image` = `images[0]`; `styles` is `[]`; `illustrative` is false;
  - `delivery`: `delivery_cost_minor` null → unknown, 0 → free, otherwise known;
  - `merchantFeeMinor` is the merchant's `delivery_fee_minor`.
- Interface for Task 7: `isLive(catalog: Catalog): boolean`. Set a non-enumerable marker on live snapshots.

- [ ] **Step 1: Write failing tests** `live.test.ts`, with a fake `fetchRows` and env:
  - **Switch off, Supabase unconfigured, or 0 rows:** the market off returns `demoCatalog` and `fetchRows` is not called. Unconfigured Supabase returns `demoCatalog`. On with 0 rows also returns `demoCatalog` (Review Focus).
  - **"market on with rows: only live products, none from the demo".** `get("mustard-velvet-sofa-gb")` is undefined.
  - **"maps a row to a Product exactly"**, as a deep-equal literal.
  - **"passes since = now − maxAgeDays".**
  - **Cache:**
    - within 5 minutes `fetchRows` is called once;
    - after 5 minutes it is called again;
    - when it throws after a successful load, the cached snapshot is returned;
    - when it throws with no cache, `demoCatalog` is returned and the error is logged once.
  - **"search keeps today's semantics":** filters by category, maxPrice, text and limit; cheapest first.

  `live-markets.test.ts`: `"de, GB ,FR"` → {DE, GB}; unset → empty; `maxAgeDays("0")`, `("x")` and `("400")` → 7; `("14")` → 14.

  `from-catalog.test.ts`: a live product uses `priceMinor` as-is (12345 stays 12345), and passes through delivery, availability, merchantId and merchantFeeMinor. A demo product is unchanged.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**, then change each caller to `await loadCatalog(market)`:
  - **Agent route:** the market comes from what the route already uses for currency and locale; read the route.
  - **Budget routes:** use `r.country`.
  - **`saveDesign`:** use the market of `input.currency`. For a live product, the stored `url` is the catalogue `url`.
  - **Design page:** use the market from `designCurrency`, and pass the catalogue to `toShoppingListDesign`.
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit`. Expected: all pass. Existing tests are updated only where a signature became async or gained a catalogue parameter; their assertions are unchanged.
- [ ] **Step 5: Commit** `feat(catalog): read live products per market behind a switch`.

### Task 7: The agent with live products

**Files:**
- Modify: `src/agent/server-tools.ts` (`search_catalog`), `src/tools/prompt.ts`, `src/agent/loop.ts` (only if needed to pass `live`)
- Test: the existing `server-tools` and `prompt` tests (extend)

**Interfaces:**
- Consumes: `isLive(catalog)` (Task 6).
- `buildRules` (or the function in `prompt.ts` that holds the rule list) gains a `liveCatalog: boolean` input. With `false`, the output is byte-identical to today.

- [ ] **Step 1: Write failing tests:**
  - search_catalog, out of stock: on a live catalogue the result has no `availability: "out-of-stock"` products, while `"unknown"` stays.
  - search_catalog, style filter: on a live catalogue a `style` argument is ignored for products whose `styles` is empty, so results are not empty. On the demo catalogue the style filter behaves as today.
  - search_catalog, retailer field: live results include `retailer`; demo results are unchanged.
  - Prompt, live catalogue: with `liveCatalog: true` the rules contain the exact sentence:
    "Catalogue products are real offers from the shop named with each one. Prices and stock are as the shop last reported and can change; mention delivery only when the product states it. You never buy anything for the user: the shopping list links to the shop."
    The rules do not contain "illustrative examples".
  - Prompt, demo catalogue: with `false` the rules equal today's snapshot.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/agent src/tools`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(agent): speak about live products honestly`.

### Task 8: Legal and customer texts follow the switch

**Files:**
- Modify:
  - `src/content/legal/en/terms.ts`, `src/content/legal/de/terms.ts`;
  - `src/content/legal/en/affiliate-disclosure.ts`, `src/content/legal/de/affiliate-disclosure.ts`;
  - `src/content/legal/en/shared.ts` and its `de` counterpart (`LEGAL_UPDATED`), only if the live branch must change the date. See Step 3.
  - `src/i18n/dictionaries/admin.ts`: lines that say "demo catalogue" only.
- Test: the existing legal tests (extend) or a new `src/content/legal/live.test.ts`

**Interfaces:**
- Consumes: `liveMarkets()` (Task 6).
- `terms(config, live = liveMarkets())` and `affiliateDisclosure(config, live = liveMarkets())`: add the `live` parameter with that default. Follow each file's existing export shape.

- [ ] **Step 1: Write failing tests:**
  - **Off:** with `live` empty, both documents in both languages deep-equal today's output. Capture it before editing.
  - **One market on** (`{"DE"}`), terms EN, section "Example designs and demo products":
    - the heading is "Example designs and products";
    - the body contains the market name "Germany";
    - the body has these exact sentences:
      - "In Germany, the products the tools place are real offers from the retailers named with them, reached through affiliate links."
      - "The retailer is the seller, and its own website is what counts: name, price, stock and delivery are as the retailer last reported them and can change before you buy."
      - "We never buy anything on your behalf."
      - "In the United Kingdom, the products remain illustrative: they are not offers, no retailer sells them through this site, and they have no links."
  - **Both markets on:** the last sentence is absent.
  - **Terms DE:** the same structure in German, with heading "Beispieldesigns und Produkte". The body has these exact sentences:
    - "In Deutschland sind die Produkte, die die Werkzeuge platzieren, echte Angebote der jeweils genannten Händler, erreichbar über Affiliate-Links."
    - "Verkäufer ist der Händler, und es gilt seine eigene Website: Name, Preis, Verfügbarkeit und Lieferung entsprechen dem zuletzt vom Händler gemeldeten Stand und können sich vor dem Kauf ändern."
    - "Wir kaufen niemals etwas in Ihrem Namen."
    - For GB still illustrative: "Im Vereinigten Königreich bleiben die Produkte illustrativ: Sie sind keine Angebote, kein Händler verkauft sie über diese Website, und sie haben keine Links."
  - **Affiliate disclosure:** with `live` non-empty, both languages show the existing "links are live" sentence.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Keep the "off" output identical.
  - `LEGAL_UPDATED` stays as it is in this task. The owner sets the date when approving the live texts; record this as a ruling.
  - Update the file-header comments and the admin dictionary lines to say "demo catalogue unless a market is switched on".
- [ ] **Step 4: Run** `npm test && npx tsc --noEmit && npm run lint`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(legal): describe live products where a market is switched on`.
