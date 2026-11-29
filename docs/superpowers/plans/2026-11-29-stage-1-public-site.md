# Stage 1: Public Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the public marketing site (landing page, example gallery with shopping lists, legal pages) that affiliate networks review before approving a publisher.

**Architecture:** A statically rendered Next.js App Router site under a `[locale]` route segment. Example designs are typed content files validated at load time; no database, auth, payments or image generation in this stage. Everything brand- or company-specific is read from one config file.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, Zod, Vitest + Testing Library (jsdom), npm, Node 22.

**Spec:** `docs/superpowers/specs/2026-11-29-shoppable-mvp-design.md` (Bulgarian; sections "Какво строим и защо", "Продуктът", "Архитектура и етапи" → stage 1, "Мои решения и твои въпроси").

## Global Constraints

- Working brand name is `Shoppable`. It must appear in source only in `src/config/site.ts`; every page, title and legal text reads it from there.
- Operating company: `Крафтбилд1 ООД`, Bulgaria. Address, registration number, VAT number, Latin spelling of the name and contact email are **not known yet**: they are `null` in config and render as "To be added before launch". Never invent them.
- Markets: United Kingdom (GBP) and Germany (EUR). Stage 1 ships English only (`en`); the `[locale]` segment and dictionary exist so German is added later without moving routes.
- No fonts, scripts or images loaded from third-party hosts at runtime or build time. Fonts come from `@fontsource-variable/*` npm packages.
- Outbound retailer links always carry `rel="sponsored nofollow noopener"` and `target="_blank"`. An item without a URL renders no link at all.
- Example designs are labelled as examples wherever they appear; their products are illustrative and have no retailer, price source or link claims beyond what the content file states.
- Legal pages show a "Draft, pending legal review" banner while `siteConfig.legalReviewed` is `false`.
- Amazon product images are never used anywhere.
- No analytics, cookies or tracking in this stage (so no cookie banner is needed).
- Commit after every task. Branch: `stage-1-public-site`.

## Review Focus

1. Unknown design slug (`/en/explore/nope`) → the site's 404 page, not a crash or an empty page.
2. Unknown locale (`/fr`, `/fr/explore`) → 404.
3. An item with `price: null` → shown as "See price at retailer", excluded from the total, and the total is labelled "from" when any price is missing.
4. An item with `url: null` → no anchor element, a disabled "Link coming soon" label instead.
5. A content file that violates the schema (missing image, negative price, unknown currency) → the build fails with the file name and field in the message, rather than rendering a broken page.

Each of these has its test in the task that owns the code (Tasks 2, 4, 6).

## File Structure

```
src/config/site.ts                     brand, company, locales, legalReviewed
src/i18n/locales.ts                    Locale type, isLocale()
src/i18n/dictionaries/en.ts            all UI copy
src/i18n/get-dictionary.ts             getDictionary(locale)
src/content/designs/schema.ts          Zod schema + types
src/content/designs/index.ts           getAllDesigns, getDesign, designTotal
src/content/designs/data/*.json        one file per example design
src/lib/format.ts                      formatPrice
src/components/site-header.tsx
src/components/site-footer.tsx
src/components/before-after.tsx        client component, slider
src/components/shopping-list.tsx
src/components/shop-link.tsx
src/components/design-card.tsx
src/components/legal-draft-banner.tsx
src/app/page.tsx                       redirect to /en
src/app/[locale]/layout.tsx
src/app/[locale]/page.tsx              landing
src/app/[locale]/explore/page.tsx
src/app/[locale]/explore/[slug]/page.tsx
src/app/[locale]/legal/[doc]/page.tsx  privacy | terms | affiliate-disclosure | imprint
src/app/not-found.tsx                 global 404 (root layout)
src/app/sitemap.ts, src/app/robots.ts
src/content/legal/en/*.ts              legal copy as typed sections
scripts/check-launch.ts                fails when company fields are null
public/designs/<slug>/before.jpg, after.jpg
DESIGN.md                              design direction (tokens, type, spacing)
.github/workflows/ci.yml
```

---

### Task 1: Scaffold, config and CI

**Files:** Create the Next.js app at the repository root (keep the existing `docs/` and `public/designs/`), `src/config/site.ts`, `src/i18n/*`, `vitest.config.ts`, `vitest.setup.ts`, `.github/workflows/ci.yml`, `README.md`. Test: `src/config/site.test.ts`, `src/i18n/locales.test.ts`.

**Interfaces — Produces:**

```ts
// src/config/site.ts
export const siteConfig: {
  name: string;                      // "Shoppable"
  url: string;                       // process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  defaultLocale: Locale;             // "en"
  locales: readonly Locale[];        // ["en"]
  markets: readonly { country: "GB" | "DE"; currency: "GBP" | "EUR" }[];
  legalReviewed: boolean;            // false
  company: {
    legalName: string;               // "Крафтбилд1 ООД"
    legalNameLatin: string | null;   // null
    country: string;                 // "Bulgaria"
    address: string | null;          // null
    registrationNumber: string | null; // null
    vatNumber: string | null;        // null
    contactEmail: string | null;     // null
  };
};
// src/i18n/locales.ts
export type Locale = "en";
export function isLocale(value: string): value is Locale;
// src/i18n/get-dictionary.ts
export function getDictionary(locale: Locale): Dictionary; // Dictionary = typeof en
```

- [ ] **Step 1:** Scaffold with `create-next-app` (TypeScript, App Router, Tailwind, ESLint, `src/` dir, no Turbopack-specific config, import alias `@/*`) into a temp dir and move the files in, so `docs/` and `public/designs/` survive. Add `zod`, `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `tsx`. Scripts: `dev`, `build`, `lint`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `check:launch` (`tsx scripts/check-launch.ts`).
- [ ] **Step 2:** Write failing tests: `siteConfig.name === "Shoppable"`; `siteConfig.company.legalName === "Крафтбилд1 ООД"`; `isLocale("en") === true`, `isLocale("fr") === false`; `getDictionary("en").nav.explore` is a non-empty string. Run `npm test` → FAIL.
- [ ] **Step 3:** Implement the three modules to the interfaces above. Run `npm test` → PASS.
- [ ] **Step 4:** `.github/workflows/ci.yml`: on push and pull_request, Node 22, `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- [ ] **Step 5:** `npm run lint && npm run typecheck && npm test && npm run build` → all pass. Commit `chore: scaffold Next.js app with site config and CI`.

### Task 2: Design content model and price formatting

**Files:** Create `src/content/designs/schema.ts`, `src/content/designs/index.ts`, `src/content/designs/data/*.json` (two seed files, images already in `public/designs/`), `src/lib/format.ts`. Test: `src/content/designs/index.test.ts`, `src/lib/format.test.ts`.

**Interfaces — Produces:**

```ts
export type DesignItem = {
  name: string;
  category: "sofa" | "armchair" | "table" | "lighting" | "rug" | "storage" | "decor";
  retailer: string | null;
  price: number | null;        // > 0, in the design's currency
  url: string | null;          // https only
  match: "exact" | "similar";
  widthCm: number | null;
};
export type Design = {
  slug: string;                // kebab-case, unique
  title: string;
  roomType: string;
  style: string;
  country: "GB" | "DE";
  currency: "GBP" | "EUR";
  beforeImage: string;         // "/designs/<slug>/before.jpg"
  afterImage: string;
  isExample: boolean;
  items: DesignItem[];         // at least 1
};
export function parseDesign(raw: unknown, fileName: string): Design; // throws Error("<fileName>: <field path>: <reason>")
export function getAllDesigns(): Design[];                           // sorted by slug
export function getDesign(slug: string): Design | undefined;
export function designTotal(d: Design): { amount: number; complete: boolean }; // complete=false if any price is null
export function formatPrice(amount: number, currency: "GBP" | "EUR", locale: Locale): string;
```

- [ ] **Step 1:** Failing tests: `getAllDesigns()` returns 2 designs sorted by slug; `getDesign("nope") === undefined`; `designTotal` sums only non-null prices and reports `complete: false` when one is null (Review Focus 3); `parseDesign` throws a message containing the file name and `items.0.price` for a negative price, and containing `currency` for `"USD"` (Review Focus 5); `parseDesign` rejects an `http://` URL; `formatPrice(1840, "GBP", "en") === "£1,840"`, `formatPrice(699.5, "EUR", "en") === "€699.50"`. Run → FAIL.
- [ ] **Step 2:** Implement. Data files are imported statically (no `fs` at runtime) and parsed once at module load, so an invalid file fails `next build`. `formatPrice` uses `Intl.NumberFormat(locale === "en" ? "en-GB" : locale, …)` with 0 fraction digits for whole amounts, 2 otherwise.
- [ ] **Step 3:** Seed data: `empty-flat-living-room` (GB, GBP) and `dated-apartment-refresh` (DE, EUR), both `isExample: true`, each with four items (sofa, armchair, table, lighting), `retailer: null`, `url: null`, illustrative prices, `match: "exact"`.
- [ ] **Step 4:** Run `npm test` → PASS. Commit `feat: add design content model and price formatting`.

### Task 3: Design direction, layout shell and landing page

**Files:** Create `DESIGN.md`, `src/app/globals.css` (tokens), `src/app/page.tsx`, `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`, `src/components/site-header.tsx`, `src/components/site-footer.tsx`, extend `src/i18n/dictionaries/en.ts`. Test: `src/components/site-footer.test.tsx`, `src/app/[locale]/page.test.tsx`.

**Interfaces — Consumes:** `siteConfig`, `getDictionary`, `isLocale`, `getAllDesigns`. **Produces:** `SiteHeader({ locale })`, `SiteFooter({ locale })`; `generateStaticParams()` in the locale layout returning one entry per `siteConfig.locales`.

- [ ] **Step 1:** Write `DESIGN.md` before any UI: a warm, editorial interiors look (not a generic SaaS gradient page). Decide and record colour tokens with roles for light and dark, a serif display face plus a sans body face from `@fontsource-variable/*` (verify the packages exist with `npm view` before choosing), type scale, spacing, radius, and component rules. Body background set explicitly; layout works at 360px width with 16px gutters.
- [ ] **Step 2:** Failing tests: footer renders links to all four legal docs and the text of `dictionary.footer.affiliateNote`; footer shows `siteConfig.company.legalName`; landing page renders exactly one `h1`, a link to `/en/explore`, and the "how it works" three steps from the dictionary. Run → FAIL.
- [ ] **Step 3:** Implement. Landing sections in order: hero (headline, one-paragraph promise, primary CTA "See example designs" → `/en/explore`, hero before/after from the first design), how it works (upload → real furniture → shop the list), what makes it different (exact-product labels, size check, budget total; copy must describe these as what the product does at launch, not as available today), example designs strip (cards from `getAllDesigns()`), FAQ (6 questions incl. "How do you make money?" answered with the affiliate model), closing CTA. `src/app/page.tsx` redirects to `/${siteConfig.defaultLocale}`. The root layout `src/app/layout.tsx` (from Task 1) keeps owning `<html lang>` and `<body>`; stage 1 has one locale, so `lang` is `siteConfig.defaultLocale` (when German is added this moves to per-locale root layouts). The locale layout renders header and footer and calls `notFound()` when `!isLocale(params.locale)` (Review Focus 2), which renders the global `src/app/not-found.tsx`.
- [ ] **Step 4:** `npm test && npm run build` → PASS. Commit `feat: add layout shell and landing page`.

### Task 4: Explore gallery, design page and shopping list

**Files:** Create `src/app/[locale]/explore/page.tsx`, `src/app/[locale]/explore/[slug]/page.tsx`, `src/components/design-card.tsx`, `src/components/before-after.tsx`, `src/components/shopping-list.tsx`, `src/components/shop-link.tsx`. Test: `src/components/shopping-list.test.tsx`, `src/components/shop-link.test.tsx`, `src/app/[locale]/explore/[slug]/page.test.tsx`.

**Interfaces — Consumes:** `Design`, `DesignItem`, `getAllDesigns`, `getDesign`, `designTotal`, `formatPrice`. **Produces:** `ShoppingList({ design, locale })`, `ShopLink({ item, label })`, `BeforeAfter({ before, after, alt })`, `DesignCard({ design, locale })`.

- [ ] **Step 1:** Failing tests: `ShopLink` with a URL renders an anchor with `rel="sponsored nofollow noopener"` and `target="_blank"`; with `url: null` renders no anchor and the text "Link coming soon" (Review Focus 4). `ShoppingList` shows one row per item with its `exact`/`similar` badge, shows "See price at retailer" for a null price, and renders the total prefixed with "from" when incomplete (Review Focus 3). The design page calls `notFound()` for an unknown slug (Review Focus 1) and shows an "Example design" label when `isExample`. Run → FAIL.
- [ ] **Step 2:** Implement. `BeforeAfter` is a client component: an accessible range input controls a clip on the "after" image; without JavaScript both images are visible stacked. Images use `next/image` with explicit dimensions and descriptive `alt`. The design page uses `generateStaticParams` over all designs and `generateMetadata` with the design title. Layout of the design page: render on the left, shopping list on the right on wide screens, stacked on narrow.
- [ ] **Step 3:** `npm test && npm run build` → PASS. Commit `feat: add explore gallery and shoppable design page`.

### Task 5: Legal pages and launch check

**Files:** Create `src/content/legal/en/{privacy,terms,affiliate-disclosure,imprint}.ts`, `src/app/[locale]/legal/[doc]/page.tsx`, `src/components/legal-draft-banner.tsx`, `scripts/check-launch.ts`. Test: `src/app/[locale]/legal/[doc]/page.test.tsx`, `scripts/check-launch.test.ts`.

**Interfaces — Produces:** `type LegalDoc = { title: string; updated: string; sections: { heading: string; body: string[] }[] }`; `missingLaunchFields(config): string[]` exported from `scripts/check-launch.ts`.

- [ ] **Step 1:** Failing tests: each of the four doc slugs renders its title; an unknown doc slug calls `notFound()`; the draft banner is rendered while `legalReviewed` is false; the imprint shows "To be added before launch" for each null company field and never the string "null"; `missingLaunchFields(siteConfig)` returns `["legalNameLatin","address","registrationNumber","vatNumber","contactEmail","legalReviewed"]`. Run → FAIL.
- [ ] **Step 2:** Implement. Copy is plain, short and accurate to this stage: the privacy page states that the site currently sets no cookies and collects no personal data beyond server logs kept by the host; the affiliate disclosure states that the operator earns a commission from qualifying purchases made through retailer links and that this does not change the price; terms state that example designs are illustrative and that purchases are made from the retailer, who is the seller. `check-launch` prints the missing fields and exits 1 when any are missing.
- [ ] **Step 3:** `npm test && npm run build` → PASS; `npm run check:launch` → exits 1 and lists the six fields (expected until the owner supplies them). Commit `feat: add legal pages and launch readiness check`.

### Task 6: 404, metadata, sitemap and robots

**Files:** Create `src/app/not-found.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`; modify `src/app/[locale]/layout.tsx` (metadata). Test: `src/app/sitemap.test.ts`.

- [ ] **Step 1:** Failing test: `sitemap()` contains the landing page, `/en/explore`, one URL per design and the four legal pages, all absolute and starting with `siteConfig.url`. Run → FAIL.
- [ ] **Step 2:** Implement; `robots` allows all and points to the sitemap; layout metadata sets `metadataBase`, a title template `%s · ${siteConfig.name}` and a description from the dictionary; the 404 page links back to the landing page and to Explore.
- [ ] **Step 3:** `npm run lint && npm run typecheck && npm test && npm run build` → PASS. Start the built site and check by hand: `/` redirects to `/en`; `/en/explore/nope` and `/fr` return 404; the landing page has no horizontal scroll at 360px. Commit `feat: add 404, metadata, sitemap and robots`.

### Task 7: Seed gallery content (controller, not an implementer subagent)

- [ ] Generate four more example designs (bedroom, dining room, home office, small living room) with the stage-0 pipeline (Seedream 5.5 Edit, aspect ratio set explicitly), save `before.jpg` / `after.jpg` at 1600px wide under `public/designs/<slug>/`, add their JSON files, run `npm test && npm run build`. Commit `content: add four example designs`.

### Task 8: Preview deployment (needs the owner's go-ahead)

- [ ] Create a Vercel project for this repository and a preview deployment. This is outward-facing and happens only after the owner confirms; production deploy additionally requires `npm run check:launch` to pass.
