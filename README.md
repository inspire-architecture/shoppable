# Roomlinq public site

The public site of Roomlinq (roomlinq.com), an AI room-staging product with
furniture shopping lists that is still in development: landing page, example gallery with shopping lists, tool pages,
accounts and legal pages. It is a Next.js App Router site. The public pages
are prerendered; accounts (sign-in with Google or email, a profile and a
history of designs) use a Supabase project, described in `supabase/README.md`.
Without its variables the site still builds and runs, and the account pages
and the tools say that sign-in is not set up. The tools work for signed-in
accounts only, within a monthly allowance of free designs and a daily
spending cap, and what they cost is recorded. There are no payments yet. The
site keeps its own cookieless count of page views; nothing is sent to a
third-party analytics service.

Design and planning documents live in `docs/superpowers/`.

## Requirements

- Node 22
- npm

## Commands

| Command                | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Start the development server on http://localhost:3000     |
| `npm run build`        | Production build                                          |
| `npm run start`        | Serve the production build                                |
| `npm run lint`         | ESLint                                                    |
| `npm run typecheck`    | `tsc --noEmit`                                            |
| `npm test`             | Unit tests (Vitest, jsdom)                                |
| `npm run check:launch` | Launch readiness check; exits 1 while a company detail is missing, the legal pages are a draft or `NEXT_PUBLIC_SITE_URL` points at localhost |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests and the build on
every push and pull request.

## Configuration

Everything brand- or company-specific is read from `src/config/site.ts`: the
brand name, the operating company, the supported locales and markets, and
the status of the legal pages (`legalStatus`: `"draft"`, `"owner-approved"` or
`"lawyer-reviewed"`; only a draft shows a banner on the legal pages). The
brand name is not written anywhere else in the source.

The company details in that file are the ones the owner supplied. A detail
that is not known is `null`: the legal pages then show "To be added before
launch" for it and the launch check lists it. Do not fill one with a
placeholder.

The site URL defaults to `https://roomlinq.com` in a production build and to
`http://localhost:3000` otherwise. Set `NEXT_PUBLIC_SITE_URL` (for example in
`.env.local`) to use another origin, such as a preview deployment. Trailing
slashes are removed, and a value that is not an `http://` or `https://` URL
fails the build.

## Languages

The site is in English (`/en`, British English) and German (`/de`). Every
public and account page exists under both, with the same path: the URLs keep
their English slugs in German too (`/de/explore/…`, `/de/legal/imprint`), so
switching language only changes the first segment. The root layout is
`src/app/[locale]/layout.tsx`, so `<html lang>` is the page's own language;
an unknown locale such as `/fr`, or any address that matches no page, gets
`src/app/global-not-found.tsx`, a complete, prerendered 404 document.

The bare address `/` redirects by the browser's `Accept-Language` header
(German to `/de`, anything else to `/en`) in `src/proxy.ts`; no cookie is
read or set. The header and the footer have an EN / DE switch that keeps the
current path. Every public page names its other language with `hreflang`
alternates (`en-GB`, `de-DE` and `x-default`, the English page), and the
sitemap lists every page in both languages.

The interface copy is in `src/i18n/dictionaries/`: `en.ts` gives the shape,
and `de.ts` is declared with that type, so a key missing from the German
copy fails the typecheck. A test checks that no German value is the English
one, apart from a short, explained list (brand-like words, units, "Sofa").
Prices and dates on German pages are written the German way (`1.840 €`,
`1. Dezember 2026`); the market of a tool (UK or Germany) is chosen
separately from the language. The admin panel's copy is English only, in
`src/i18n/dictionaries/admin.ts`.

The admin panel is in English only, at `/en/admin`: an administrator who
opens a `/de/admin` address is redirected to the English one, and anyone else
gets the 404 page, as at any admin address.

## Environment variables

All are read on the server at request time unless marked public. None is
needed to build or to serve the public pages.

| Variable                        | Needed for                         | Notes |
| ------------------------------- | ---------------------------------- | ----- |
| `NEXT_PUBLIC_SITE_URL`          | everything (optional)              | public; defaults as described above |
| `NEXT_PUBLIC_SUPABASE_URL`      | accounts, tools, page views, admin | public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | accounts, tools, page views, admin | public |
| `SUPABASE_SERVICE_ROLE_KEY`     | saving pictures, deleting accounts, usage rows and limits, page views, clicks, admin | secret |
| `ADMIN_EMAILS`                  | the admin panel; exemption from the limits | secret, comma-separated |
| `VISITOR_SALT_SECRET`           | the visitor count of the page views | secret, a long random string |
| `ANTHROPIC_API_KEY`             | the tools                          | secret |
| `FAL_KEY`                       | the tools and photo upload         | secret |
| `AGENT_MODEL`                   | the tools (optional)               | model id; must have a price in `src/usage/prices.ts` |
| `FREE_DESIGNS_PER_MONTH`        | the tools (optional)               | default 3 |
| `DAILY_SPEND_CAP_USD`           | the tools (optional)               | default 20 |
| `ACCOUNTS_DEV_FAKE`             | development only                   | ignored outside `npm run dev`; see `supabase/README.md` |

`TOOLS_ACCESS_CODE` is no longer read; remove it from the host's settings.

## Layout

```
src/config/site.ts            brand, company, locales, markets
src/i18n/                     locales, language negotiation, UI copy in English and German
src/content/designs/          example designs: schema, loader and JSON data
src/content/legal/            legal pages: privacy, terms, cookies, affiliate disclosure, imprint
src/components/               header, footer, before/after slider, shopping list
src/components/ui/            primitives: pill button, chip, section label, emphasis, icons
src/components/motion/        Reveal, CountUp, TiltCard, PlayInView and their hooks
src/components/demo/          the animated product demo of the hero and its timeline
src/components/landing/       sections of the landing page
src/components/tool-card.tsx  a tool in the tools directory
src/components/workspace/     the chat workspace of a tool page
src/styles/                   component stylesheets, imported by src/app/globals.css
src/auth/                     sign-in: environment, session, admin check, server actions, return paths
src/proxy.ts                  refreshes a signed-in visitor's session before a page renders
src/components/auth/          sign-in forms, notices and the header's account menu
src/designs/                  a user's design history: store, data sources, pictures, actions
src/components/account/       the account pages' parts: shell, history card, settings forms
src/lib/format.ts             price and date formatting
src/lib/routes.ts             whether the tools routes exist (header link, tool cards)
src/lib/media.ts              which stored pictures may be shown, and their address on this site
src/usage/                    price table, usage rows, the two spending limits, page-view rules
src/admin/                    the admin panel's period, data sources, arithmetic and queries
src/components/admin/         the admin panel's parts: shell, stat tile, bar chart, data table
src/lib/go-link.ts            ids of outbound links and the rule for where they may lead
src/app/go/[id]/              the outbound-link redirect
src/app/api/track/            the page-view count
src/tools/                    tool definitions, styles and the agent's prompt
src/agent/                    the agent loop, its tools and the render (server only)
src/catalog/                  the catalogue interface and the demo catalogue
src/app/                      routes
scripts/check-launch.ts       launch readiness check
public/designs/<slug>/        before.jpg and after.jpg for each example design
public/catalog-demo/          packshots of the illustrative products
supabase/                     the database schema, its tests and how to set the project up
DESIGN.md                     design direction: tokens, type, components, motion rules
```

## Design and motion

`DESIGN.md` is the contract for every page: dark only, tokens by role, two
typefaces, four radii, and the motion rules. The rule that matters most is
that motion never hides content: server-rendered markup is the finished
state, and animation only starts in the browser, when motion is allowed and
the element is on screen. The site must read completely with JavaScript off
and with `prefers-reduced-motion: reduce`.

The header links to `/[locale]/tools`, and the tool cards on the landing page
link to `/[locale]/tools/[slug]`, as soon as those routes exist in `src/app`.

## Tools and the workspace

German pages show each tool's name, card line and the visible parts of its
brief from `src/tools/de.ts`, the styles' German names and descriptions from
`src/tools/styles.ts` and the room types' German labels from the dictionary;
the agent is always briefed in English, and the workspace sends the page's
language with every message, so that the last line of the system prompt is
"Reply in German." or "Reply in British English.". The server's own messages
in the chat (its steps, its errors, the limits) are written in that language.

`/[locale]/tools` lists every tool in `src/tools/registry.ts`; a tool with an
agent has a page with a chat workspace, a planned tool is only listed. A
tool's page is static. Its workspace (`src/components/workspace/`) asks
`GET /api/agent/status` whether the agent is connected and shows a notice
when it is not: nothing is simulated.

The agent runs only when `ANTHROPIC_API_KEY` and `FAL_KEY` are set in the
server's environment and sign-in is configured (`AGENT_MODEL` picks the
model). The keys are read on the server at request time and never reach the
browser. There is no access code any more: `POST /api/agent/<slug>` (a
server-sent event stream) and `POST /api/upload` need the session cookie of a
signed-in user whose email address is confirmed, and answer 401 as JSON
otherwise. A tool's page stays public; a signed-out visitor sees a "Sign in
to use this tool" panel where the message box would be, and is brought back
to the tool after signing in.

Two limits keep an open URL from spending money (`src/usage/limits.ts`):

- `FREE_DESIGNS_PER_MONTH` (default 3): the pictures made for one user in a
  calendar month (UTC). The next request is refused before the model is
  called.
- `DAILY_SPEND_CAP_USD` (default 20): once the recorded cost of everyone's
  use today (UTC) reaches it, the tools are paused until midnight UTC. The
  notice gives no figure.

Both are checked before the model is called and again right before every
image request, so a conversation cannot run past them. Administrators
(`ADMIN_EMAILS`) are exempt. If the usage cannot be read, everyone else is
refused with a neutral message: nothing is spent without the figures.

Every model turn is written to `usage_events` with its token counts and a cost
computed from the price table in `src/usage/prices.ts`; every picture is
written at the fixed price of a render. The table says where each price was
read and when. A model that is not in the table (for example one named in
`AGENT_MODEL`) is recorded with its tokens and no cost, the admin panel says
"price not set", and its turns do not count towards the daily cap, so add its
price before using it. After a picture is made the design is saved to the
user's history and the picture's `render` event carries the design's id.

## Page views and outbound links

`src/components/track-page-view.tsx`, mounted in the root layout, sends one
`POST /api/track` per page view with the path and, for the first page, the
referrer. The route stores the path, the referrer's host only, the country
from the `x-vercel-ip-country` header, the UTC day and a visitor hash:
SHA-256 of the IP address, the user agent and a salt derived from
`VISITOR_SALT_SECRET` and the UTC date, so it changes every day. The IP
address is never stored. Robots are ignored by user agent, requests from
other sites are refused, `/admin` and `/api` paths are not counted, and
nothing is sent at all when the browser sets Do Not Track or Global Privacy
Control. Without `VISITOR_SALT_SECRET` views are counted without a visitor
hash; without sign-in nothing is stored.

A link from a shopping list to a retailer is never the retailer's address. It
is `/go/<id>`, where the id is the server's own id of the list item
(`src/lib/go-link.ts`). `GET /go/<id>` looks the address up on the server,
records the click in `link_clicks` and redirects to it, and only if it is an
`https` URL; anything else is a 404. The links keep
`rel="sponsored nofollow noopener"`. Products of the demo catalogue have no
address and no link.

Uploaded photos and rendered pictures are stored on the image service's own
host. The browser never loads them from there: `GET /api/media?url=` fetches
them on the server and passes them through. It only fetches `https` URLs on a
subdomain of `fal.media` (`src/lib/media.ts`), does not follow redirects and
returns raster images only. A different image host needs a change to that
rule.

## Admin panel

`/[locale]/admin` is the owner's read-only panel: an overview, traffic, usage
and cost, revenue, orders and users, for a period chosen in the address
(`?range=today|7|30|90`, or `?range=custom&from=…&to=…`; days are UTC days).
Every tile shows the period beside the equal period before it.

Administrators are the confirmed addresses in `ADMIN_EMAILS`, and nothing in
the database can make anyone one. The check runs on the server three times
over: in the layout, in every page (`requireAdmin`), and again in every
query function of `src/admin/queries.ts`, which takes the session and
answers `notFound()` before it touches the data source. Anyone else, signed
in or not, gets the site's ordinary 404 page with status 404, and no data is
read. Only an administrator's account menu has an "Admin" item; the answer
of `/auth/session` carries no trace of it for anyone else.

The figures come from the `admin_daily_*` views of the database (one row per
UTC day and group), read with the service-role key and added up in
`src/admin/aggregate.ts`. Money is never mixed: revenue is shown per currency,
the cost of the tools is in US dollars and labelled so, and where the two
meet they stand side by side without a combined profit figure. A model
without a price in `src/usage/prices.ts` shows "price not set". Payments and
an affiliate network are not connected yet (`src/admin/connections.ts`), so
revenue and confirmed orders are real, empty tables with a note that says
why.

To look at the panel without a database: `ACCOUNTS_DEV_FAKE=admin npm run dev`
(or `admin-billing`, which adds sample payments and orders). The figures are
made up, marked "Sample data" on every page, and never served by a
production build.

## Legal pages

The five legal documents (privacy policy, terms of use, cookie policy,
affiliate disclosure and imprint) are written in `src/content/legal/en/` as
functions of the site configuration and rendered by
`src/components/legal-document.tsx`. The owner approved them on 1 December
2026; no lawyer has reviewed them.

The German versions in `src/content/legal/de/` translate them fact for fact
(Datenschutzerklärung, Nutzungsbedingungen, Cookie-Richtlinie, Hinweis zu
Affiliate-Links, Impressum); each opens with a note that the English text
prevails, and `german.test.tsx` checks that every German document has the
same sections, lists, tables and links as the English one. Change both
together. The German Impressum (§ 5 DDG) names the managing director
(`company.managingDirector`), which is not known yet: both languages show it
as still to be added, and `npm run check:launch` lists it until it is set.

They state what the code does today, and the tests in
`src/app/[locale]/legal/[doc]/page.test.tsx` tie some of the statements to
the code (the cookie names and lifetimes, the one day pictures are kept by
the image service). Change the text in the same commit as anything it
describes: what is collected or stored, which company receives it, a new
cookie or browser-storage key, payments, retailer links.

A new visitor sees a cookie notice once (`src/components/cookie-notice.tsx`):
one sentence, a link to the cookie policy and an "OK" button. The dismissal
is kept in local storage under `rl-cookie-notice` (`src/lib/cookie-notice.ts`),
which the cookie policy lists. The site sets only strictly necessary cookies,
so the notice asks for nothing. Its `mode` prop has a second value,
`"consent"`, for the day a cookie that needs consent is added; that mode is
not built and throws if it is used.

## Example designs

Each example design is one JSON file in `src/content/designs/data/`, named
`<slug>.json`, with its images at `public/designs/<slug>/before.jpg` and
`after.jpg`. The files are validated against the schema in
`src/content/designs/schema.ts` when the module loads. A file that breaks the
schema fails the tests and the build, and the error names the file and the
field, for example `small-living-room.json: items.0.price: must be greater than 0`.

To add a design, add the JSON file and its two images, then list the file in
`src/content/designs/files.ts`. A test fails if a file in the data directory is
not listed there or if an image is missing.

German pages show the optional German fields of a design where the file has
them: `titleDe`, `roomTypeDe` and `styleDe`, and `nameDe` on each item. A field
that is left out falls back to the English one.

Products in example designs are illustrative. Leave `retailer` and `url` as
`null` unless the file states a real retailer and a real `https://` link.

## Fonts and third-party assets

No fonts, scripts or images are loaded from third-party hosts, at build time or
at runtime. Pictures made for a visitor are shown through `/api/media`. Do not use `next/font/google`. The fonts (Manrope and Playfair
Display italic) come from `@fontsource-variable/*` packages and the animation
library is the `motion` package; both are bundled from npm.
