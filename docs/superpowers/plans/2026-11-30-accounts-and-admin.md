# Accounts, History and Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People sign up with Google or with email and password, get a profile holding every design they generated with its product list, and the owner gets an admin panel for traffic, model and image spend, revenue, costs and orders.

**Architecture:** Supabase provides authentication (Google OAuth and email/password with confirmation), Postgres with row-level security, and a private storage bucket. The site talks to it through `@supabase/ssr` with cookie sessions. Every agent run, render, page view and outbound click is written as an event row; the admin panel is read-only aggregation over those rows. Stripe and affiliate-network data arrive later into tables this plan already creates, so the admin panel shows honest empty states until then.

**Tech Stack:** existing Next.js 16 site, plus `@supabase/supabase-js`, `@supabase/ssr`.

**Spec:** owner's direction of 2026-11-30: "sign-up form with Google and standard; every registered user has their own profile with the history of generated images and the product list; as administrator I need an admin panel to follow all traffic, token spend, income and costs from subscriptions, and the orders made." Earlier specs and plans in `docs/superpowers/` still apply.

## Decisions (builder's calls unless marked)

- **Sign-in replaces the access code.** Tools require a signed-in, email-confirmed user. `TOOLS_ACCESS_CODE` is no longer read.
- **Spend is capped two ways:** each non-admin user gets `FREE_DESIGNS_PER_MONTH` renders per calendar month (default 3, from the main spec), and all non-admin runs stop for the day once the day's recorded cost passes `DAILY_SPEND_CAP_USD` (default 20).
- **Admins are named in `ADMIN_EMAILS`** (comma-separated, server-only). The check runs on the server on every admin request against the confirmed email of the session; nothing in the database can make someone an admin.
- **History is durable.** fal's files expire after a day, so the room photo and each render are copied into the private bucket `designs` when a render completes; pictures are served through signed URLs created on the server.
- **Costs are computed, not guessed:** model cost from the token counts the API returns and a price table in `src/usage/prices.ts`; image cost from a per-render price in the same table. The table records where each price came from and its date.
- **Traffic is first-party and cookieless:** one row per page view with path, referrer host, country (from the host's geo header) and a visitor hash that rotates daily (hash of IP, user agent and a daily salt; the IP is never stored). No third-party analytics.
- **"Orders" has two layers.** Outbound clicks on retailer links are recorded now through a `/go/<id>` redirect. Confirmed orders and commission come from affiliate-network reports, which do not exist yet; the table and the admin view are built and say so.
- **Revenue:** the `subscriptions` and `payments` tables and the admin revenue view are built now; Stripe checkout and its webhook are a later plan. Until then the view shows zero with a note.
- The auth cookies are strictly necessary ones, so there is still no consent banner; the privacy page is updated to say what is stored.

## Global Constraints

- All earlier Global Constraints still apply (brand name only in config; nothing loaded from third-party hosts by the browser except the Google sign-in redirect itself; British English; honesty about what is live; DESIGN.md governs every screen).
- Secrets server-only: `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAILS`, `VISITOR_SALT_SECRET`. Public: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Row-level security is on for every table. Users read and write only their own rows through the anon key; event tables are insert-only for the service role; admin reads go through the service role on the server after the admin check.
- Without the Supabase variables the site still builds and runs: account pages and tools show a "sign-in is not configured" notice, public pages are unaffected.
- No password, token or email address is ever logged. Admin screens show emails only to admins.
- Deleting an account deletes the user's designs, pictures and profile (events keep a null user id).
- Commit after every task. Branch: `accounts-admin`.

## Review Focus

1. Signed-out visitor opens `/en/account` or a tool → redirected to sign-in and returned to where they were afterwards; only same-site return paths are honoured.
2. User A requests user B's design id or picture → 404, proved by an RLS test in SQL and a route test.
3. A non-admin opens any `/en/admin` URL or admin API → 404, not 403, and no data is fetched.
4. Fourth render in a month for a free user → refused before any model or image call, with a clear message; the admin is not limited.
5. Daily spend cap reached → non-admin runs refused; admin still works; the notice does not reveal figures.
6. A render succeeds but copying to storage fails → the user still sees the result, the design row is saved with a flag, and the failure is logged without the picture URL.
7. Email sign-up with an address that already exists, an unconfirmed email signing in, and a wrong password → the same neutral messages, no account enumeration.

## Data model (`supabase/migrations/0001_accounts.sql`)

```
profiles(id uuid pk → auth.users on delete cascade, display_name text, market text check in ('GB','DE') default 'GB', created_at timestamptz)
designs(id uuid pk, user_id uuid → auth.users on delete cascade, tool_slug text, settings jsonb, title text,
        photo_path text, render_path text, stored boolean default true, total numeric, currency text, created_at timestamptz)
design_items(id uuid pk, design_id uuid → designs on delete cascade, position int, product_id text, name text,
        category text, price numeric, quantity int, currency text, illustrative boolean, retailer text, url text)
usage_events(id bigint identity pk, user_id uuid null → auth.users on delete set null, tool_slug text, kind text check in ('model','render','upload'),
        model text, input_tokens int, output_tokens int, cost_usd numeric(12,6), created_at timestamptz)
page_views(id bigint identity pk, path text, referrer_host text, country text, visitor_hash text, day date, created_at timestamptz)
link_clicks(id bigint identity pk, user_id uuid null, design_id uuid null, product_id text, retailer text, url text, created_at timestamptz)
subscriptions(user_id uuid pk → auth.users on delete cascade, provider_customer_id text, plan text, status text, amount numeric, currency text, current_period_end timestamptz, updated_at timestamptz)
payments(id bigint identity pk, user_id uuid null, provider_ref text unique, amount numeric, currency text, paid_at timestamptz)
affiliate_orders(id bigint identity pk, network text, order_ref text, click_id bigint null → link_clicks, amount numeric, commission numeric, currency text, status text, ordered_at timestamptz, unique(network, order_ref))
```

A trigger creates the `profiles` row when a user is created. Indexes on every `created_at`, on `designs(user_id, created_at desc)`, `page_views(day)`, `usage_events(user_id, created_at)`. SQL views for the admin: `admin_daily_usage`, `admin_daily_traffic`, `admin_user_totals`.

---

### Task 1: Supabase clients, session and sign-in pages

**Files:** `src/auth/{env.ts,server.ts,browser.ts,session.ts,admin.ts,return-path.ts}`, `src/proxy.ts` or the Next 16 equivalent for session refresh (read the installed Next docs for the current file convention), `src/app/[locale]/(auth)/{sign-in,sign-up,forgot-password,reset-password}/page.tsx`, `src/app/auth/callback/route.ts`, `src/app/auth/sign-out/route.ts`, `src/components/auth/*`, header account menu, dictionary, `supabase/migrations/0001_accounts.sql`, `supabase/README.md`. Tests beside each module.

**Interfaces — Produces:** `readAuthEnv(): { url, anonKey, serviceRoleKey, adminEmails } | null`; `getSession(): Promise<{ userId: string; email: string; emailConfirmed: boolean } | null>`; `requireUser(returnTo: string): Promise<Session>` (redirects); `isAdmin(session): boolean`; `requireAdmin(): Promise<Session>` (calls `notFound()`); `safeReturnPath(raw: string | null): string`.

- [ ] Tests first for: `safeReturnPath` (rejects absolute URLs, `//host`, backslashes, non-locale paths; default `/en/account`), `isAdmin` (case-insensitive match, unconfirmed email never admin, empty env → nobody), not-configured state, neutral auth messages (Review Focus 7), redirect-and-return (1). Then implement. The Google button starts Supabase OAuth with the callback URL built from `siteConfig.url`. Forms are server actions with Zod validation; passwords at least 10 characters.
- [ ] `supabase/README.md`: how to create the project, run the migration, enable Google and email providers, set the site URL and redirect URLs, and which variables go where.
- [ ] All checks pass. Commit `feat: add sign-in with Google and email`.

### Task 2: Profile and design history

**Files:** `src/designs/{store.ts,types.ts,pictures.ts}`, `src/app/[locale]/account/{page.tsx,designs/page.tsx,designs/[id]/page.tsx,settings/page.tsx}`, `src/app/api/designs/[id]/picture/route.ts`, components, dictionary.

**Interfaces — Produces:** `saveDesign(input: { userId; toolSlug; settings; photoUrl; renderUrl; items; total; currency }): Promise<{ id: string; stored: boolean }>`; `listDesigns(userId, { limit, before })`; `getDesign(userId, id)`; `deleteDesign(userId, id)`; `deleteAccount(userId)`.

- [ ] Tests first (store functions against a fake client; route tests for Review Focus 2 and 6), plus an RLS test file `supabase/tests/rls.sql` that proves cross-user reads and writes fail. Implement: account overview (name, market, this month's designs used and limit), history grid newest first with pagination, design page with before/after and the product list reusing the existing `ShoppingList`, delete design, delete account with a typed confirmation.
- [ ] All checks pass. Commit `feat: add profile and design history`.

### Task 3: Tools behind sign-in, quotas, spend cap, usage and click logging

**Files:** modify `src/app/api/agent/[tool]/route.ts`, `src/app/api/upload/route.ts`, `src/agent/loop.ts` (report token usage per model turn through a callback, no behaviour change), `src/agent/access.ts` (replace the code check with the session check), workspace components (remove the access-code form, show remaining designs); create `src/usage/{prices.ts,record.ts,limits.ts}`, `src/app/go/[id]/route.ts`, `src/app/api/track/route.ts`, `src/components/track-page-view.tsx`.

- [ ] Prices: before writing `prices.ts`, load the Claude API reference (the `claude-api` skill) for the current per-token prices of the default model and record the source and date in the file; the image price is the stage 0 figure ($0.03 per Seedream 5.5 Edit render, fal catalogue, 2026-11-29).
- [ ] Tests first for Review Focus 4 and 5, for usage rows written per model turn and per render with the computed cost, for `saveDesign` being called after a successful render, for `/go/<id>` (records the click, redirects only to the stored https URL of that click id, 404 otherwise), and for `/api/track` (hash rotates daily, IP not stored, bots by user agent ignored, same-origin only). Implement.
- [ ] All checks pass. Commit `feat: put tools behind sign-in with quotas and usage logging`.

### Task 4: Admin panel

**Files:** `src/app/[locale]/admin/{layout.tsx,page.tsx,traffic/page.tsx,usage/page.tsx,revenue/page.tsx,orders/page.tsx,users/page.tsx}`, `src/admin/{queries.ts,range.ts}`, `src/components/admin/*` (stat tile, bar chart in SVG, data table), dictionary.

- [ ] Tests first: Review Focus 3 on the layout and on every query function (each takes the session and re-checks admin); range parsing (today, 7, 30, 90 days, custom; UTC day boundaries); aggregation functions over fixture rows (visitors, views, sign-ups, designs, tokens, cost, revenue, clicks; top pages, referrers, countries; cost by tool and by user; MRR from active subscriptions); money formatting per currency without mixing currencies in one total.
- [ ] Implement: **Overview** (tiles for the chosen range with the previous period beside each; cost and revenue as a simple profit line), **Traffic**, **Usage and cost**, **Revenue** (subscriptions and payments, with the note that payments are not connected yet), **Orders** (outbound clicks by retailer and by design now; confirmed orders and commission when a network is connected), **Users** (email, joined, designs, cost, plan; link to a user's designs). Charts are plain SVG bars with accessible tables beneath; follow DESIGN.md.
- [ ] Visual check with Playwright against a local fake data source at 1440 and 390; look at every screenshot. All checks pass. Commit `feat: add the admin panel`.

### Task 5: Connect and verify on the real project (controller, needs the owner)

- [ ] Create or free a Supabase project, run the migration, set the providers and variables, sign up with Google and with email on the live site, generate one design, confirm it appears in the history and in the admin figures.
