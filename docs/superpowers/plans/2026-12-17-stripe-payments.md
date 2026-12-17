# Paid Design Packages with Stripe Checkout (Stage 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Signed-in customers buy BASIC, SMART or COMPLETE once through Stripe Checkout. Only a verified webhook turns the order into a project with rights. Free designs become 1024 px previews, and paying unlocks the preview the customer liked. The admin edits prices and refunds orders. Everything sits behind `PAYMENTS_ENABLED`, which is off by default; while it is off, nothing visible changes.

**Architecture:**
- `src/billing/` holds:
  - pure rules: packages, config, offers, breakdown and webhook handling;
  - a `BillingSource` port (Supabase service role; a memory fake for tests);
  - a `PaymentGateway` port (Stripe SDK; a fake for tests).
- `src/email/` holds a `Mailer` port: Resend over `fetch`, a no-op, and a fake.
- Postgres functions in migration `0003_payments.sql` do every state change that must be atomic.
- Routes and pages call the ports. They never call Stripe or Supabase directly.

**Tech Stack:** Next.js 16 App Router, TypeScript, zod 4, Vitest, supabase-js 2, `stripe` 23.3.0 (new), `sharp` 0.35.6 (made a direct dependency), Postgres 16 with PostgREST for the database checks.

**Spec:** `docs/superpowers/specs/2026-12-17-stripe-payments-design.md`

## Global Constraints

- **Money:** integer minor units in all new code and tables. The legacy `payments.amount numeric` is written as exact major units (`amount_minor / 100` in SQL). There is no float arithmetic on money.
- **Switch:** `PAYMENTS_ENABLED=1` together with valid Stripe env and auth with a service role makes `paymentsEnabled()` true. Anything else is off. While it is off, these stay byte-identical to `main`:
  - render events;
  - the workspace;
  - picture responses;
  - legal texts;
  - the 36 agent prompts.

  Billing pages return 404 and billing API routes return 503 `{error:"payments-off"}`.
- **Keys:** `STRIPE_SECRET_KEY` must match `^(sk|rk)_test_`, or `^(sk|rk)_live_` together with `PAYMENTS_ALLOW_LIVE=1`. `STRIPE_WEBHOOK_SECRET` must match `^whsec_`.
- **Rights come only from** `fulfil_order` (webhook) and `attach_design` (SQL). Never from a redirect, a query parameter or the request body.
- **Prices:** seed EUR basic 490, smart 990, complete 2490, all active. No GBP rows. An amount must be an integer from 50 to 100000.
- **On sale:** the package has an active price in the market's currency. SMART and COMPLETE also need the market in `liveMarkets()`.
- **Rights per package:** basic 1 design / 1 room; smart 3 / 1, with a budget breakdown; complete 15 / 5, with a budget breakdown and a home list. All packages give full resolution.
- **Preview:** 1024 px on the long side, JPEG quality 80, made with `sharp`. A design is shown full size when `project_id ? project.status==='active' : !preview`.
- **Consent version:** `"2026-12-17"`. The checkbox text is:
  - EN: "I want my package to start immediately. I understand that once it starts I lose my right to cancel within 14 days."
  - DE: "Ich möchte, dass mein Paket sofort beginnt. Mir ist bekannt, dass ich mit Beginn mein Widerrufsrecht von 14 Tagen verliere."
- **Default room name:** "Room 1" (EN) / "Raum 1" (DE). A room name is 1–60 characters after trimming.
- **Same-origin:** every browser POST goes through `isSameOrigin` (`src/auth/same-origin.ts`). The webhook is the one exception and checks the signature instead.
- **Emails:** never block or undo a state change. Send only after a function returns `fulfilled` or a refund that changed something. No marketing emails.
- **Network:** tests never reach Stripe or Resend. The gateway and mailer take an injectable `fetch`.
- **New runtime dependencies:** `stripe@23.3.0` and `sharp@0.35.6`, and no others. Resend is called with `fetch`, not the `resend` package that the spec mentions: this is a ruling, and it avoids a dependency for one POST.
- **Attribution:** every commit ends with:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_015GRYNDYjy2wyYLffdnAoWz`

## Review Focus

- **Reading the full picture straight from Supabase Storage** with the customer's own session, bypassing the picture route: this must be denied once the migration is applied. Tests in Task 2 (database check) and Task 8 (`openPicture` uses the service client).
- **A customer inserting or updating their own `designs` row** with the anon key (`preview=false`, `project_id` of their own project): this must be denied. Test in Task 2.
- **Webhook events delivered twice at once, or out of order** (completed after expired; `charge.refunded` before completed): exactly one project, and no error loops. Tests in Task 6.
- **A price changed by the admin between checkout and payment:** the charge and the check use the order's stored amount, so it is fulfilled normally. Test in Task 6.
- **The last right used in two tabs at once:** one render is attached, and the other is saved as a preview with no error shown. Test in Task 9.

---

### Task 1: Packages, switch and offers

**Files:**
- Create: `src/billing/packages.ts`, `src/billing/config.ts`, `src/billing/offers.ts`
- Test: `src/billing/packages.test.ts`, `src/billing/config.test.ts`, `src/billing/offers.test.ts`

**Interfaces:**
- Produces:
  - `type PackageCode = "basic" | "smart" | "complete"`.
  - `PACKAGE_CODES: readonly PackageCode[]`.
  - `type PackageRights = { designs: number; rooms: number; fullResolution: true; budgetBreakdown: boolean; homeList: boolean }`.
  - `PACKAGES: Readonly<Record<PackageCode, PackageRights>>`.
  - `isPackageCode(v: unknown): v is PackageCode`.
  - `needsLiveCatalogue(code): boolean`, true for smart and complete.
- Produces:
  - `type PaymentsEnv = { stripeKey: string; webhookSecret: string; automaticTax: boolean; live: boolean }`.
  - `readPaymentsEnv(env = process.env): PaymentsEnv | null`. It returns null unless the switch is on and the keys are valid.
  - `paymentsEnabled(env = process.env): boolean`. True when `readPaymentsEnv` is non-null and `readAuthEnv(env)?.serviceRoleKey` is set.
- Produces:
  - `type PackagePrice = { packageCode: PackageCode; currency: Currency; amountMinor: number; active: boolean; updatedAt: string; updatedBy: string | null }`.
  - `type Offer = { code: PackageCode; rights: PackageRights; amountMinor: number; currency: Currency }`.
  - `offersFor(market: Market, prices: PackagePrice[], live: ReadonlySet<Market>): Offer[]`, ordered basic, smart, complete.
  - `currencyOf(market): Currency`.
  - `defaultMarket(locale: Locale): Market` (en→GB, de→DE).
  - `isValidAmountMinor(n: unknown): n is number` (integer, 50–100000).

- [ ] **Step 1: Write failing tests:**
  - packages: the table values from Global Constraints.
  - config:
    - off when `PAYMENTS_ENABLED` is missing or `"0"`;
    - off with `sk_live_x` unless `PAYMENTS_ALLOW_LIVE=1`;
    - off with a bad webhook secret;
    - `automaticTax` only for `"1"`;
    - `paymentsEnabled` false without a service role key.
  - offers:
    - DE with the seed prices and DE not live gives only basic at 490 EUR;
    - DE live gives all three;
    - GB with no GBP prices gives `[]`;
    - an inactive price is excluded;
    - `isValidAmountMinor(49)` false, `(50)` true, `(100000)` true, `(100001)` false, `(4.9)` false.
- [ ] **Step 2: Run** `npx vitest run src/billing`. Expected: FAIL, modules missing.
- [ ] **Step 3: Implement** following the `src/catalog/live-markets.ts` env-reader pattern.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit** `feat(billing): packages, payments switch and offers`.

### Task 2: Migration 0003 and database checks

**Files:**
- Create: `supabase/migrations/0003_payments.sql`, `scripts/db/payments-check.sql`, `scripts/db/payments-race.sh`
- Modify: `supabase/README.md` (migration list and what 0003 changes)

**Interfaces:**
- Produces these tables, with RLS on and no policies. Only the service role reads or writes them; `revoke all … from anon, authenticated`.
  - `package_prices(package_code text check in (…), currency text check in ('GBP','EUR'), amount_minor bigint check between 50 and 100000, active bool, updated_at, updated_by text, primary key(package_code,currency))`, seeded as in Global Constraints.
  - `orders(id uuid pk default gen_random_uuid(), user_id uuid null references auth.users on delete set null, customer_email text not null, package_code, currency, amount_minor bigint, design_id uuid null references designs on delete set null, status text check in ('pending','paid','expired','failed','refunded','partially_refunded') default 'pending', refunded_minor bigint default 0, consent_at timestamptz not null, consent_version text not null, stripe_session_id text unique, stripe_payment_intent text unique, created_at, paid_at, refunded_at)`.
  - `projects(id uuid pk, user_id null on delete set null, order_id uuid unique not null references orders, package_code, name text, designs_total int, designs_used int default 0 check (designs_used <= designs_total), rooms_total int, budget_breakdown bool, home_list bool, status text check in ('active','revoked'), created_at)`.
  - `project_rooms(project_id references projects on delete cascade, room text check (char_length between 1 and 60), chosen_design_id uuid null references designs on delete set null, primary key(project_id, room))`.
  - `stripe_events(id text pk, type text, received_at, processed_at null)`.
- `designs` gains:
  - `project_id uuid null references projects on delete set null`;
  - `room text null`;
  - `preview boolean not null default false`.
- `payments` gains `order_id uuid unique null references orders on delete set null`.
- **Security changes:**
  - revoke `insert, update` on `designs` and `design_items` from `authenticated`, and drop their owner insert and update policies. The server writes with the service role (Task 8).
  - drop the policy `"designs bucket: owner reads"` on `storage.objects`. The server reads pictures with the service role (Task 8).
  - Deviation from the spec, to be ledgered as a ruling: the spec names a trigger on `designs`. Revoking writes instead is stricter, because it also stops a forged insert with `preview=false` that points at the user's own full-size render. The spec also does not mention the bucket read policy, but leaving it would let a customer download the full picture with their own session.
- **Functions:** `security definer`, `set search_path = public`, execute granted to `service_role` only.

  `fulfil_order(p_order uuid, p_session text, p_intent text, p_amount bigint, p_currency text) returns text`:
  - returns `'missing'`, `'already'`, `'mismatch'` or `'fulfilled'`;
  - locks the order with `for update`;
  - fulfils only from 'pending' or 'expired', and only when the session equals `stripe_session_id`;
  - on success it inserts the project from the package rights, using a SQL `case`. The rights are also in Task 1; a test keeps the two in step.
  - it inserts the `payments` row;
  - it attaches `design_id` through the same logic as `attach_design` when that design is the user's free preview, and otherwise ignores it.

  `attach_design(p_project uuid, p_user uuid, p_design uuid, p_room text) returns text`:
  - returns `'ok'`, `'used-up'`, `'rooms'`, `'unavailable'` or `'no-design'`;
  - locks the project;
  - the design must be the user's, with `project_id` null;
  - the room must exist in `project_rooms`, or the count of rooms must be below `rooms_total`;
  - it increments `designs_used`, sets the design's `project_id` and `room`, sets `preview=false`, and upserts `project_rooms.chosen_design_id` to this design.

  `record_refund(p_order uuid, p_refunded bigint) returns text`:
  - returns `'missing'`, `'unchanged'`, `'refunded'` or `'partially_refunded'`;
  - if `p_refunded <= refunded_minor`, it returns unchanged;
  - if `p_refunded >= amount_minor`, it sets 'refunded' and revokes the project;
  - otherwise it sets 'partially_refunded' and sets `designs_total = designs_used`.

  `set_project_status(p_order uuid, p_status text, p_only_if_paid bool) returns bool`.

- [ ] **Step 1: Write `scripts/db/payments-check.sql`.** It is psql with `\set ON_ERROR_STOP 1` and `DO` blocks that raise on a wrong result. It creates two auth users and asserts:
  - fulfil twice gives `fulfilled`, then `already`, with one project and one payment;
  - a wrong amount gives `mismatch`, with the order 'failed' and no project;
  - a session that does not match gives `missing`;
  - expired then fulfil gives `fulfilled`;
  - fulfilling an order with a `design_id` attaches the preview: `designs_used = 1` and `preview = false`;
  - `attach_design` returns `rooms` on the second room of a basic package, `used-up` on the second design, and `unavailable` for another user's project;
  - `record_refund` partial then full: the first cuts `designs_total`, the second revokes; a repeat returns `unchanged`;
  - as `authenticated` (`set role authenticated` with `request.jwt.claims`):
    - insert or update on `designs` fails;
    - select on `orders`, `projects` and `package_prices` fails;
    - select on `storage.objects` returns 0 rows for the user's own path.
- [ ] **Step 2: Write `scripts/db/payments-race.sh`.** It runs `fulfil_order` for the same order in 2 parallel `psql` processes, then `attach_design` for a project's last right in 2 parallel processes. It prints the results and the counts. Expected: one `fulfilled` plus one `already`, then one `ok` plus one `used-up`.
- [ ] **Step 3: Start the local stack:**
  - Postgres 16: data in `/var/tmp/pgrls/data`, port 55432, run as user `postgres`.
  - Create a stub `auth` schema with `auth.users` and `auth.uid()`, plus `storage.objects` and roles `anon`, `authenticated`, `service_role`, the same stubs the stage 2 run used.
  - Apply `0001`, `0002` and `0003`. Expected: `0003` fails to apply until it is written. That is the RED for this task.
- [ ] **Step 4: Write `0003_payments.sql`** with `if not exists` and `drop … if exists` so that it is idempotent.
- [ ] **Step 5: Run:**
  - apply all three migrations twice. Expected: no error.
  - `psql -f scripts/db/payments-check.sql`. Expected: exit 0, ending `payments check: ok`.
  - `bash scripts/db/payments-race.sh`. Expected: the results above.
- [ ] **Step 6: Commit** `feat(db): orders, projects and payment functions (0003)`.

### Task 3: BillingSource port, memory fake and Supabase implementation

**Files:**
- Create: `src/billing/source.ts`, `src/billing/memory-source.ts`, `src/billing/supabase-source.ts`, `src/billing/current-source.ts`
- Modify: `src/test/fake-supabase.ts` (add `rpc(name, args)`, which records the call and returns the queued `{data,error}` per function name)
- Test: `src/billing/memory-source.test.ts`, `src/billing/supabase-source.test.ts`

**Interfaces:**
- Consumes: Task 1 types; the Task 2 function names and return strings.
- Produces:
  - `type OrderStatus = "pending" | "paid" | "expired" | "failed" | "refunded" | "partially_refunded"`.
  - `type Order = { id; userId: string | null; customerEmail; packageCode; currency; amountMinor; designId: string | null; status: OrderStatus; refundedMinor; consentAt; consentVersion; stripeSessionId: string | null; stripePaymentIntent: string | null; createdAt; paidAt: string | null; refundedAt: string | null }`.
  - `type Project = { id; userId: string | null; orderId; packageCode; name; designsTotal; designsUsed; roomsTotal; budgetBreakdown; homeList; status: "active" | "revoked"; createdAt; rooms: { room: string; chosenDesignId: string | null }[] }`.
  - `type FulfilResult = "missing" | "already" | "mismatch" | "fulfilled"`.
  - `type AttachResult = "ok" | "used-up" | "rooms" | "unavailable" | "no-design"`.
  - `type RefundResult = "missing" | "unchanged" | "refunded" | "partially_refunded"`.
- Produces `interface BillingSource`:
  - `listPrices(): Promise<PackagePrice[]>`.
  - `setPrice(p: { packageCode; currency; amountMinor; active; updatedBy: string }): Promise<void>`.
  - `createOrder(o: Omit<Order, "id" | "status" | "refundedMinor" | "stripeSessionId" | "stripePaymentIntent" | "createdAt" | "paidAt" | "refundedAt">): Promise<Order>`.
  - `setOrderSession(orderId, sessionId): Promise<void>`.
  - `getOrder(orderId): Promise<Order | null>`.
  - `getOrderForUser(userId, orderId): Promise<Order | null>`.
  - `findOrderByPaymentIntent(pi): Promise<Order | null>`.
  - `listOrders(userId): Promise<Order[]>`.
  - `listAllOrders(o: { limit: number; before: string | null }): Promise<Order[]>`.
  - `setOrderPaymentIntent(orderId, pi): Promise<void>`.
  - `markOrder(orderId, to: "expired" | "failed"): Promise<boolean>`. It changes the order only while it is pending.
  - `recordEvent(id, type): Promise<"new" | "processed">`.
  - `markEventProcessed(id): Promise<void>`.
  - `fulfilOrder(a: { orderId; sessionId; paymentIntent; amountMinor; currency }): Promise<FulfilResult>`.
  - `recordRefund(orderId, refundedMinor): Promise<RefundResult>`.
  - `setProjectStatusForOrder(orderId, status, onlyIfPaid: boolean): Promise<boolean>`.
  - `listProjects(userId): Promise<Project[]>`.
  - `getProject(userId, projectId): Promise<Project | null>`.
  - `getProjectForDesign(designId): Promise<Project | null>`.
  - `checkProject(userId, projectId, room): Promise<"ok" | Exclude<AttachResult, "ok" | "no-design">>`. A read only, used before a render.
  - `attachDesign(projectId, userId, designId, room): Promise<AttachResult>`.
  - `chooseDesign(userId, projectId, room, designId): Promise<boolean>`.
- Produces `getBillingSource(): Promise<BillingSource | null>`. It uses the service client, and returns null when payments are off or there is no service role.
- Produces `memoryBillingSource(state?)`, which implements the same rules as the SQL in plain TypeScript.

- [ ] **Step 1: Write failing tests.**
  - Memory source: the same cases as `payments-check.sql`, written against the port.
  - Supabase source: each method calls the right table or `rpc` with snake_case columns and maps the rows back, using `fakeSupabase`. A database error throws a fixed message and never echoes the database text.
- [ ] **Step 2: Run** `npx vitest run src/billing`. Expected: FAIL.
- [ ] **Step 3: Implement.** The Supabase methods that change state call the Task 2 functions through `rpc`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(billing): billing source with Supabase and memory implementations`.

### Task 4: Stripe gateway

**Files:**
- Create: `src/billing/gateway.ts`, `src/billing/stripe-gateway.ts`, `src/billing/fake-gateway.ts`
- Modify: `package.json` (add `"stripe": "23.3.0"` and `"sharp": "0.35.6"`)
- Test: `src/billing/stripe-gateway.test.ts`

**Interfaces:**
- Produces:
  - `type CheckoutInput = { orderId; customerEmail; packageName: string; amountMinor; currency; successUrl; cancelUrl; automaticTax: boolean; expiresAt: Date }`.
  - `type BillingEvent`, a discriminated union narrowed by zod from Stripe's JSON:
    - `{ id; type: "checkout.completed"; orderId: string | null; sessionId; paymentIntent: string | null; paid: boolean; amountMinor; currency }`;
    - `{ id; type: "checkout.async_succeeded" }` with the same fields;
    - `{ id; type: "checkout.expired" | "checkout.async_failed"; orderId; sessionId }`;
    - `{ id; type: "charge.refunded"; paymentIntent; amountRefundedMinor }`;
    - `{ id; type: "dispute.created"; paymentIntent }`;
    - `{ id; type: "dispute.closed"; paymentIntent; won: boolean }`;
    - `{ id; type: "ignored"; stripeType: string }`.
  - `interface PaymentGateway`:
    - `createCheckoutSession(i: CheckoutInput): Promise<{ id: string; url: string }>`;
    - `createRefund(a: { paymentIntent: string; idempotencyKey: string }): Promise<void>`;
    - `verifyEvent(rawBody: string, signature: string | null): Promise<BillingEvent>`. It throws `InvalidSignature` on a bad signature.
- Produces `stripeGateway(env: PaymentsEnv, fetchFn = fetch): PaymentGateway`:
  - `new Stripe(key, { httpClient: Stripe.createFetchHttpClient(fetchFn), maxNetworkRetries: 2 })`;
  - `constructEventAsync` for verification.
- Produces `fakeGateway()`, which records calls and has a `.event(e)` helper that signs JSON with `Stripe.webhooks.generateTestHeaderString`.

- [ ] **Step 1: Write failing tests**, using a fake `fetchFn` that captures the request:
  - the checkout form body has:
    - `mode=payment`;
    - `line_items[0][price_data][unit_amount]=990`, `[currency]=eur`, `[tax_behavior]=inclusive`;
    - `client_reference_id` and `metadata[order_id]` set to the order id;
    - `customer_email`;
    - `expires_at` in unix seconds;
    - `automatic_tax[enabled]=true` only when asked;
    - header `Idempotency-Key: checkout-<orderId>`.
  - the refund posts `payment_intent` with `Idempotency-Key: refund-<orderId>`.
  - `verifyEvent` accepts a payload signed with `generateTestHeaderString`. It throws `InvalidSignature` for a wrong secret, a missing header or a changed body.
  - each of the seven Stripe types maps to the union above. `checkout.session.completed` with `payment_status=unpaid` gives `paid:false`. An unknown type gives `ignored`.
- [ ] **Step 2: Run** `npm install` and then the tests. Expected: FAIL, the module is missing.
- [ ] **Step 3: Implement.** Pin `apiVersion` to the SDK's default constant, and do not override it.
- [ ] **Step 4: Run.** Expected: PASS. `npm ls stripe sharp` shows exactly these versions.
- [ ] **Step 5: Commit** `feat(billing): Stripe gateway`.

### Task 5: Transactional email

**Files:**
- Create: `src/email/mailer.ts`, `src/email/messages.ts`
- Test: `src/email/mailer.test.ts`, `src/email/messages.test.ts`

**Interfaces:**
- Produces:
  - `type Email = { to: string; subject: string; html: string; text: string }`.
  - `interface Mailer { send(e: Email): Promise<void> }`.
  - `getMailer(env = process.env, fetchFn = fetch): Mailer`:
    - Resend at `https://api.resend.com/emails`, with a Bearer key and `from: EMAIL_FROM`, when both are set;
    - otherwise a no-op that logs `[email] not configured` once.
  - `memoryMailer(): Mailer & { sent: Email[] }`.
- Produces:
  - `orderReadyEmail(locale, { packageName, amountMinor, currency, projectUrl }): Email` (without `to`);
  - `refundEmail(locale, { amountMinor, currency, fullRefund: boolean }): Email`.

  Both have EN and DE versions, use plain HTML with escaped values, and contain no images or tracking. The order email carries the withdrawal note: "You agreed that your package starts at once, so the 14-day right to cancel no longer applies."

- [ ] **Step 1: Write failing tests:**
  - Resend request shape and Bearer header;
  - a non-2xx answer throws a fixed message without the response body;
  - the no-op when the env is missing;
  - EN and DE subjects;
  - the amount formatted per locale (`€9,90` / `€9.90`);
  - HTML-escapes a package name containing `<`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(email): transactional mailer and order emails`.

### Task 6: Webhook handling and route

**Files:**
- Create: `src/billing/webhook.ts`, `src/app/api/stripe/webhook/route.ts`
- Test: `src/billing/webhook.test.ts`, `src/app/api/stripe/webhook/route.test.ts`

**Interfaces:**
- Consumes: `BillingSource`, `PaymentGateway`, `Mailer`, `BillingEvent`.
- Produces `handleBillingEvent(event: BillingEvent, deps: { source: BillingSource; mailer: Mailer; siteUrl: string }): Promise<void>`:
  - **Duplicates.** `recordEvent`; if the event is already processed, it returns at once.
  - **`checkout.completed` and `async_succeeded`.** If `paid` and `orderId`:
    - it first calls `setOrderPaymentIntent`, then `fulfilOrder`;
    - on `fulfilled` it emails the order's `customerEmail` in the locale `de` when the currency is EUR, else `en`;
    - on `mismatch` it logs at error level.
  - **`expired` and `async_failed`.** `markOrder`.
  - **`charge.refunded`.** It finds the order by payment intent. An unknown intent throws, so Stripe retries: the refund may have arrived before the payment intent was stored. It calls `recordRefund`; on `refunded` or `partially_refunded` it sends the refund email.
  - **`dispute.created`.** `setProjectStatusForOrder(revoked, false)`.
  - **`dispute.closed` with `won`.** `setProjectStatusForOrder(active, true)`.
  - **Afterwards.** `markEventProcessed`. A mail failure is caught and logged.
- Produces `POST /api/stripe/webhook` (`runtime = "nodejs"`):
  - 503 when payments are off;
  - 400 `{error:"bad-signature"}` on `InvalidSignature`, with nothing written;
  - 500 when the handler throws;
  - 200 `{received:true}` otherwise.

- [ ] **Step 1: Write failing tests** with the memory source, fake gateway and memory mailer:
  - completed and paid: one project, one payment, one email;
  - the same event id twice: one project, one email;
  - two different events for the same session (completed, then async_succeeded): `already`, one email;
  - expired, then async_succeeded: fulfilled;
  - completed with `paid:false`: the order stays pending;
  - a wrong amount: the order is failed, no project, no email;
  - a price changed after the order was created: still fulfilled at the order's amount;
  - a partial refund of 300 on 990: `partially_refunded`, `designsTotal === designsUsed`, one email;
  - a full refund: the project is revoked;
  - the same refund again: unchanged, no email;
  - a refund for an unknown intent: throws, and the event is not marked processed;
  - dispute created, then closed and won: revoked, then active;
  - a mailer that throws: the order is still paid and the event processed;
  - route: a bad signature gives 400 and no `recordEvent` call;
  - route: payments off gives 503;
  - route: a valid signed body gives 200.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** The route reads `await request.text()`, uses `getBillingSource()`, `stripeGateway(readPaymentsEnv()!)`, `getMailer()` and `siteConfig.url`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(billing): verified webhook fulfils, expires and refunds orders`.

### Task 7: Pricing page, checkout route and order page

**Files:**
- Create:
  - `src/app/[locale]/pricing/page.tsx`
  - `src/components/billing/pricing.tsx` (client: market picker, package cards, consent checkbox, submit)
  - `src/app/api/checkout/route.ts`
  - `src/app/[locale]/account/orders/page.tsx`
  - `src/app/[locale]/account/orders/[id]/page.tsx`
- Modify: `src/i18n/dictionaries/en.ts` and `de.ts` (a new `billing` section: package names and descriptions, price "incl. VAT", consent text, order statuses, "Furniture is bought from retailers, not from us.")
- Test: `src/app/api/checkout/route.test.ts`, `src/components/billing/pricing.test.tsx`, `src/app/[locale]/account/orders/pages.test.tsx`

**Interfaces:**
- Consumes: `offersFor`, `defaultMarket`, `currencyOf`, `BillingSource`, `PaymentGateway`, `getSession`, `isSameOrigin`, `readRequest` (`src/budget/request.ts`), `liveMarkets`.
- Produces `POST /api/checkout`, body `strictObject{ package: PackageCode, market: Market, designId?: uuid, consent: literal(true), locale: Locale }`:
  - 503 when payments are off;
  - 403 when not same-origin;
  - 401 when signed out or unconfirmed;
  - 400 on a schema error, including a missing consent;
  - 409 `not-on-sale` when the package is not in `offersFor(market, …)`;
  - 404 when `designId` is not the user's preview: the design does not exist, `preview` is false, or `project_id` is set;
  - otherwise it creates the order with the amount and currency from the offer and `consentAt = now`, creates the session (success and cancel URLs from the spec, `expiresAt = now + 30 min`), calls `setOrderSession`, and returns 200 `{ url }`;
  - a gateway failure gives 502 `{error:"checkout-unavailable"}`, and the order stays pending (it expires on its own).
- **Pricing page.**
  - It returns 404 when payments are off.
  - The market comes from `?market=` (validated) or `defaultMarket(locale)`. `?design=<id>` is passed through to checkout.
  - It shows only the offers. With none, it says "Packages are not on sale in this market yet."
- **Order page.**
  - It shows the user's order (`getOrderForUser`, 404 otherwise) with a status message per status.
  - A paid order links to `/[locale]/account/projects/<project id>`.
  - Pending shows a "Refresh" link.
- **Orders list.** Newest first.

- [ ] **Step 1: Write failing tests:**
  - every status code above;
  - the gateway receives the amount from the price table, never from the body;
  - a body with `amountMinor` or `currency` is rejected (400, strict object);
  - smart in DE with the live catalogue off gives 409;
  - pricing renders basic only for DE when not live, and its submit is disabled until the consent box is checked;
  - the order page shows "Waiting for Stripe to confirm the payment" for pending, and a project link for paid;
  - pages return 404 with payments off.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement**, following the account page styles and `requireUser`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(billing): pricing page, checkout and order status`.

### Task 8: Picture gate and server-side design writes

**Files:**
- Modify:
  - `src/designs/supabase-source.ts`: `insertDesign`, `deleteDesign`'s item cleanup if it writes, and `openPicture` use the service client; `insertDesign` writes `preview`; the rows map `project_id`, `room` and `preview`.
  - `src/designs/types.ts`: `StoredDesign` gains `projectId: string | null; room: string | null; preview: boolean`.
  - `src/designs/memory-source.ts`
  - `src/designs/store.ts`: `openDesignPicture(userId, id, kind, size: "shown" | "full")`.
  - `src/app/api/designs/[id]/picture/route.ts`
- Create: `src/designs/preview.ts`
- Test: `src/designs/preview.test.ts`; extend `src/designs/supabase-source.test.ts`, `src/designs/store.test.ts`, `src/app/api/designs/[id]/picture/route.test.ts`

**Interfaces:**
- Produces:
  - `PREVIEW_LONG_SIDE = 1024`.
  - `resizeToPreview(bytes: Uint8Array): Promise<Uint8Array>`: JPEG, quality 80, never enlarged.
  - `previewDataUrl(imageUrl: string): Promise<string | null>`. It fetches with `fetchRemotePicture` and returns `data:image/jpeg;base64,…`, or null on failure.
- Produces `designShownFull(design: StoredDesign, project: Project | null): boolean`, using the rule from Global Constraints.
- **Picture route.**
  - `GET ?kind=render&size=full&download=1`.
  - For `kind=render`:
    - when `designShownFull` is false, `size=full` gets the same 404 and the default answer is `resizeToPreview`;
    - when it is true, the default and `size=full` serve the stored bytes;
    - `download=1` adds `Content-Disposition: attachment; filename="design-<id>.jpg"`.
  - `kind=photo` is unchanged: it is the customer's own upload.
  - The project lookup is `getBillingSource()?.getProjectForDesign(id)`; null when payments are off.
  - With payments off and `preview=false`, the response is byte-identical to today.
- `openPicture` checks that the path starts with the session user's id before signing it with the service client.

- [ ] **Step 1: Write failing tests:**
  - `resizeToPreview`: 2048×1536 becomes 1024×768; 800×600 stays 800×600; the output is JPEG.
  - a preview design: the default is JPEG at most 1024 px; `size=full` gives 404;
  - a design in an active project: full bytes, and a download header with `download=1`;
  - the same design after the project is revoked: a preview;
  - a legacy design (`preview=false`, no project): full;
  - `openPicture` with another user's path prefix gives null, and the service client is not called;
  - `insertDesign` uses the service client and sends `preview`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/designs src/app/api/designs`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(designs): serve previews unless a design is paid; server writes designs`.

### Task 9: Rights in the agent: limits, attach and preview events

**Files:**
- Modify:
  - `src/agent/events.ts`: `LimitReason` gains `"project-used-up" | "project-rooms" | "project-unavailable"`; the render event gains `preview?: true`.
  - `src/agent/request.ts`: `project: z.strictObject({ id: z.uuid(), room: z.string().trim().min(1).max(60) }).optional()`.
  - `src/usage/limits.ts`
  - `src/app/api/agent/[tool]/route.ts`
  - `src/agent/server-tools.ts`: `AfterRender` returns `{ designId: string | null; imageUrl?: string; preview?: boolean }`, and the yielded render event uses them.
  - `src/designs/store.ts`: `SaveDesignInput` gains `preview: boolean`, written to the design.
  - `src/i18n/dictionaries/en.ts` and `de.ts`: `agent.limits` gains the three messages.
- Test: extend `src/usage/limits.test.ts`, `src/app/api/agent/[tool]/route.test.ts` and `src/agent/server-tools.test.ts`.

**Interfaces:**
- Produces:
  - `checkLimits(session, deps: LimitDeps & { project?: { id: string; room: string }; billing?: BillingSource | null })`.
    - With a project, the monthly allowance is skipped.
    - `billing.checkProject` must return `"ok"`. Otherwise the reasons map: `used-up` → `project-used-up`, `rooms` → `project-rooms`, anything else → `project-unavailable`.
    - The daily cap still applies.
    - Admins stay exempt only without a project. With a project, the project rules apply to admins too.
    - A project while payments are off gives `project-unavailable`.
    - HTTP codes: `project-*` → 409.
- Consumes from Task 8: `previewDataUrl` and `StoredDesign.preview`.
- **Route's `afterRender`.** With `payments = paymentsEnabled()`:
  - It calls `saveDesign({...preview: payments && !project})`.
  - If there is a project and the design was saved, it calls `billing.attachDesign(project.id, userId, designId, room)`. If that is not `ok`, it logs, and the design stays a preview with `preview: true` on the event.
  - **Free while payments are on.** It returns `{ designId, imageUrl: stored ? "/api/designs/<id>/picture?kind=render" : await previewDataUrl(fal) ?? omitted, preview: true }`.
  - **Payments off, or attached to a project.** It returns `{ designId }` as today.
- **Workspace** (client changes in this task):
  - `src/lib/media.ts` `mediaSrc` passes through paths starting with `/api/designs/` and values starting with `data:image/jpeg;base64,` unchanged.
  - `render-result.tsx` hides the "open full size" link when `render.preview`.
  - The request includes `project` when one is picked (the picker is in Task 10).

- [ ] **Step 1: Write failing tests:**
  - limits: a project with rights skips the quota (used = 3 of 3 is still allowed); a used-up project gives `project-used-up`; a foreign or revoked project gives `project-unavailable`; a project with payments off gives `project-unavailable`.
  - route, payments off: the render event equals the `main` snapshot byte for byte (compare JSON with an existing fixture).
  - route, payments on and free: the event `imageUrl` starts with `/api/designs/` and has `preview: true`; `saveDesign` got `preview: true`; the fal URL appears nowhere in the stream text.
  - route, payments on and free, not stored: the `imageUrl` is a data URL, and the stream has no fal URL.
  - route, with a project: `attachDesign` is called with the trimmed room, and the event has no `preview`.
  - route, the last right taken in another tab: `attachDesign` returns `used-up`, the event has `preview: true`, and there is no error event.
  - `mediaSrc` passes `/api/designs/x/picture?kind=render` and a `data:` URL through unchanged.
  - render-result has no "open" link when `preview`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run src/usage src/agent src/app/api/agent src/designs src/lib src/components/workspace`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(agent): project rights, previews for free designs while payments are on`.

### Task 10: Projects for the customer

**Files:**
- Create:
  - `src/billing/breakdown.ts`
  - `src/app/[locale]/account/projects/page.tsx`
  - `src/app/[locale]/account/projects/[id]/page.tsx`
  - `src/app/api/projects/[id]/attach/route.ts`
  - `src/app/api/projects/[id]/rooms/route.ts`
  - `src/app/api/projects/[id]/list/route.ts` (CSV)
  - `src/components/billing/unlock.tsx`
  - `src/components/workspace/project-picker.tsx`
- Modify:
  - `src/app/[locale]/account/designs/[id]/page.tsx`: an "Unlock this design" action on a preview, plus a "Paid" badge.
  - `src/components/workspace/workspace.tsx`: the picker; the quota gate links to `/[locale]/pricing` while payments are on.
  - `src/agent/status.ts` and `/api/agent/status`: status gains `projects: { id; name; packageCode; designsLeft; rooms: string[]; roomsLeft }[]`, which is `[]` when payments are off.
  - the account nav: Projects and Orders links while payments are on.
  - the dictionaries.
- Test: `src/billing/breakdown.test.ts`, route tests for the three API routes, `src/app/[locale]/account/projects/pages.test.tsx`, `src/components/workspace/project-picker.test.tsx`

**Interfaces:**
- Produces `projectBreakdown(chosen: { room: string; design: StoredDesignWithItems }[]): { currency: Currency; totalMinor: number; rooms: { room; totalMinor; byCategory: { category: Category | "other"; totalMinor }[] }[] }`.
  - It converts item prices with `parseMajor(String(price), currency).minor` multiplied by the quantity.
  - It throws if the currencies are mixed.
- Produces `homeListCsv(chosen, locale): string`:
  - UTF-8 with a BOM;
  - header `room,product,retailer,price,quantity,link`;
  - fields quoted with `"`;
  - a field starting with `=+-@` is prefixed with `'` (CSV injection).
- **Routes.** All are same-origin, need the owner's session, and are off when payments are off.
  - `POST attach {designId, room}` gives `{result: AttachResult}`, with 200 on `ok` and 409 otherwise.
  - `POST rooms {room, designId}` calls `chooseDesign`. The design must be in this project and room; otherwise 404.
  - `GET list` is allowed only for `homeList` projects; otherwise 404.
- **Project page.**
  - Designs grouped by room, with the chosen one marked and a "Use this design for the room" button.
  - A breakdown table if `budgetBreakdown`.
  - The home list, with print styles and a CSV link, if `homeList`.
  - A revoked project shows "This package was refunded or disputed; its designs are previews."
- **Unlock.** On a preview design page:
  - if the user has an active project with rights left: a room field and "Use one design from <project>", which calls attach;
  - otherwise a link to `/[locale]/pricing?design=<id>`.
- **Picker.**
  - Shown only when `status.projects` has entries with `designsLeft > 0`.
  - A select of "Free design" or a project, plus a room combobox that lists the existing rooms and allows a new name while `roomsLeft > 0`.
  - The selection goes into the request's `project`.

- [ ] **Step 1: Write failing tests:**
  - breakdown sums across categories in minor units: 2 × 129.99 gives 25998;
  - CSV escaping and injection prefix;
  - attach: 200 `ok`, 409 `used-up`, 404 for another user's project, 403 when not same-origin;
  - rooms: rejects a design that is not in the project;
  - the CSV route gives 404 for a smart project;
  - the project page hides the breakdown for basic and shows it for smart;
  - the picker is hidden with no projects, and the request carries `{project:{id,room}}` when one is chosen.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(billing): customer projects, room choice, breakdown and home list`.

### Task 11: Admin prices, payments and refunds

**Files:**
- Create:
  - `src/app/[locale]/admin/pricing/page.tsx`
  - `src/components/admin/price-editor.tsx`
  - `src/app/api/admin/prices/route.ts`
  - `src/app/api/admin/orders/[id]/refund/route.ts`
  - `src/components/admin/refund-button.tsx`
- Modify:
  - `src/app/[locale]/admin/orders/page.tsx`: a "Payments" section from `listAllOrders`.
  - `src/admin/connections.ts`: `payments` becomes a getter that returns `paymentsEnabled()`.
  - the admin nav;
  - `src/i18n/dictionaries/admin.ts`.
- Test: route tests for both APIs; extend `src/app/[locale]/admin/pages.test.tsx`

**Interfaces:**
- `POST /api/admin/prices` `{ package, currency, amountMinor, active }`:
  - same-origin, `isAdmin`, otherwise 404;
  - 400 unless `isValidAmountMinor`;
  - `setPrice({...updatedBy: session.email})`.
- `POST /api/admin/orders/[id]/refund`:
  - admin only;
  - allowed when the status is paid or partially_refunded, or when it is failed and has a `stripePaymentIntent`; otherwise 409;
  - `gateway.createRefund({paymentIntent, idempotencyKey: "refund-<id>"})`;
  - 202 `{status:"requested"}`.
- **Orders section.** Shows the user email, package, amount, status, Stripe ids and the refund button. A failed order with an intent is labelled "Charged but not fulfilled — refund needed".
- **Pricing page.** One row per package, a column per currency, the major-unit input, the active toggle, and the last edit by and at.

- [ ] **Step 1: Write failing tests:**
  - a non-admin gets 404;
  - 49 gives 400;
  - 990 saved with `updatedBy`;
  - refund on a pending order gives 409;
  - refund on a failed order with an intent gives 202, and the gateway is called with `refund-<id>`;
  - the revenue page no longer shows the "not connected" notice when payments are on.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(admin): edit package prices, list payments, refund orders`.

### Task 12: Legal texts behind the switch

**Files:**
- Modify:
  - `src/content/legal/en/terms.ts`, `de/terms.ts`: a third parameter `payments: boolean = paymentsEnabled()`.
  - `src/content/legal/en/privacy.ts`, `de/privacy.ts`: a second parameter `payments`.
  - `src/content/legal/en/affiliate-disclosure.ts` and DE, if their "free to use" sentence must switch.
  - `src/content/legal/index.ts`
- Test: `src/content/legal/payments.test.ts`

**Interfaces:** with `payments=false`, every document is deep-equal to `main` (snapshot the JSON before editing). With `payments=true`:
- **Terms.**
  - "Free allowance and limits" becomes "Free allowance and paid packages". It covers the three packages and their rights, prices including VAT, Stripe processing, and that we sell the design service only while furniture is bought from retailers.
  - A new section "Your right to cancel", with the text from the spec.
  - The "free, unfinished and provided as it is" sentence becomes "The free service is provided as it is. For paid packages your statutory rights as a consumer apply."
- **Privacy.**
  - The processors gain Stripe (payments) and Resend (transactional email).
  - A section "Orders and payments": what is kept, no card data, kept for 10 years for tax records, also after the account is deleted.
  - "Payments" is removed from "What is not active yet".
- **Affiliate disclosure.** "is free to use and is meant to be paid for through affiliate commission" becomes "has free and paid parts; retailer links may earn us a commission".
- `LEGAL_UPDATED` is not changed.

- [ ] **Step 1: Write failing tests:**
  - payments off: the JSON equals the saved snapshot for every doc and locale;
  - payments on: the EN and DE terms contain "Your right to cancel" / "Ihr Widerrufsrecht" and the consent wording; the privacy policy lists "Stripe" and "Resend"; no on-text contains "There are no payments".
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(legal): payment, withdrawal and processor texts behind the switch`.

### Task 13: Documentation, launch check and the switch-off regression

**Files:**
- Modify:
  - `README.md` and `supabase/README.md`: the env table (`PAYMENTS_ENABLED`, `PAYMENTS_ALLOW_LIVE`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_AUTOMATIC_TAX`, `RESEND_API_KEY`, `EMAIL_FROM`), webhook setup with its seven event types, and the pre-launch checklist from the spec.
  - `scripts/check-launch.ts`: when `PAYMENTS_ENABLED=1`, it warns about a missing webhook secret, a live key without allow-live, a missing email env, and `LEGAL_UPDATED` older than the payments texts.
- Test: extend `scripts/check-launch` tests, if they exist; otherwise `src/billing/launch-check.test.ts` for the extracted pure function `paymentsLaunchWarnings(env): string[]`.

- [ ] **Step 1: Write the failing test** for `paymentsLaunchWarnings`.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Regression with the switch off.**
  - Rebuild the 36 agent prompts and the legal JSON on this branch and on `main`, with throwaway scripts in the scratchpad, as in stage 2. `diff` must be empty.
  - `npx tsc --noEmit`, `npm run lint` and `npx vitest run`. Expected: all clean and all green.
  - `npm run build` with no payments env. Expected: success.
- [ ] **Step 6: Commit** `docs: payments setup and launch checks`.

### Task 14: Stripe test mode, end to end

This task needs `api.stripe.com` allowed and a Stripe test key and webhook secret. Request them with the environment tools at this point, not earlier. If they are not granted, record the task as blocked in the ledger and in the PR's pre-launch checklist, and continue to the final review.

- [ ] **Step 1:** Run a local server (`next start` on port 3100) with:
  - `PAYMENTS_ENABLED=1` and the test keys;
  - the local Supabase stack from Task 2;
  - `LIVE_CATALOG_MARKETS=DE`.
- [ ] **Step 2:** Through the real gateway, call `POST /api/checkout` for `smart` in DE. Expected: a `https://checkout.stripe.com/...` URL, and the order pending with `stripe_session_id` set. The Stripe API shows the session with `amount_total=990`, `currency=eur`.
- [ ] **Step 3:** Complete the payment in test mode without a browser: confirm a PaymentIntent with `pm_card_visa` through the API, against a session-equivalent flow. If Checkout completion cannot be driven from here, deliver the real `checkout.session.completed` event fetched from `GET /v1/events` to the local webhook with a signature from the test webhook secret. Expected: the order paid, one project with 3 designs, and the email sent or logged as not configured.
- [ ] **Step 4:** Refund through `POST /api/admin/orders/<id>/refund`, then deliver the `charge.refunded` event. Expected: the order refunded and the project revoked.
- [ ] **Step 5:** Record the evidence (order ids, statuses, event ids) in the ledger. List the remaining manual step in the PR: a full browser purchase on a Vercel preview with the webhook registered.
