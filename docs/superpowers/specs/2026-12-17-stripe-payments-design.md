# Paid design packages with Stripe Checkout (stage 3): design

Status: approach approved in conversation on 2026-12-17 ("Да, етап 3 Stripe").
After the builder check the owner decided two more points (2026-12-17):

- Paying unlocks the preview the customer liked.
- SMART and COMPLETE are sold only where the live catalogue is on.

The section "Decisions after the builder check" lists these and the
builder's calls.
This builds on stages 1 and 2, which are merged to `main` in
inspire-architecture/shoppable#4.

## Intent

RoomMakeover AI today is free. Each account gets a monthly allowance of
designs, and the plan is for affiliate commission to pay for the service. The
owner wants a freemium journey:

1. Upload a photo.
2. Choose a style and a budget.
3. Get a free preview.
4. See what a paid package adds.
5. Pay once through Stripe Checkout.
6. Get the paid deliverables unlocked.

There are three packages:

| Package | Price | What it gives |
|---|---|---|
| BASIC | €4.90 | One high-resolution design and basic recommendations. |
| SMART SHOPPING | €9.90 | Three variations, real furniture, a shopping list, a budget breakdown and purchase links. |
| COMPLETE HOME | €24.90 | Up to five rooms, several variations per room, room budgets and one shopping list for the whole home. |

The prices are hypotheses to test. The owner edits them from the admin panel,
and they are shown including tax.

Stage 3 builds the whole payment system now, behind a switch that is off by
default, the same way the live catalogue works. Selling starts only after:

- the owner approves the texts and prices;
- a full test-mode purchase has been run on a preview deployment.

Each package is a set of rights. Today those rights are fulfilled with the
existing tools: more designs above the free allowance, the full-resolution
picture, a budget breakdown, and one list for several rooms. Stage 4, the
design engine, will make variations and multi-room work better, using the same
rights and without touching payments.

## Goals

1. A signed-in customer can buy a package in their market's currency, through
   Stripe Checkout, with the EU consent for digital content given explicitly
   before paying.
2. Only a verified Stripe webhook turns an order into paid rights. Paying
   twice, a repeated event or an event arriving late never creates rights
   twice. The return redirect never grants anything.
3. Paid deliverables are served only to a customer with an active,
   unrefunded right that covers that design. An unpaid user cannot get them
   by guessing URLs or by calling the API directly.
4. The admin can:
   - edit prices per package and currency (minor units, tax included);
   - see orders;
   - refund an order in full.

   A full refund revokes the project. A partial refund made in the Stripe
   dashboard removes the rights that have not been used yet.
5. The customer gets an email confirming the order, and another when a refund
   is made. The account has pages for projects and orders.
6. The legal texts describe payments, withdrawal and refunds only while the
   switch is on. The privacy policy names Stripe and the email provider.
7. When the switch is off, nothing visible changes. Byte-identical prompts and
   legal texts with the switch off are the regression test, as in stage 2.

## Non-goals

- Subscriptions. The `subscriptions` table stays unused.
- Stripe Connect, or selling furniture directly. The owner's rule is "only
  after legal, tax, merchant and fulfilment requirements are established".
- Discount codes, coupons and gift cards.
- Invoices with VAT numbers. Stripe receipts are the receipts.
- Better variations or multi-room generation (stage 4).
- Anonymous checkout. The tools already need an account.

## Anti-goals (failure even if it "works")

- Granting rights from the success redirect or from client data.
- Charging an amount that differs from the one shown to the customer, or
  charging in a currency the market did not show.
- Claiming that the site has a "unified checkout" for furniture. Package
  payments are for our service only; furniture is still bought from
  retailers.
- Inventing prices: a market or currency without a price set by the admin is
  not sold.
- Selling with live keys by accident. Live keys are refused unless they are
  explicitly allowed (see the env section).
- A failed email undoing or blocking a paid order.

## Constraints

- Money is held in integer minor units in every new table and in all code.
  The existing `payments.amount numeric` is also written, as exact major units,
  so the admin revenue page keeps working.
- Markets and currencies are GB/GBP and DE/EUR (`siteConfig.markets`). The
  €-prices come from the owner. No GBP price is seeded: GB is not sold until
  the admin sets GBP prices.
- Prices include tax. Checkout line items use `tax_behavior: "inclusive"`.
  Stripe Tax (`automatic_tax`) is opt-in through env, because it needs
  registrations in the Stripe dashboard.
- Only Supabase's service role touches the billing tables (RLS on, no
  policies), as with `payments` today. Customers read their own orders and
  projects only through server code.
- Same-origin checks apply on every POST from the browser (`isSameOrigin`).
  The webhook is exempt and checks Stripe's signature instead.
- Same patterns as before:
  - ports with Supabase implementations and in-memory fakes;
  - env readers that take `env = process.env`;
  - Vitest with `// @vitest-environment node` for routes;
  - no central env schema.
- The network here does not reach `api.stripe.com`. Tests use the `Stripe`
  SDK offline: `webhooks.generateTestHeaderString` for signatures and a fake
  gateway for API calls. The real test-mode run happens with the host allowed
  and a test key, or on a Vercel preview.

## Approaches considered

1. **Stripe Checkout (hosted) with prices built per order (`price_data`) from
   our own price table.** This is the one picked.
   - Stripe handles card data, SCA and payment methods.
   - Our database stays the single source of truth for prices, so the admin
     edits them in one place.
   - It needs no Stripe Product or Price objects to keep in sync.
2. **Stripe Products and Prices managed in the Stripe dashboard, with lookup
   keys.** The admin edit would have to call Stripe, and the prices would live
   in two places. Rejected.
3. **Payment Element embedded on our page.** More UI and more PCI scope, and
   it gains nothing for one-off packages. Rejected.

There is one choice inside approach 1, which was picked in conversation: build
everything now behind a switch, rather than build Checkout first and add the
rest later.

## Design

### Packages (code) and prices (database)

What a package gives is code, because the code enforces it. Prices are data.

`src/billing/packages.ts`:

```
type PackageCode = "basic" | "smart" | "complete";

type PackageRights = {
  designs: number;      // paid designs in the project
  rooms: number;        // distinct rooms in the project
  fullResolution: true; // all packages
  budgetBreakdown: boolean;
  homeList: boolean;    // one list across rooms
};
```

| Code | Designs | Rooms | Budget breakdown | Home list |
|---|---|---|---|---|
| basic | 1 | 1 | no | no |
| smart | 3 | 1 | yes | no |
| complete | 15 | 5 | yes | yes |

Prices live in table `package_prices`:

- columns: `package_code`, `currency`, `amount_minor bigint > 0`, `active`,
  `updated_at`, `updated_by`;
- primary key: (`package_code`, `currency`);
- seed: EUR 490, 990 and 2490, all active. No GBP rows.

A package is on sale in a market only when it has an active price in that
market's currency. SMART and COMPLETE promise real furniture, so they also
need the market to be in `liveMarkets()`. BASIC needs only a price. With the
live catalogue off, BASIC's recommendations are the demo products, marked
illustrative as today.

### Projects (the paid unit)

A paid order creates one `project`. The project carries the package's rights
and the designs that use them. Table `projects`:

- `id uuid`;
- `user_id`;
- `order_id` (unique);
- `package_code`;
- `name`;
- `designs_total`, `designs_used`, `rooms_total`;
- `budget_breakdown`, `home_list`;
- `status` ('active', 'revoked');
- `created_at`.

`designs` gains three columns:

- `project_id uuid null` references `projects` (`on delete set null`);
- `room text null`;
- `preview boolean not null default false`.

The room is the customer's own label ("Living room"), from 1 to 60 characters.
`preview` is set to true when a free design is saved while payments are on.
Designs saved earlier stay full size.

Table `project_rooms`:

- `project_id`, `room`, `chosen_design_id`;
- primary key: (`project_id`, `room`).

There is one row per room. The chosen design defaults to the room's latest
design, and the customer can choose another ("Use this design for the
room"). The budget breakdown and the home list read only the chosen designs,
so variations are not counted twice.

A design counts as paid when its `project_id` points to an active project.
Free designs have no project.

A trigger on `designs` rejects changes to `project_id`, `room` and `preview`
by any role except the service role. Today the anon key with a session may
update its own rows, so without the trigger a customer could attach designs
to a project themselves.

### Orders, payments, webhook events

Table `orders`:

- `id uuid`;
- `user_id`;
- `package_code`;
- `currency`, `amount_minor`: copied from `package_prices` when the order is
  created and never changed afterwards;
- `customer_email`: copied at creation, so the order survives account
  deletion for tax records;
- `design_id uuid null`: the preview this order unlocks, if any;
- `status`: 'pending', 'paid', 'expired', 'failed', 'refunded' or
  'partially_refunded';
- `refunded_minor` (default 0);
- `consent_at`, `consent_version`;
- `stripe_session_id` (unique, null until created);
- `stripe_payment_intent` (unique);
- `created_at`, `paid_at`, `refunded_at`.

The `payments` table gains `order_id`. It gets one row per paid order:
`provider_ref` = the payment intent, `amount` = exact major units, and
`currency`.

Table `stripe_events`:

- `id text` primary key (the Stripe event id);
- `type`;
- `received_at`;
- `processed_at null`.

This gives idempotency per event: the processor inserts the event, and on a
conflict where `processed_at` is already set, it does nothing.

Fulfilment is one Postgres function, `fulfil_order(order_id, session_id,
payment_intent, amount_minor, currency)`. It runs as a single transaction and
does the following:

- It locks the order.
- If the status is not 'pending' (or 'expired'), it returns
  `already` and changes nothing. 'expired' is accepted because an async
  payment can succeed after the session expires.
- If the amount or currency differs from the order, it sets status 'failed'
  and returns `mismatch`.
- Otherwise it sets status 'paid', inserts the project and the `payments`
  row, and returns `fulfilled`.
- If the order has a `design_id` and that design is still the user's free
  preview, it attaches the design to the new project. This uses one right,
  clears `preview`, sets room "Room 1" (DE: "Raum 1") and makes it the room's
  chosen design. A design that is gone or already paid is skipped, and all
  the rights stay unused.

Only a `fulfilled` result sends the confirmation email.

### Using a project's rights

The agent request gains an optional project and room:
`{ projectId?: uuid, room?: string }`.

In `checkLimits` and the `beforeRender` check:

- **No project:** the free allowance applies exactly as today.
- **With a project:**
  - The project must belong to the user and be active, with
    `designs_used < designs_total`.
  - The room must be one of the rooms already used, or a new one while the
    distinct rooms are fewer than `rooms_total`.
  - The free allowance is not consumed. The daily spend cap still applies.

A failed check is reported with new limit reasons: 'project-used-up',
'project-rooms', and 'project-unavailable' (which covers not found, revoked
and not owned, all alike).

A paid design is claimed by `use_project_design(project_id, user_id, room)`.
This is an atomic SQL function that increments `designs_used` only if there is
room left, and returns whether it did. It runs in `afterRender`, before
`saveDesign`. Then `saveDesign` stores `project_id` and `room`.

A render whose claim fails (a race) is saved as a free design. It is not
charged twice, and it is logged.

A customer with an active project that has rights left can also unlock an
existing preview without paying again:

- `POST /api/projects/[id]/attach` with `{ designId, room }`;
- it must be same-origin and from the owner;
- it calls the SQL function `attach_design(project_id, user_id, design_id,
  room)`, which uses one right with the same rules as
  `use_project_design`.

### Paid deliverables and how they are protected

| Deliverable | Free design (switch on) | Design in an active project |
|---|---|---|
| Render in the workspace and on the design page | preview, 1024 px long side | full (as stored, 2048 px) |
| Download full-resolution | no | yes (`?size=full`, `Content-Disposition: attachment`) |
| Product list with retailer links | yes (as today) | yes |
| Budget breakdown by category | no | smart/complete |
| Home list across rooms (print view + CSV) | no | complete |

All the checks run on the server:

- **Workspace.** While payments are on, a free render's fal URL never reaches
  the browser:
  - The render event carries the saved design's preview URL
    (`/api/designs/<id>/picture?kind=render`).
  - The workspace shows no "open full size" link.
  - If the design could not be stored, the workspace shows the 1024 px
    preview, produced through the `/api/media` proxy with a size limit, and
    never the original URL.
  - A render inside a project keeps today's behaviour.

- **Picture route.** `?size=full` is served only when the design's project is
  active and owned by the session user. Anything else returns the same 404 as
  today. The preview is resized on the server with `sharp` (a new dependency)
  and cached privately.
- **Pages.** The breakdown and the home list are rendered only for an active
  project. The CSV route checks the same thing.
- **Switch off.** Free designs are served exactly as today: full size, no
  preview resize, and the workspace is byte-identical. Designs saved with
  `preview` true while the switch was on stay previews.
- **Design page.** A free preview's page has an "Unlock this design" call to
  action:
  - It leads to pricing with the design preselected (`?design=<id>`).
  - If the customer already has a project with rights left, it offers to
    use one instead.

### Checkout flow

1. **Pricing page** `/[locale]/pricing`.
   - It shows the packages that are on sale in the visitor's market, with:
     - the price including tax, formatted per locale;
     - what the package gives;
     - the line "Furniture is bought from retailers, not from us".
   - The page has a market picker (United Kingdom, GBP / Germany, EUR). It
     defaults from the locale (en→GB, de→DE), not from the profile, whose
     default is GB for everyone.
   - Links from the workspace's quota gate and from a free design's page
     lead here.
   - With the switch off, the page returns 404.
2. **The customer picks a package.** A form shows the package, the price and
   a required consent checkbox, quoted in the legal section. Submitting the
   form calls `POST /api/checkout` with
   `{ package, market, designId?, consent: true }`. The client never sends a
   currency or an amount: the server derives the currency from the market and
   reads the price itself.
3. **`POST /api/checkout`.** The request must be same-origin, from a signed-in
   user with a confirmed email, with the switch on. The route:
   - looks up the active price (a 409 `not-on-sale` if there is none);
   - checks that `designId`, if given, is the user's own free preview (a 404
     otherwise);
   - inserts a pending order, with `consent_at`, `consent_version`,
     `customer_email` and `design_id`;
   - calls the gateway's `createCheckoutSession`, with:
     - `mode: payment`;
     - one `price_data` line with the order's amount, currency and package
       name, `tax_behavior: inclusive`;
     - `customer_email`;
     - `client_reference_id` = order id, and `metadata.order_id`;
     - `success_url` = `/[locale]/account/orders/{id}?checkout=done`;
     - `cancel_url` = `/[locale]/pricing?checkout=cancelled`;
     - `expires_at` = 30 minutes;
     - `automatic_tax` only if the env asks for it;
     - idempotency key `checkout-<order id>`.
   - stores the session id and returns `{ url }`. The client then redirects
     to that URL.
4. **Order page** `/[locale]/account/orders/[id]`. It shows the order's real
   status from the database:
   - pending: "Waiting for Stripe to confirm the payment", with a refresh;
   - paid: a link to the project;
   - failed or expired: plainly stated.

   The `?checkout=done` parameter only changes the heading text.

### Webhook

`POST /api/stripe/webhook` (runtime nodejs) works like this:

1. It reads the raw body (`request.text()`).
2. It verifies the signature with `constructEventAsync`, using
   `STRIPE_WEBHOOK_SECRET`. A bad signature gets a 400 and nothing is written.
3. It records the event (`stripe_events`) and returns 200 for duplicates that
   are already processed.
4. It handles these events:

   | Event | What happens |
   |---|---|
   | `checkout.session.completed` with `payment_status=paid`, and `checkout.session.async_payment_succeeded` | Fulfil the order through `fulfil_order`, with the order id taken from `metadata.order_id`. The session must match the order's `stripe_session_id`. |
   | `checkout.session.completed` with `payment_status=unpaid` | Leave the order pending (an async method is in progress). |
   | `checkout.session.expired` | Set the order to 'expired' only if it is still pending. |
   | `checkout.session.async_payment_failed` | Set 'failed' only if pending. |
   | `charge.refunded` | Find the order by payment intent and call `record_refund(order_id, amount_refunded_minor)`. A full refund sets 'refunded' and revokes the project, so its designs are served as previews again. A partial refund sets 'partially_refunded' and cuts `designs_total` to `designs_used`: the used designs stay full size and the unused rights are removed. The refund email is sent once per new refunded amount. |
   | `charge.dispute.created` | Revoke the project and log it, so the admin sees it on the order. |
   | `charge.dispute.closed` with `status=won` | Restore the project if the order is still paid or partially refunded. |
   | Anything else | 200 and ignored. |

5. It marks the event processed. If processing throws, it returns 500 and
   leaves the event unprocessed, so Stripe retries.

### Refunds (admin)

- The admin's orders view gains a "Payments" section. It lists orders with:
  - user email, package, amount, status and Stripe ids;
  - a "Refund in full" button on paid and partially refunded orders, and on
    failed orders that have a payment intent. Those are shown as "Charged
    but not fulfilled — refund needed" (the `mismatch` case).
- The button sends a `POST /api/admin/orders/[id]/refund`, which must be
  same-origin and from an admin. It calls the gateway's `createRefund` with
  the payment intent and idempotency key `refund-<order id>`, and returns
  `{ status: "requested" }`.
- The webhook is what changes the state. The page says "Refund requested,
  waiting for Stripe" until the webhook arrives.
- Partial refunds are done in the Stripe dashboard. The webhook records them
  the same way.

Designs made with a refunded project stay in the customer's account as
previews. The rights are revoked; the pictures are not deleted.

Orders, payments and projects are kept when a customer deletes their account:
`user_id` becomes null, and the order keeps `customer_email`. Their designs
are deleted as today.

### Admin price editing

`/[locale]/admin/pricing`:

- It shows a table with one row per package and a column per currency:
  amount in major units (as input), an active toggle, the last edit and who
  made it.
- Saving sends `POST /api/admin/prices` (same-origin, admin) with
  `{ package, currency, amountMinor, active }`.
- Validation: an integer from 50 to 100 000 minor units.
- A change affects new orders only. Pending orders keep their amount.

The revenue page reads the `payments` rows that are now written.
`connections.payments` becomes `paymentsEnabled()`.

### Customer pages

- `/[locale]/account/projects` lists projects with: package, designs used of
  total, rooms used of total, status, and a "Continue in a tool" link.
- `/[locale]/account/projects/[id]` shows:
  - the project's designs grouped by room;
  - the budget breakdown, if the package has it;
  - the home list, if the package has it (print view plus a CSV link).
- `/[locale]/account/orders` lists orders, linking to the order page.
- The workspace:
  - gains a project and room picker when the user has an active project with
    designs left;
  - otherwise behaves as today;
  - the quota gate gets a link to pricing while the switch is on.

### Emails

- A `Mailer` port, with a Resend implementation (`resend` package) and a
  memory fake.
- Env: `RESEND_API_KEY`, `EMAIL_FROM`. If either is missing, the mailer is a
  no-op that logs "email not configured". Stripe's own receipt can be turned
  on in the dashboard as a fallback.
- Two messages, each in EN and DE:
  - "Your <package> is ready", with the amount, a link to the project and the
    withdrawal note;
  - "Your refund of <amount> is on its way", which also says the rights are
    revoked.
- They are plain HTML plus text, with no tracking pixels.
- A send failure is logged and never thrown back into the webhook. Sending
  happens after the transaction commits.
- No marketing email is sent. The owner's rule: marketing data only when
  legally permitted.

### Switch and env

| Variable | Purpose |
|---|---|
| `PAYMENTS_ENABLED` | "1" turns payments on. Anything else is off. It is read at build time for the legal pages and at request time elsewhere. |
| `STRIPE_SECRET_KEY` | Must start with `sk_test_` or `rk_test_`. A live key is accepted only when `PAYMENTS_ALLOW_LIVE=1`; otherwise payments count as not configured. |
| `STRIPE_WEBHOOK_SECRET` | Must start with `whsec_`. |
| `STRIPE_AUTOMATIC_TAX` | "1" adds `automatic_tax: { enabled: true }`. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional, for emails. |

`paymentsEnabled()` is true only when all of these hold: the switch is on,
the Stripe env is valid, and auth with the service role is configured.
Otherwise every billing route returns 404 (pages) or 503 `payments-off` (API).

### Legal texts (behind the switch, drafts for owner and legal review)

The terms switch on `paymentsEnabled`, the same way they do for the live
catalogue. With the switch on:

- "Free allowance and limits" becomes "Free allowance and paid packages". It
  covers:
  - the packages and what they give;
  - that prices include VAT;
  - that payment is processed by Stripe;
  - that we sell the design service only, and furniture is bought from
    retailers.
- A new section, "Your right to cancel". It explains:
  - the 14-day right of withdrawal for digital content;
  - that it is lost once delivery starts with the customer's express consent
    and acknowledgement;
  - that statutory rights for a faulty service still apply;
  - how to ask for help or a refund.
- The "free, unfinished and provided as it is" sentence changes for paid
  packages. A paid service carries statutory consumer rights, which the terms
  cannot exclude.

The privacy policy:

- adds Stripe (payments) and Resend (transactional email) to the processors;
- describes the order data kept: email, package, amount, Stripe ids and
  consent time. No card data is kept. Orders are kept after the account is
  deleted, for tax records;
- gives a retention period for orders, as required for tax records (10 years
  in DE, 6 in the UK; the longer one is used);
- moves "Payments" out of "What is not active yet".

The checkout consent wording (version `2026-12-17`), in EN and DE: "I want my
package to start immediately. I understand that once it starts I lose my
right to cancel within 14 days."

`LEGAL_UPDATED` is changed only when the owner approves the texts. The switch
stays off until then.

### Testing

- **Unit tests:**
  - packages and prices;
  - limit checks with projects;
  - webhook event handling against a memory billing source: duplicates,
    out-of-order events, a mismatched amount, async success after expiry,
    partial and full refunds, disputes;
  - signature rejection, using `generateTestHeaderString`;
  - checkout route validation and consent;
  - the picture route's full/preview gate;
  - admin price validation and refund authorisation;
  - mailer no-op and failure isolation;
  - legal text switching.
- **Database:**
  - migration `0003_payments.sql` applied to the local Postgres + PostgREST
    stack from stage 2;
  - `fulfil_order`, `record_refund` and `use_project_design` run
    concurrently, each twice in parallel, to show that exactly one wins;
  - anon and authenticated keys are denied the billing tables.
- **Regression:** with the switch off, the 36 agent prompts and the legal
  JSON are byte-identical to `main`, and the whole suite is green.
- **Stripe test mode, end to end** (needs `api.stripe.com` and a test key):
  1. create a Checkout session through the real gateway;
  2. complete it with a test card on a Vercel preview, with the webhook
     endpoint registered in the Stripe test dashboard;
  3. confirm the order turns paid, the project appears and the email arrives;
  4. refund from the admin page and confirm the rights are revoked.

  If the hosts or keys are not available in this session, this run is listed
  in the pre-launch checklist and selling stays off.

## Decisions after the builder check

The owner's two decisions:

1. Paying unlocks the preview the customer liked. Free designs made while
   payments are on are previews everywhere, including the workspace.
2. SMART and COMPLETE are on sale only in markets where the live catalogue
   is on. BASIC is sold wherever it has a price.

The builder's calls, each open to correction:

3. **Refunds.** A full refund revokes the project, and its designs become
   previews. A partial refund removes the unused rights only. The admin page
   offers a full refund only. The legal draft does not promise refunds of
   unused rights.
4. **Market.** The pricing page has a market picker that defaults from the
   locale. The server derives the currency and the price; the client never
   sends them.
5. **Variations.** Each room has one chosen design, the latest by default and
   changeable by the customer. The breakdown and the home list use only the
   chosen designs.
6. **Account deletion.** Orders, payments and projects are kept with
   `user_id` null. Orders carry a `customer_email` snapshot.
7. **Mismatch.** The order stays 'failed' with its payment intent. The admin
   sees "refund needed" and can refund it. There is no automatic refund.
8. **Disputes.** A dispute that is won restores the project.
9. **Tampering.** A trigger stops customers from changing `project_id`,
   `room` or `preview` on their own designs.

## Left to the builder

- Component layout and copy details on the pricing, order and project pages,
  following the existing account page styles.
- The exact SQL of the three functions, as long as each is one transaction
  with row locks and the return values above.
- How the CSV is formatted: UTF-8 with a BOM for Excel; columns room,
  product, retailer, price, quantity, link.

## Pre-launch checklist (owner)

- Stripe account in live mode, with business details and payout bank.
- Webhook endpoint `https://roomlinq.com/api/stripe/webhook` with the seven
  event types handled above.
- Decide on Stripe Tax, or handle VAT another way. Get VAT/OSS advice:
  selling digital services to EU consumers is taxed where the buyer is.
- A Resend domain verified for `EMAIL_FROM`.
- A Supabase project, with the migrations applied.
- Legal review of the texts, then `LEGAL_UPDATED`.
- GBP prices, if GB is to be sold.
- A test-mode purchase and refund on a preview.
- Then set `PAYMENTS_ENABLED=1`, plus `PAYMENTS_ALLOW_LIVE=1` with live keys.
