# Rebrand, Redesign and Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rename the product to Roomlinq, restyle the whole site after the owner's reference (narva.ai), and add animated presentations that explain the idea and how the product is used.

**Architecture:** Same Next.js site. A new `DESIGN.md` and token set replace the warm editorial look with a dark, cinematic one. Explanations are animated in code (DOM + CSS + the `motion` library) from the site's own example designs, not from video files, so they stay sharp, small, translatable and honest about being examples.

**Tech Stack:** existing stack plus `motion` and two `@fontsource-variable/*` fonts.

**Spec:** owner's direction of 2026-11-29: brand is roomlinq.com; "use narva.ai as the reference for style and graphics; add animated presentations and effects that present the idea and how you work with our site". Reference captures: `/tmp/claude-0/-home-user/d91b2c22-da2b-5def-8638-b7014e3f3017/scratchpad/narva/shots/frame-00.png … frame-03.png` (look at them with the Read tool).

## What the reference looks like (observed 2026-11-29)

- Page background `#101010`; text `#F8FAFC`; secondary text slate `#94A3B8`; borders and panels are white at 5–25% opacity; no coloured accent beyond photography.
- Headlines mix a heavy geometric sans with an *italic serif* for the emphasised words ("The All in One *AI Suite*"). Small labels are uppercase with wide letter-spacing ("SITE PLAN → FILM").
- A floating, centred, pill-shaped navigation bar with translucent dark fill and a hairline border; pill buttons (full radius); cards with 24px radius.
- The hero is a large rounded frame holding an animated demo of the product. Below it: tall image/film tiles with a label, a mixed sans/serif title and an arrow link; then a horizontally moving carousel of tool cards with category chips and "New" badges and round arrow buttons.

Take the direction, not the assets: no reference logos, text, images, videos or the commercial font (GT Walsheim) are used.

## Global Constraints

- All Global Constraints of the two earlier plans still apply (brand name only in `src/config/site.ts`; nothing loaded from third-party hosts; British English; no claims of availability, partnerships, users or ratings; examples labelled; no analytics or cookies).
- Brand name `Roomlinq`. Production site URL `https://roomlinq.com`.
- Fonts: a geometric sans with Cyrillic support for UI and headlines and Playfair Display italic for emphasis, both from `@fontsource-variable/*` (verify each package with `npm view` first).
- Motion never hides content: every animated section is complete and readable with JavaScript off and with `prefers-reduced-motion: reduce` (then it shows its final state, no autoplay, no parallax).
- Animations use transform and opacity only, pause when off-screen, and do not shift layout.
- Text contrast is at least WCAG AA on the dark background; focus rings are visible.
- Works from 360px to 1920px without horizontal scroll.
- Commit after every task. Branch: `tools-workspace`.

## Review Focus

1. `prefers-reduced-motion: reduce` → the hero demo and the scroll story render their final frames statically; nothing loops.
2. JavaScript disabled → every section's text, images and the shopping list are in the HTML and visible.
3. A design with a long title or a seven-piece list → the hero demo and cards do not overflow at 360px.
4. Keyboard only → the pill navigation, carousel arrows and demo controls are reachable and operable; the carousel can be paused.
5. Slow device → the hero's text and call to action paint before any animation starts (the demo is not on the critical path).

---

### Task 1: Rebrand and site URL

**Files:** Modify `src/config/site.ts`, `src/config/site.test.ts`, `scripts/check-launch.ts` and its test, `package.json` (name `roomlinq-site`), `README.md`, `DESIGN.md` title.

- [ ] **Step 1:** Change the tests first: `siteConfig.name === "Roomlinq"`; `resolveSiteUrl(undefined)` is `"https://roomlinq.com"` when `NODE_ENV === "production"` and `"http://localhost:3000"` otherwise; `missingLaunchFields` no longer lists `siteUrl` for the production default. Run → FAIL.
- [ ] **Step 2:** Implement. Grep the repository for the old working name in source, copy and metadata; the only remaining occurrences may be the repository name in docs and git URLs.
- [ ] **Step 3:** `npm run lint && npm run typecheck && npm test && npm run build` → PASS. Commit `feat: rename the product to Roomlinq`.

### Task 2: Design system in the new direction

**Files:** Rewrite `DESIGN.md` and the tokens in `src/app/globals.css`; modify `src/app/layout.tsx` (fonts), `src/components/site-header.tsx`, `src/components/site-footer.tsx`; create `src/components/ui/{pill-button,chip,section-label,emphasis}.tsx`.

- [ ] **Step 1:** Write `DESIGN.md` first: dark-first tokens with roles (background, raised surface, hairline, text, muted text, one restrained warm accent used only for the "exact" badge, prices and focus), type scale with the sans/italic-serif pairing rule (at most one italic phrase per heading), radii (pill, 24, 16, 12), spacing, the motion rules from Global Constraints, and component rules for pill nav, cards, chips, labels.
- [ ] **Step 2:** Failing tests: the header renders a navigation landmark with links to Explore, Tools (if the route exists, otherwise omit), How it works and Questions; `Emphasis` renders its children in an element with the serif-italic class; the footer still passes its existing tests.
- [ ] **Step 3:** Implement the tokens, fonts and the floating pill header (centred pill on wide screens, a compact bar with a menu button on narrow ones; translucent fill with backdrop blur and a solid fallback). Restyle the footer. The site is dark by default; do not ship a light theme.
- [ ] **Step 4:** `npm test && npm run build` → PASS. Commit `feat: adopt the dark design system and pill navigation`.

### Task 3: Animated product demo for the hero

**Files:** Create `src/components/demo/product-demo.tsx` (client), `src/components/demo/demo-script.ts`, `src/components/demo/use-demo-timeline.ts`. Test: `src/components/demo/demo-script.test.ts`, `src/components/demo/product-demo.test.tsx`.

**Interfaces — Produces:**

```ts
export type DemoStep = "upload" | "brief" | "render" | "shop";
export type DemoFrame = { step: DemoStep; at: number; duration: number };   // ms from loop start
export function buildDemoScript(design: Design): { frames: DemoFrame[]; loopMs: number };
export function ProductDemo(props: { design: Design; locale: Locale; labels: Dictionary["demo"] }): JSX.Element;
```

- [ ] **Step 1:** Failing tests: the script has the four steps in order with no gaps and `loopMs` equal to the last frame's end; with reduced motion the component renders the "shop" final state and no timers are started (Review Focus 1); server-rendered markup contains the design's after image, every item name and the total (Review Focus 2); the pause/play button toggles `aria-pressed` and stops the timeline; the demo carries a visible "Example" label.
- [ ] **Step 2:** Implement one looping scene inside a large rounded frame that looks like the product's workspace, driven by one timeline: (1) **Upload**: the room's *before* photo slides into the frame with an "uploaded" tick; (2) **Brief**: on the side panel a style chip becomes selected, the budget control animates to a figure just above the design's total, and a line of requirements types itself; a chat bubble appears; (3) **Render**: a scanning light sweeps across the photo and the *after* image wipes in; (4) **Shop**: hotspots appear on the picture one by one while the matching list rows slide in with their "exact" / "similar" badge and price, the total counts up, and the "buy" control pulses once. A four-segment progress rail under the frame shows the step and lets the viewer jump to it. Uses the real design data passed in; no fake retailers.
- [ ] **Step 3:** `npm test` → PASS. Commit `feat: add the animated product demo`.

### Task 4: Landing page with the scroll story and effects

**Files:** Rewrite `src/app/[locale]/page.tsx`; create `src/components/landing/{hero,scroll-story,feature-tiles,tool-marquee,faq,closing-cta}.tsx`, `src/components/motion/{reveal,count-up,tilt-card}.tsx`; extend the dictionary. Update the landing page tests.

- [ ] **Step 1:** Failing tests: exactly one `h1`; the hero contains the call to action and the `ProductDemo`; the scroll story renders its four steps as an ordered list with headings (so it reads correctly without JavaScript); the tool marquee lists every active tool when the tools registry exists and is skipped otherwise, and has a pause button; `Reveal` renders its children visible when reduced motion is on.
- [ ] **Step 2:** Implement, top to bottom: **Hero** (label, headline with one italic-serif phrase, one-sentence promise that says the product is in development, primary pill CTA to Explore, the product demo in the big frame). **Scroll story "How it works"**: a sticky stage on wide screens whose picture changes as the four steps scroll past (photo → brief with style, budget and requirements → render → shopping list); stacked cards on narrow screens. **Feature tiles**: three tall tiles, each with a small looping illustration built in code — *exact or similar* (a badge flipping between the two with a matching product thumb), *does it fit* (a ruler measuring a sofa against a wall and ticking), *stays in budget* (a meter filling to just under the limit while prices add up). **Tool marquee**: a slowly moving row of tool cards with group chips, pausing on hover, focus and via its button. **Example designs**: restyled cards with image zoom on hover. **FAQ** and **closing CTA** restyled. Section entrances use `Reveal` (fade and 12px rise, once).
- [ ] **Step 3:** `npm run lint && npm run typecheck && npm test && npm run build` → PASS. Commit `feat: rebuild the landing page with animated explanations`.

### Task 5: Restyle the remaining pages and verify visually

**Files:** Modify explore, design, legal and 404 pages and their components (`design-card`, `before-after`, `shopping-list`, `shop-link`, `legal-draft-banner`).

- [ ] **Step 1:** Restyle to the new tokens without changing behaviour; all existing tests keep passing (update only class-name or copy assertions that the redesign legitimately changes).
- [ ] **Step 2:** Build, start, and with the preinstalled Playwright take full-page screenshots of `/en`, `/en/explore`, one design page, one legal page and a 404 at 1440 and 390; additionally capture the hero demo at four moments of its loop, the landing page with `reducedMotion: 'reduce'`, and with JavaScript disabled. Look at every image with the Read tool and fix what is wrong (overflow, unreadable contrast, cramped sections, a demo that looks broken mid-loop). Confirm Review Focus 3, 4 and 5 by hand in the browser session.
- [ ] **Step 3:** `npm run lint && npm run typecheck && npm test && npm run build` → PASS. Commit `feat: restyle gallery, design, legal and 404 pages`.
