# Supabase for accounts

Sign-in, profiles, the design history, the usage records behind the tools'
limits, the page-view count and the admin panel use one Supabase project: its
auth service (Google and email with password), its Postgres database with
row-level security, and one private storage bucket. This folder holds the
schema and its tests. Nothing here is applied automatically; the steps below
are done once by the owner.

Without the variables in step 6 the site still builds and runs. The account
pages and the tools then say that sign-in is not set up, no page view is
counted, and the public pages are unaffected.

## 1. Create the project

Create a project at supabase.com in an EU region. Note the project reference
(the `abcdefgh` in `https://abcdefgh.supabase.co`).

## 2. Run the migration

Paste `migrations/0001_accounts.sql`, then `0002_products.sql` and
`0003_payments.sql`, into the SQL editor and run them in order, or link the
project with the Supabase CLI and run `supabase db push`. It creates the
nine tables, the trigger that gives every new user a profile, the row-level
security policies, the ten `admin_*` views and the private bucket `designs`.
Each file can be run again without harm; running 0001 again after 0003 keeps
what 0003 closed (customers do not write designs or read the bucket).

**Apply 0003 before deploying the code that comes with it**, even with
payments off: the site reads and writes the `designs` columns `project_id`,
`room` and `preview` that 0003 adds. Deployed first, it cannot list or save
any design until 0003 has run. And the code from before 0003 stops saving
designs and showing pictures once 0003 has run (it uses the customer's own
session for both), so apply 0003 and deploy together, and point a preview
deployment at its own Supabase project, not the production one.

The Supabase advisor will flag the views `admin_user_totals` and
`admin_daily_signups` as "security definer views". That is intended: they
read `auth.users`, and they are granted to the service role only.

The admin panel reads these views: `admin_daily_traffic`, `admin_daily_pages`,
`admin_daily_referrers`, `admin_daily_countries` (page views), `admin_daily_usage`,
`admin_daily_user_usage` (what the tools cost), `admin_daily_designs`,
`admin_daily_signups`, `admin_daily_clicks` and `admin_user_totals`. Each has
one row per UTC day and group, so a long period is a few hundred rows.

## 3. Addresses

Authentication → URL Configuration:

| Setting       | Value                                    |
| ------------- | ---------------------------------------- |
| Site URL      | `https://roomlinq.com`                   |
| Redirect URLs | `https://roomlinq.com/auth/callback`     |
|               | `http://localhost:3000/auth/callback` (local development only) |

The site only ever asks to come back to `<site URL>/auth/callback`, where the
site URL is `NEXT_PUBLIC_SITE_URL` (default `https://roomlinq.com` in a
production build). The page to return to afterwards is kept in a cookie, not
in that address. A preview deployment that should allow sign-in needs its own
`NEXT_PUBLIC_SITE_URL` and its callback address added to the list.

## 4. Email and password

Authentication → Sign In / Providers → Email:

- Enable the provider and keep **Confirm email** on. The site treats every
  sign-up the same way ("check your email") and relies on confirmation.
- Set the minimum password length to **10**, the same as the site's forms.
- Leave "Secure email change" on. Turn on leaked-password protection if the
  plan offers it.

Authentication → Emails → Templates. Change the link in two templates so that
it works in any browser (the default link only works in the browser that
started the sign-up or the reset):

- Confirm signup: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email`
- Reset password: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`

The built-in mail service sends only a few emails an hour. Set up custom SMTP
before anyone outside the team signs up.

## 5. Google

In Google Cloud (APIs & Services):

1. Configure the OAuth consent screen: app name, support email, the domain
   `roomlinq.com`, and the scopes `openid`, `email` and `profile`.
2. Create an OAuth client ID of type "Web application":
   - Authorised JavaScript origins: `https://roomlinq.com`
   - Authorised redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback`

In Supabase, Authentication → Sign In / Providers → Google: enable it and
paste the client ID and the client secret.

Google sends visitors back to Supabase, and Supabase sends them on to
`https://roomlinq.com/auth/callback`. The browser loads nothing from Google
on the site's own pages; the button is a form that the server answers with a
redirect.

## 6. Variables

Set these where the site is hosted (and in `.env.local` for local work). The
two public ones are also needed at build time.

| Variable                        | Kind   | Value                                                   |
| ------------------------------- | ------ | ------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | public | `https://<project-ref>.supabase.co`                     |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | the project's anon (publishable) key                    |
| `SUPABASE_SERVICE_ROLE_KEY`     | secret | the project's service-role (secret) key                 |
| `ADMIN_EMAILS`                  | secret | comma-separated addresses of the administrators         |
| `VISITOR_SALT_SECRET`           | secret | a long random string, for the daily visitor hash        |
| `FREE_DESIGNS_PER_MONTH`        | plain  | free designs per user and calendar month (default 3)    |
| `DAILY_SPEND_CAP_USD`           | plain  | the day's ceiling on recorded cost in US dollars (default 20) |
| `PAYMENTS_ENABLED`              | plain  | `1` to switch paid packages on (see the main README)    |
| `PAYMENTS_ALLOW_LIVE`           | plain  | `1` to accept a live Stripe key                         |
| `STRIPE_SECRET_KEY`             | secret | the Stripe secret or restricted key                     |
| `STRIPE_WEBHOOK_SECRET`         | secret | the webhook endpoint's signing secret (`whsec_…`)       |
| `STRIPE_AUTOMATIC_TAX`          | plain  | `1` to let Stripe Tax calculate VAT                     |
| `RESEND_API_KEY`                | secret | the Resend API key for order emails                     |
| `EMAIL_FROM`                    | plain  | the sender of order emails, on a domain verified in Resend |

`NEXT_PUBLIC_SITE_URL` already exists; it must be the public address of the
deployment, because the callback address is built from it.

The service-role key bypasses row-level security. It is read in
`src/auth/env.ts`, used only through `createServiceSupabase` in
`src/auth/server.ts` (both are `server-only` modules), and only for what a
user's own rights cannot do: copying pictures into the private bucket and
removing them, deleting an account, writing and counting the event rows
(usage, page views, link clicks; `src/usage/supabase-source.ts`), and
reading for the admin panel after the admin check. Every call that concerns
a user takes the user id of the server session. Never give this key a
`NEXT_PUBLIC_` name. Without it designs cannot be saved with their pictures,
the tools refuse everyone but administrators (the limits cannot be read),
and no page view or click is recorded. Paid packages need it too: without
it `PAYMENTS_ENABLED` has no effect, because orders, projects and prices are
read and written with this key only.

`ADMIN_EMAILS` also exempts those accounts from the monthly allowance and
the daily cap. `VISITOR_SALT_SECRET` is hashed with the UTC date into the
salt of the day's visitor hash; changing it only makes one day's visitors
count twice. Without it page views are stored without a visitor hash.

The tools replaced their access code with sign-in: `TOOLS_ACCESS_CODE` is no
longer read and can be deleted from the host's settings.

## What is stored where

- `profiles`: one row per user (name, market), created by a trigger when the
  user is created.
- `designs` and `design_items`: a user's history. The site reads them with
  the anon key and the user's session, so row-level security applies; every
  query also names the user's id, taken from the session. Since 0003 only the
  server writes them, with the service role: whether a design is paid
  (`project_id`, `preview`) must not be the user's to change. A user may still
  delete their own designs.
- Bucket `designs` (private): the room photo and the render of each design,
  at `<user id>/<design id>/photo.jpg` and `render.jpg`. The image service
  deletes its own copies after a day, so they are copied here when a design
  is saved. Since 0003 only the server, with the service role, reads,
  writes and removes them: the full-size render is a paid deliverable. Pictures reach the
  browser through `/api/designs/<id>/picture`, which checks the session,
  has the storage sign the path for a minute and passes the bytes on (a
  1024 px preview for a free design while payments are on). The browser
  never sees a Supabase address.
- `usage_events`: one row per model turn of a tool (user, tool, model, input
  and output tokens, cost in US dollars) and one per picture made (the fixed
  price of a render). The monthly allowance counts a user's `render` rows of
  the calendar month; the daily cap adds up the day's `cost_usd`. A model
  without a price in `src/usage/prices.ts` is stored with a null cost.
- `page_views`: one row per page view (path without query string, referrer
  host, country, UTC day, a visitor hash that changes daily). No IP address,
  no user id.
- `link_clicks`: one row per followed retailer link (`/go/<id>`): the stored
  address, the design and product it belongs to, the retailer, and the user
  when signed in.
- `design_items.id` doubles as the id of the item's outbound link.
- `subscriptions`, `affiliate_orders`: created now and read by the admin
  panel, which shows them empty; nothing writes to them yet.
- `payments`: one row per paid order (0003), written by the payment webhook.
- All of these and the `admin_*` views are closed to everyone but the service
  role.

Deleting an account (Settings → Delete the account) removes the user's
pictures from the bucket, then the user; the database removes the profile,
the designs and their items with it. Event rows stay, with the user set to
null.

## Product catalogue (0002)

`migrations/0002_products.sql` adds three tables for the budget engine:
`merchants`, `products` and `product_prices` (one row each time a source
reports a product's price and availability). Prices are whole cents or pence
(`*_minor`); a missing price stays null rather than being guessed. Product and
affiliate links must be `https://`. Visitors and signed-in users can read
active merchants and the active products of active merchants, and nothing
else; writing, and the price history, are for the service role only. The site
reads them for the markets switched on in `LIVE_CATALOG_MARKETS` (see
"Importing a product feed" below); elsewhere it uses the illustrative demo
catalogue. Run it after 0001, the same way; it can be run again without
harm.

`tests/products-rls.sql` checks those rules, the constraints (negative price,
plain `http` link, unknown category or currency, the same source product
twice) and that deleting a merchant removes its products and price history.
Run it after `tests/rls.sql` in either setup below, with 0002 applied:

```
psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/migrations/0002_products.sql
psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/tests/products-rls.sql
```

## Importing a product feed

`npm run import:feed` reads one Awin product feed for one market (GB or DE)
and writes it into those tables. It needs `NEXT_PUBLIC_SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` in the environment, except with `--dry-run`, which
checks the feed and prints the same report without writing anything.

```
npm run import:feed -- --network awin --market DE --file ./feed.csv.gz --dry-run
npm run import:feed -- --network awin --market DE --file ./feed.csv.gz
npm run import:feed -- --network awin --market GB --url-env AWIN_FEED_URL_GB
```

`--file` takes a CSV, plain or gzipped. `--url-env` names the environment
variable that holds the feed's download URL: the URL carries the Awin API key,
so it is never typed on the command line or printed (errors name the host
only). It must be `https://`, and the host must be allowed by the network the
command runs in.

Each row is checked before anything is written: an id, a name, a price above
zero in the market's currency (`12.99`; `12,99` is refused), `https://`
product and image links, and a furniture category we recognise. Rows that fail
are listed by reason and line, five per reason. Accepted products are created or
updated, each price is added to the price history, a merchant seen for the
first time is added, and products of a merchant in this feed that are no
longer in it are made inactive. If a merchant's feed has fewer than half as
many valid rows as it has active products (a cut-off download, say), nothing
of that merchant is made inactive and the report says so; `--force` overrides
this once you have checked the feed. A feed with no valid rows writes nothing
and exits with an error.

Importing does not show anything to visitors by itself. The site reads these
products only for the markets listed in `LIVE_CATALOG_MARKETS` (`GB`, `DE` or
`GB,DE`; unset means none), and only products imported within the last
`LIVE_CATALOG_MAX_AGE_DAYS` days (7 unless set, 1 to 365). A market switched on
with no such products keeps the demo catalogue. The terms of use and the
affiliate disclosure change with the switch; they are built with the site, so
set the variable before a deployment, not after. Have the English and German
texts with real products reviewed before switching a market on, and set
`LEGAL_UPDATED` (src/content/legal/en/shared.ts) to the day they take effect.

## Paid packages (0003)

`migrations/0003_payments.sql` adds the tables for paid design packages:

- `package_prices`: the price of each package per currency, including tax, in
  minor units. Seeded with EUR 490, 990 and 2490; there are no GBP prices
  until the admin sets them.
- `orders`: one row per Checkout, with the amount copied from the price when
  the order is made, the customer's email, the consent time and the Stripe
  ids. Kept when the account is deleted (`user_id` becomes null), for tax
  records.
- `projects` and `project_rooms`: what a paid order buys (designs and rooms
  left, and the chosen design of each room). `designs` gains `project_id`,
  `room` and `preview`.
- `stripe_events`: each webhook event once, so that a repeated event does
  nothing.

All of them are for the service role only. The changes of state are
functions, each one transaction with row locks: `fulfil_order`,
`attach_design`, `check_project`, `record_refund` and `set_project_status`.
0003 also stops a signed-in user from inserting or updating designs and from
reading the bucket (see "What is stored where").

`tests/payments.sql` checks the functions (a repeated or mismatched payment, a
foreign session, an expired order paid later, rooms and designs used up,
partial and full refunds, disputes), that a signed-in user reads none of the
billing tables and cannot mark a design as paid, and that deleting an account
keeps its orders. `tests/payments-race.sh` runs two fulfilments of one order,
and two uses of a project's last design, at the same moment: one of each must
win. Run them with every migration applied:

```
psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/migrations/0003_payments.sql
psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/tests/payments.sql
PSQL='psql roomlinq_rls' bash supabase/tests/payments-race.sh
```

## Tests of the schema

`tests/rls.sql` checks, as two users and as a visitor who is not signed in,
that nobody reads or writes another user's profile, designs, items or
pictures, that the event and billing tables and the admin views are closed,
that the trigger creates profiles, and that deleting a user removes their
rows. It runs in one transaction and rolls it back.

Against a local Supabase stack (`supabase start`, then apply the migration):

```
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
```

Against plain Postgres 15 or later, with a small stand-in for Supabase's
roles, `auth.users`, `auth.uid()` and storage tables:

```
createdb roomlinq_rls
psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/tests/local-stub.sql
psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/migrations/0001_accounts.sql
psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/migrations/0002_products.sql
psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/migrations/0003_payments.sql
psql roomlinq_rls -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
```

The stand-in is not Supabase. A pass there shows that the SQL is valid and
the policies behave as the tests say; run the tests against the real schema
(a local stack or a spare project) before relying on them. Never run
`local-stub.sql` on a Supabase database.

## Session cookies

The session lives in cookies named `sb-<project-ref>-auth-token` (split into
`.0`, `.1` when long), set by the server as `HttpOnly`, `SameSite=Lax`,
`Secure` and `Path=/`. While a sign-in is under way there is also
`sb-<project-ref>-auth-token-code-verifier` and, for a few minutes,
`rl-return-to` (the page to go back to, `Path=/auth`). They are strictly
necessary for signing in; there are no other cookies. The cookie policy
(`src/content/legal/en/cookies.ts`) lists them for visitors: change it in the
same commit as anything here.

`src/proxy.ts` refreshes an expired session before a page renders. It only
runs on the account pages, the sign-in pages, the tool pages, the admin
pages and the routes under `/api`, `/auth` and `/go`.

The page-view count sets no cookie and stores nothing in the browser. The
only thing the site keeps in local storage is `rl-cookie-notice`, which
remembers that the cookie notice was dismissed.

## Rate limiting

The site does not limit sign-in attempts itself. That is left to Supabase:
Authentication → Rate Limits covers sign-ins, sign-ups, emails sent and token
refreshes per IP address, and the auth service refuses with a "too many
requests" answer that the forms pass on. Review those limits before launch,
and consider turning on CAPTCHA protection there if sign-up is abused.

## Looking at the signed-in screens without a project

For development only, a fake data source can stand in for Supabase:

```
ACCOUNTS_DEV_FAKE=designs npm run dev      # signed in, six designs, one free design left
ACCOUNTS_DEV_FAKE=empty npm run dev        # signed in, no designs yet
ACCOUNTS_DEV_FAKE=signed-out npm run dev   # forms work, nobody is signed in
ACCOUNTS_DEV_FAKE=quota npm run dev        # signed in, this month's free designs used up
ACCOUNTS_DEV_FAKE=admin npm run dev        # signed in as the administrator, made-up admin figures
ACCOUNTS_DEV_FAKE=admin-billing npm run dev   # the same, with sample payments, subscriptions and orders
```

It shows a made-up person, and in every mode but `empty` and `signed-out` six
designs built from the example pictures in `public/designs`. A tool page only
shows its sign-in panel, the designs that are left or the quota notice when
the agent counts as connected, so set any non-empty `ANTHROPIC_API_KEY` and
`FAL_KEY` as well; nothing is sent to either service unless a message is.
Nothing is saved between restarts.
The flag is only honoured when `NODE_ENV` is `development` (`npm run dev`).
A production build (`npm run build`, `npm start`, any deployment) ignores it;
`src/auth/env.test.ts` checks that.
