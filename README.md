# Roomlinq public site

The public site of Roomlinq (roomlinq.com), an AI room-staging product with
furniture shopping lists that is still in development: landing page, example gallery with shopping lists, tool pages,
accounts and legal pages. It is a Next.js App Router site. The public pages
are prerendered; accounts (sign-in with Google or email, a profile and a
history of designs) use a Supabase project, described in `supabase/README.md`.
Without its variables the site still builds and runs, and the account pages
say that sign-in is not set up. There are no payments and no tracking.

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
| `npm run check:launch` | Launch readiness check; exits 1 while company details are missing, legal pages are unreviewed or `NEXT_PUBLIC_SITE_URL` points at localhost |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests and the build on
every push and pull request.

## Configuration

Everything brand- or company-specific is read from `src/config/site.ts`: the
brand name, the operating company, the supported locales and markets, and
whether the legal pages have been reviewed. The brand name is not written
anywhere else in the source.

Company details that are not known yet are `null` in that file. Leave them
`null` until the real values are available; do not fill them with placeholders.

The site URL defaults to `https://roomlinq.com` in a production build and to
`http://localhost:3000` otherwise. Set `NEXT_PUBLIC_SITE_URL` (for example in
`.env.local`) to use another origin, such as a preview deployment. Trailing
slashes are removed, and a value that is not an `http://` or `https://` URL
fails the build.

## Layout

```
src/config/site.ts            brand, company, locales, markets
src/i18n/                     locale helpers and UI copy (English only for now)
src/content/designs/          example designs: schema, loader and JSON data
src/content/legal/            legal pages as typed sections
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

`/[locale]/tools` lists every tool in `src/tools/registry.ts`; a tool with an
agent has a page with a chat workspace, a planned tool is only listed. A
tool's page is static. Its workspace (`src/components/workspace/`) asks
`GET /api/agent/status` whether the agent is connected and shows a notice
when it is not: nothing is simulated.

The agent runs only when `ANTHROPIC_API_KEY`, `FAL_KEY` and
`TOOLS_ACCESS_CODE` are set in the server's environment (`AGENT_MODEL` picks
the model). They are read on the server at request time and never reach the
browser. The visitor types the access code into the workspace, which keeps it
in session storage and sends it as the `x-access-code` header to
`POST /api/agent/<slug>` (a server-sent event stream) and `POST /api/upload`.

Uploaded photos and rendered pictures are stored on the image service's own
host. The browser never loads them from there: `GET /api/media?url=` fetches
them on the server and passes them through. It only fetches `https` URLs on a
subdomain of `fal.media` (`src/lib/media.ts`), does not follow redirects and
returns raster images only. A different image host needs a change to that
rule.

## Example designs

Each example design is one JSON file in `src/content/designs/data/`, named
`<slug>.json`, with its images at `public/designs/<slug>/before.jpg` and
`after.jpg`. The files are validated against the schema in
`src/content/designs/schema.ts` when the module loads. A file that breaks the
schema fails the tests and the build, and the error names the file and the
field, for example `small-living-room.json: items.0.price: must be greater than 0`.

To add a design, add the JSON file and its two images, then list the file in
`src/content/designs/index.ts`. A test fails if a file in the data directory is
not listed there or if an image is missing.

Products in example designs are illustrative. Leave `retailer` and `url` as
`null` unless the file states a real retailer and a real `https://` link.

## Fonts and third-party assets

No fonts, scripts or images are loaded from third-party hosts, at build time or
at runtime. Pictures made for a visitor are shown through `/api/media`. Do not use `next/font/google`. The fonts (Manrope and Playfair
Display italic) come from `@fontsource-variable/*` packages and the animation
library is the `motion` package; both are bundled from npm.
