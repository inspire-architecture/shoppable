# Roomlinq public site

The public site of Roomlinq (roomlinq.com), an AI room-staging product with
furniture shopping lists that is still in development: landing page, example gallery with shopping lists, and legal
pages. It is a statically rendered Next.js App Router site with no database,
accounts, payments or tracking.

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
src/lib/format.ts             price and date formatting
src/app/                      routes
scripts/check-launch.ts       launch readiness check
public/designs/<slug>/        before.jpg and after.jpg for each example design
DESIGN.md                     design direction: colour tokens, type, components
```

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
at runtime. Do not use `next/font/google`.
