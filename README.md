# Public site

The public marketing site for an AI room-staging product with furniture
shopping lists: landing page, example gallery with shopping lists, and legal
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
| `npm run check:launch` | Launch readiness check (script is added in a later task)  |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests and the build on
every push and pull request.

## Configuration

Everything brand- or company-specific is read from `src/config/site.ts`: the
brand name, the operating company, the supported locales and markets, and
whether the legal pages have been reviewed. The brand name is not written
anywhere else in the source.

Company details that are not known yet are `null` in that file. Leave them
`null` until the real values are available; do not fill them with placeholders.

Set `NEXT_PUBLIC_SITE_URL` to the public origin of the deployment (for example
in `.env.local`). It defaults to `http://localhost:3000`.

## Layout

```
src/config/site.ts            brand, company, locales, markets
src/i18n/                     locale helpers and UI copy (English only for now)
src/app/                      routes
public/designs/<slug>/        before.jpg and after.jpg for each example design
```

## Fonts and third-party assets

No fonts, scripts or images are loaded from third-party hosts, at build time or
at runtime. Do not use `next/font/google`.
