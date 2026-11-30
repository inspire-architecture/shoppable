# Supabase for accounts

Sign-in, profiles and the design history use one Supabase project: its auth
service (Google and email with password), its Postgres database with
row-level security, and one private storage bucket. This folder holds the
schema and its tests. Nothing here is applied automatically; the steps below
are done once by the owner.

Without the variables in step 6 the site still builds and runs. The account
pages then say that sign-in is not set up, and the public pages are
unaffected.

## 1. Create the project

Create a project at supabase.com in an EU region. Note the project reference
(the `abcdefgh` in `https://abcdefgh.supabase.co`).

## 2. Run the migration

Paste `migrations/0001_accounts.sql` into the SQL editor and run it, or link
the project with the Supabase CLI and run `supabase db push`. It creates the
nine tables, the trigger that gives every new user a profile, the row-level
security policies, the three admin views and the private bucket `designs`.
It can be run again without harm.

The Supabase advisor will flag the view `admin_user_totals` as a "security
definer view". That is intended: it reads `auth.users`, and it is granted to
the service role only.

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

`NEXT_PUBLIC_SITE_URL` already exists; it must be the public address of the
deployment, because the callback address is built from it.

The service-role key bypasses row-level security. It is read in
`src/auth/env.ts`, used only through `createServiceSupabase` in
`src/auth/server.ts` (both are `server-only` modules), and only for what a
user's own rights cannot do: copying pictures into the private bucket and
removing them, and deleting an account. Every such call uses the user id of
the server session. Never give this key a `NEXT_PUBLIC_` name.

## What is stored where

- `profiles`: one row per user (name, market), created by a trigger when the
  user is created.
- `designs` and `design_items`: a user's history. The site reads and writes
  them with the anon key and the user's session, so row-level security
  applies; every query also names the user's id, taken from the session.
- Bucket `designs` (private): the room photo and the render of each design,
  at `<user id>/<design id>/photo.jpg` and `render.jpg`. The image service
  deletes its own copies after a day, so they are copied here when a design
  is saved. A user may read the objects under their own folder; only the
  server, with the service role, writes and removes them. Pictures reach the
  browser through `/api/designs/<id>/picture`, which checks the session,
  has the storage sign the path for a minute and passes the bytes on. The
  browser never sees a Supabase address.
- `usage_events`, `page_views`, `link_clicks`, `subscriptions`, `payments`,
  `affiliate_orders` and the three `admin_*` views: created now, used by later
  work, closed to everyone but the service role.

Deleting an account (Settings → Delete the account) removes the user's
pictures from the bucket, then the user; the database removes the profile,
the designs and their items with it. Event rows stay, with the user set to
null.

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
necessary for signing in; there are no other cookies.

`src/proxy.ts` refreshes an expired session before a page renders. It only
runs on the account pages, the sign-in pages, the tool pages and the routes
under `/api` and `/auth`.

## Rate limiting

The site does not limit sign-in attempts itself. That is left to Supabase:
Authentication → Rate Limits covers sign-ins, sign-ups, emails sent and token
refreshes per IP address, and the auth service refuses with a "too many
requests" answer that the forms pass on. Review those limits before launch,
and consider turning on CAPTCHA protection there if sign-up is abused.

## Looking at the signed-in screens without a project

For development only, a fake data source can stand in for Supabase:

```
ACCOUNTS_DEV_FAKE=designs npm run dev      # signed in, six designs
ACCOUNTS_DEV_FAKE=empty npm run dev        # signed in, no designs yet
ACCOUNTS_DEV_FAKE=signed-out npm run dev   # forms work, nobody is signed in
```

It shows a made-up person, and in the `designs` mode six designs built from
the example pictures in `public/designs`. Nothing is saved between restarts.
The flag is only honoured when `NODE_ENV` is `development` (`npm run dev`).
A production build (`npm run build`, `npm start`, any deployment) ignores it;
`src/auth/env.test.ts` checks that.
