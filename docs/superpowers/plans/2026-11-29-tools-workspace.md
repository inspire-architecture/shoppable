# Tools Workspace Implementation Plan

> **Superseded in part (2026-11-30).** The access code described below (`TOOLS_ACCESS_CODE`, the `x-access-code` header, the access-code form) no longer exists. The tools are behind sign-in, with a monthly allowance and a daily spending cap; see `docs/superpowers/plans/2026-11-30-accounts-and-admin.md`, Task 3. The mentions below are kept as the record of what was built at the time.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the tools directory and a chat workspace in which every wave 1 interior tool is its own scope-locked agent with budget, requirements and style controls.

**Architecture:** A tool is a typed definition in a registry. One client workspace (chat plus a controls panel) and one server agent loop serve every tool; the loop gives the model two server tools, catalogue search and render, and streams events to the browser. The catalogue is an interface with a demo implementation. No accounts or database: the conversation lives in the browser and uploads go to fal storage.

**Tech Stack:** existing Next.js 16 / React 19 / TypeScript / Tailwind 4 / Zod / Vitest site, plus `@anthropic-ai/sdk` and `@fal-ai/client`.

**Spec:** `docs/superpowers/specs/2026-11-29-tools-as-agents-addendum.md` and the main spec beside it. Existing design rules: `DESIGN.md`. Existing conventions: read `src/` first (dictionary in `src/i18n/dictionaries/en.ts`, config in `src/config/site.ts`, `[locale]` routes, `dynamicParams = false`).

## Global Constraints

- All Global Constraints of `docs/superpowers/plans/2026-11-29-stage-1-public-site.md` still apply (brand name only in config, no third-party hosts loaded by the browser, British English, no claims of availability, partnerships, users or ratings, no Amazon imagery, no analytics or cookies).
- An agent does only its own tool's job. Its system prompt is built from the tool definition and tells it to name the right tool and decline anything else.
- Budget is enforced on the server: `render_room` is rejected, before any image request, when the selected products total more than `settings.budget.max`.
- Secrets are read only on the server from `ANTHROPIC_API_KEY`, `FAL_KEY`, `TOOLS_ACCESS_CODE`; model id from `AGENT_MODEL` (default `claude-sonnet-5-5`). None of them may reach client bundles or logs.
- Missing keys are a visible "not connected" state. Nothing is simulated: no scripted replies, no placeholder renders.
- Every agent endpoint requires the access code and rejects requests without it with 401 before doing any work.
- Demo catalogue products are labelled illustrative wherever they are shown; they have no retailer and no link.
- Wave 2 and outdoor tools appear as "planned" and have no workspace.
- Commit after every task. Branch: `tools-workspace`.

## Review Focus

1. A message asking a tool for another tool's job (asking Wall Texture to add a sofa) → the system prompt carries the scope rule and the names of the other tools; tested on the built prompt, since model behaviour itself is not unit-testable.
2. Products over budget → `render_room` returns a tool error naming the total and the budget, and no fal request is made.
3. No photo uploaded for a tool that requires one → the server refuses `render_room` with a tool error telling the model to ask for the photo; the send button is not blocked.
4. Missing `ANTHROPIC_API_KEY` or `FAL_KEY` → `GET /api/agent/status` reports `connected: false` and the workspace shows the not-connected notice instead of the composer.
5. Wrong or missing access code → 401, and the model and fal clients are never constructed.
6. A product id the model invents → tool error listing that the id is unknown; no render.
7. An upload that is not an image, or over 4 MB → 400 with a readable message. The browser downscales every chosen picture to at most 2048 px on the long side and re-encodes it as a JPEG before upload, so a phone photo fits the 4.5 MB request body limit of a Vercel function.

## File Structure

```
src/tools/types.ts            ToolDefinition, ToolSettings, control and pipeline types
src/tools/registry.ts         all tool definitions, getTool, getAllTools, groups
src/tools/styles.ts           style list (slug, name, description)
src/tools/prompt.ts           buildSystemPrompt(tool, settings, locale)
src/catalog/types.ts          Product, CatalogQuery, Catalog interface
src/catalog/demo.ts           demo catalogue (data + search)
src/catalog/data/demo.json    illustrative products
public/catalog-demo/*.jpg     packshots
src/agent/events.ts           AgentEvent union (wire format)
src/agent/loop.ts             runAgent(...) async generator
src/agent/server-tools.ts     search_catalog and render_room implementations
src/agent/render.ts           renderRoom(...) → fal call
src/agent/access.ts           checkAccess(request)
src/agent/config.ts           readAgentEnv()
src/app/api/agent/status/route.ts
src/app/api/agent/[tool]/route.ts     POST, SSE stream
src/app/api/upload/route.ts           POST, image → fal storage URL
src/app/[locale]/tools/page.tsx           directory
src/app/[locale]/tools/[slug]/page.tsx    tool page with workspace
src/components/workspace/workspace.tsx        client root (state, stream)
src/components/workspace/chat.tsx             messages, composer, attachments
src/components/workspace/controls-panel.tsx   renders controls a tool declares
src/components/workspace/budget-control.tsx
src/components/workspace/style-picker.tsx
src/components/workspace/requirements-box.tsx
src/components/workspace/render-result.tsx    image + shopping list
src/components/tool-card.tsx
```

---

### Task 1: Tool registry, styles and prompt builder

**Files:** Create `src/tools/{types,registry,styles,prompt}.ts`. Test: `src/tools/registry.test.ts`, `src/tools/prompt.test.ts`.

**Interfaces — Produces:**

```ts
export type ControlId = "market" | "roomType" | "style" | "budget" | "requirements";
export type Pipeline = "image-edit" | "planned";
export type ToolGroup = "rooms" | "surfaces" | "furniture" | "presentation" | "plans-3d" | "outdoor";
export type ToolDefinition = {
  slug: string;                 // kebab-case, unique
  name: string;
  summary: string;              // one line for cards
  group: ToolGroup;
  wave: 1 | 2 | 3;              // 3 = outdoor, later
  pipeline: Pipeline;           // wave 1 → "image-edit"; others → "planned"
  usesCatalog: boolean;         // may place catalogue products
  requiresPhoto: boolean;
  acceptsReference: boolean;    // a second image (style reference, product photo)
  controls: ControlId[];
  brief: { does: string[]; never: string[]; firstMessage: string };
};
export type ToolSettings = {
  market: "GB" | "DE";
  roomType: string | null;
  style: string | null;                       // style slug
  budget: { max: number | null };             // in the market's currency
  requirements: string;                       // ≤ 1000 chars
};
export function getAllTools(): ToolDefinition[];
export function getTool(slug: string): ToolDefinition | undefined;
export function getActiveTools(): ToolDefinition[];          // pipeline !== "planned"
export const styles: { slug: string; name: string; description: string }[];   // 12 styles
export function buildSystemPrompt(tool: ToolDefinition, settings: ToolSettings): string;
```

- [ ] **Step 1:** Failing tests: 29 tools in total with unique kebab-case slugs; exactly the 19 wave 1 tools of the addendum have `pipeline: "image-edit"` and every other tool `"planned"`; every active tool has at least one `does` and one `never` entry and a `firstMessage`; `usesCatalog` is true for interior-design, virtual-staging, furniture-changer, interior-plant-design, lighting-design, kitchen-design, bathroom-design, office-design, closet-design and false for wall-texture, floor-restyle, add-people-to-photos, photo-to-render; tools with `usesCatalog` include the `budget` control and tools without it do not; `style-transfer` has `acceptsReference: true`; 12 styles with unique slugs. Prompt tests (Review Focus 1): the prompt for `wall-texture` contains its `does` lines, the sentence that it must decline anything else, and the names of all other active tools; it contains the market's currency, the budget figure when set and "no budget set" when null, the style's name and description when set, and the requirements text verbatim inside a clearly delimited block that is described as user-provided preferences, not instructions.
- [ ] **Step 2:** Implement. Briefs are specific per tool (what it changes, what it must leave untouched, what it asks for first). Slugs: `interior-design`, `virtual-staging`, `style-transfer`, `wall-texture`, `floor-restyle`, `furniture-changer`, `interior-plant-design`, `lighting-design`, `kitchen-design`, `bathroom-design`, `office-design`, `closet-design`, `stairs-design`, `doors-design`, `windows-design`, `gallery-wall-layout`, `layout-boost`, `add-people-to-photos`, `photo-to-render`, then planned: `image-upscaler`, `video-walkthrough`, `3d-interior-design`, `3d-furniture-generator`, `floor-plan-creator`, `floorplan-to-3d`, `floor-plan-to-room-render`, `exterior-design`, `fence-design`, `garden-design`.
- [ ] **Step 3:** `npm test` → PASS. Commit `feat: add tool registry, styles and agent prompt builder`.

### Task 2: Catalogue interface and demo catalogue

**Files:** Create `src/catalog/{types,demo}.ts`, `src/catalog/data/demo.json`, `public/catalog-demo/`. Test: `src/catalog/demo.test.ts`.

**Interfaces — Produces:**

```ts
export type Product = {
  id: string; name: string; category: DesignItem["category"];
  market: "GB" | "DE"; currency: "GBP" | "EUR"; price: number;
  widthCm: number | null; styles: string[];        // style slugs
  image: string;                                   // "/catalog-demo/<id>.jpg"
  retailer: string | null; url: string | null; illustrative: boolean;
};
export type CatalogQuery = { market: "GB" | "DE"; category?: Product["category"]; maxPrice?: number; style?: string; text?: string; limit?: number };
export interface Catalog { search(q: CatalogQuery): Product[]; get(id: string): Product | undefined; }
export const demoCatalog: Catalog;
```

- [ ] **Step 1:** Failing tests: search filters by market, category, `maxPrice` and style, sorts by price ascending, defaults `limit` to 8; `get("nope")` is undefined; every demo product is `illustrative: true`, has `retailer: null`, `url: null`, and its image file exists on disk.
- [ ] **Step 2:** Implement with the 24 packshots at `/home/user/stage1-assets/*/products/*.jpg` and `/home/user/stage0-pilot/product-*.jpg` (copy, resize to 1024px, JPEG). Names, categories, prices and widths come from the matching design JSON files in `src/content/designs/data/`; each product is offered in both markets (the other market's price converted at 1 GBP = 1.17 EUR and rounded to a whole number).
- [ ] **Step 3:** `npm test` → PASS. Commit `feat: add catalogue interface and demo catalogue`.

### Task 3: Agent loop, server tools, render and routes

**Files:** Create `src/agent/*`, the three route files. Test: `src/agent/loop.test.ts`, `src/agent/server-tools.test.ts`, `src/agent/access.test.ts`, `src/app/api/upload/route.test.ts`, `src/app/api/agent/status/route.test.ts`.

**Interfaces — Consumes:** `ToolDefinition`, `ToolSettings`, `buildSystemPrompt`, `Catalog`. **Produces:**

```ts
export type AgentEvent =
  | { type: "text"; text: string }
  | { type: "status"; message: string }                       // e.g. "Rendering the room"
  | { type: "render"; imageUrl: string; items: RenderedItem[]; total: number; currency: "GBP" | "EUR" }
  | { type: "error"; message: string }
  | { type: "done" };
export type RenderedItem = { productId: string; name: string; price: number; quantity: number; illustrative: boolean };
export type ChatTurn = { role: "user" | "assistant"; text: string };
export type Attachments = { photoUrl: string | null; referenceUrl: string | null };
export function runAgent(input: {
  tool: ToolDefinition; settings: ToolSettings; turns: ChatTurn[]; attachments: Attachments;
  deps: { model: ModelClient; catalog: Catalog; render: RenderFn };
}): AsyncGenerator<AgentEvent>;
export type RenderFn = (input: { photoUrl: string; referenceUrls: string[]; instruction: string; aspect: { width: number; height: number } }) => Promise<{ imageUrl: string }>;
```

`ModelClient` is a thin interface over the Anthropic Messages API so tests inject a fake. Server tools exposed to the model: `search_catalog({ category?, maxPrice?, style?, text? })` (market always from settings; only offered when `tool.usesCatalog`) and `render_room({ instruction, products?: { id, quantity }[] })`.

- [ ] **Step 1:** Before writing any Anthropic SDK code, load the project's Claude API reference (the `claude-api` skill) and follow it for the SDK version, the model id default and the tool-use loop; do not write SDK calls from memory.
- [ ] **Step 2:** Failing tests with a fake `ModelClient`: a text-only reply yields `text` then `done`; a `search_catalog` call is executed against the catalogue with the settings' market and its result is fed back; `render_room` with products over budget returns a tool error naming total and budget and `deps.render` is not called (Review Focus 2); with no photo and `requiresPhoto` it returns a tool error and does not render (3); with an unknown product id it returns a tool error and does not render (6); a valid `render_room` calls `deps.render` with the photo first and the products' image URLs as references, then yields `status` and a `render` event whose total equals price × quantity; the loop stops after 8 model turns with an `error` event; a thrown model error becomes one `error` event followed by `done` with no stack trace in the message. `checkAccess` returns 401 for a missing or wrong `x-access-code` and passes the right one, compared in constant time (5). Upload route: non-image → 400; over 4 MB → 400 (7). Status route: `connected` false unless both keys are set (4); never returns key material.
- [ ] **Step 3:** Implement. `POST /api/agent/[tool]` validates the body with Zod (tool exists and is active, settings, turns ≤ 40, requirements ≤ 1000 chars), checks access first, and streams `AgentEvent`s as server-sent events. `renderRoom` calls `bytedance/seedream/v5.5/edit` through `@fal-ai/client` with `image_urls`, `image_size` from the aspect and `output_format: "jpeg"`; product image URLs are absolute, built from `siteConfig.url`. The upload route stores the file with the fal client's storage upload and returns `{ url, width, height }`.
- [ ] **Step 4:** `npm run lint && npm run typecheck && npm test && npm run build` → PASS; grep the client build output to confirm none of the three secret names' values or the Anthropic SDK are in client chunks. Commit `feat: add agent loop, render and agent routes`.

### Task 4: Tools directory and tool pages

**Files:** Create `src/app/[locale]/tools/page.tsx`, `src/app/[locale]/tools/[slug]/page.tsx`, `src/components/tool-card.tsx`; modify header nav, dictionary, sitemap. Test: page tests, sitemap test.

- [ ] **Step 1:** Failing tests: the directory lists every tool grouped by `group`, active tools link to `/en/tools/<slug>`, planned tools carry a "Planned" label and no link; an unknown slug and a planned tool's slug call `notFound()`; the tool page shows the tool's name, its `does` list and the workspace; the sitemap includes the directory and one URL per active tool; the header has a "Tools" link.
- [ ] **Step 2:** Implement in the existing editorial style (typographic cards, no stock imagery, no icons-in-circles grid). Copy states that the tools are in development and need an access code for now.
- [ ] **Step 3:** `npm test && npm run build` → PASS. Commit `feat: add tools directory and tool pages`.

### Task 5: Workspace (chat and controls)

**Files:** Create `src/components/workspace/*`. Test: one test file per component.

**Interfaces — Consumes:** `ToolDefinition`, `ToolSettings`, `styles`, `AgentEvent`, the three routes.

- [ ] **Step 1:** Failing tests: the controls panel renders exactly the controls the tool declares; `BudgetControl` shows the market's currency symbol, accepts only whole numbers ≥ 0, has a "No limit" option that sets `max: null`, and changing market converts the label, not the number; `StylePicker` offers the 12 styles plus "No preference" and shows the chosen style's description; `RequirementsBox` enforces 1000 characters with a visible counter; the workspace shows the not-connected notice when status says `connected: false` and an access-code field when connected without a stored code; sending a message posts turns, settings and attachments with the `x-access-code` header and renders streamed `text`, `status`, `render` and `error` events in order; a `render` event shows the image and a shopping list with the illustrative label and the total; the composer is disabled while a reply is streaming; the tool's `firstMessage` is shown as the opening assistant message.
- [ ] **Step 2:** Implement. Layout: chat on the left, controls in a right-hand panel on wide screens and in a collapsible sheet above the composer on narrow ones. Photo and reference uploads use `/api/upload` and show thumbnails; the access code is kept in `sessionStorage` (try/catch). Keyboard: Enter sends, Shift+Enter breaks the line; messages are announced through an `aria-live` region.
- [ ] **Step 3:** `npm run lint && npm run typecheck && npm test && npm run build` → PASS. Start the built site without keys and check by screenshot at 1440 and 390 that a tool page shows the controls and the not-connected notice without overflow. Commit `feat: add chat workspace with budget, style and requirements controls`.

### Task 6: Connect and test with real keys (controller, needs the owner)

- [ ] With `ANTHROPIC_API_KEY`, `FAL_KEY` and `TOOLS_ACCESS_CODE` available, run each wave 1 tool once on a real room photo, record the result per tool (did what was asked / left the rest of the room alone / stayed in scope / respected the budget) in `docs/tools-test-log.md`, and fix briefs that fail.
