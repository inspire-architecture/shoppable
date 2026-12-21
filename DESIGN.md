# Roomlinq design direction

Light, editorial and bold. The page is warm paper with black ink; the
photographs of rooms carry most of the colour, and three flat colour pops
(orange, lilac, lime) fill a few blocks the way a magazine spread would.
Headlines are very large; the idea of a heading is set in the serif italic,
and in the hero that phrase runs in a lilac-to-orange gradient.

The direction follows two references the owner chose (an editorial podcast
site with a bento grid of photo and colour tiles and a numbered topic index,
and a creative-studio site with huge black type on cream and colour-block
photos). Only the direction is taken. No logo, copy, image or font of the
references is used.

What it is not: no dark theme for the page, no glows, no drop shadows on
text, no emoji, no stock icons or illustrations, no gradient anywhere but
the hero's emphasised phrase, no claims that the product can be used today.

This file is the contract for every page, including the tools directory and
the chat workspace. Use the tokens, type classes and `src/components/ui`
primitives below; do not introduce new colours, radii or fonts.

## Colour

Tokens are CSS custom properties on `:root` in `src/app/globals.css`. There is
one theme. Components use the role utilities (`bg-surface`, `text-muted`,
`border-line`, …), never raw values.

| Token           | Value                     | Utility              | Role                                                         |
| --------------- | ------------------------- | -------------------- | ------------------------------------------------------------ |
| `--bg`          | `#F4F1EB`                 | `bg-bg`              | Page background, warm paper. Set on `body`.                  |
| `--surface`     | `#FFFFFF`                 | `bg-surface`         | Raised surface: cards, panels, the demo frame.               |
| `--raised`      | `#EBE7DF`                 | `bg-raised`          | A surface on a surface: rows, inputs, selected chips.        |
| `--line`        | `rgb(18 18 18 / 0.10)`    | `border-line`        | Hairline: every card and panel border, dividers.             |
| `--line-strong` | `rgb(18 18 18 / 0.22)`    | `border-line-strong` | Hairline of interactive things: ghost buttons, chips, hover. |
| `--ink`         | `#121212`                 | `text-ink`           | Headings and body text. Also the fill of the primary button. |
| `--muted`       | `#54514B`                 | `text-muted`         | Secondary text: leads, descriptions, metadata.               |
| `--faint`       | `#6A675F`                 | `text-faint`         | Labels and captions, 12px and up.                            |
| `--accent`      | `#B23A0C`                 | `text-accent`        | The text accent, a burnt orange. See the rule below.         |
| `--on-ink`      | `#FFFFFF`                 | `text-on-ink`        | Text on an ink fill.                                         |
| `--scrim`       | `rgb(255 255 255 / 0.80)` | `bg-scrim`           | Translucent fill behind the pill nav and chips.              |
| `--pop-orange`  | `#FF5B23`                 | `bg-pop-orange`      | Colour pop. Fill only.                                       |
| `--pop-lilac`   | `#C9B8F8`                 | `bg-pop-lilac`       | Colour pop. Fill only.                                       |
| `--pop-lime`    | `#E3F56C`                 | `bg-pop-lime`        | Colour pop. Fill only.                                       |

Measured contrast on `--bg`: ink 16.6:1, muted 7.0:1, faint 5.0:1, accent
about 5:1. Ink on each pop passes AA. All text meets WCAG AA.

**The pops are fills, never text.** They colour a whole tile or block (the
hero bento), and the hover of the primary button turns orange with ink text.
Text on a pop is always ink. At most one tile of each pop per view.

**The accent** is used for the "Exact" badge, prices that are totals (and the
budget figure), the focus ring and the primary series of a chart in the admin
panel. It is never a section background or a button fill.

**Text over a photograph** sits inside an on-photo scope (`.on-photo`,
`.photo-shade`, `.closing`), which turns the roles back to light ink on dark
(`--ink #F6F4EF`, `--on-ink #121212`, accent `#F3A66F`) over the dark bottom
gradient or a dark translucent chip. Anything set over a picture must be
inside one of these scopes.

## Typography

Two families, self-hosted from npm; nothing is fetched from another host.

- **Sans: Manrope Variable** (`@fontsource-variable/manrope`, weights 200–800,
  Latin and Cyrillic). Everything: headlines, UI, body, prices.
- **Serif italic: Playfair Display Variable**
  (`@fontsource-variable/playfair-display`, italic only). Emphasis inside
  headings, nothing else.

**Pairing rule.** A heading is set in the sans at weight 700. At most one
phrase per heading is set in the serif italic at weight 400, with the
`Emphasis` component (`.t-em`). The phrase is the idea of the heading
("*furnished* with pieces you can buy"), never a whole heading, never body
text, labels, buttons or prices. In the dictionary the phrase is marked with
asterisks and rendered with `EmphasisText`.

| Class        | Size                                         | Weight | Line height | Tracking | Use                                   |
| ------------ | -------------------------------------------- | ------ | ----------- | -------- | ------------------------------------- |
| `.t-display` | `clamp(2.5rem, 1.1rem + 5.6vw, 5.25rem)`     | 700    | 1.02        | −0.04em  | The `h1` of the landing page; with `.hero-title` it grows to `clamp(2.75rem, …, 7rem)`. |
| `.t-title`   | `clamp(2.25rem, 1.45rem + 3.4vw, 4rem)`      | 700    | 1.05        | −0.035em | The `h1` of every other page.         |
| `.t-h2`      | `clamp(2rem, 1.35rem + 2.8vw, 3.5rem)`       | 700    | 1.06        | −0.035em | Section headings.                     |
| `.t-h3`      | `clamp(1.25rem, 1.15rem + 0.4vw, 1.5rem)`    | 650    | 1.2         | −0.02em  | Card titles, step titles, questions.  |
| `.t-lead`    | `1.0625rem` (1.1875rem from 1024px)          | 450    | 1.55        | −0.005em | Opening paragraph, in `text-muted`.   |
| body         | `1rem`                                       | 450    | 1.6         | 0        | Running text.                         |
| `.t-small`   | `0.875rem`                                   | 450    | 1.5         | 0        | Metadata, footer, captions.           |
| `.t-label`   | `0.6875rem`, uppercase                       | 600    | 1.3         | 0.2em    | Section labels, tile labels, chips.   |
| `.t-figure`  | inherits size, tabular lining numerals       | 650    | 1           | −0.02em  | Prices, totals, counters.             |

Headings use `text-wrap: balance`. Running text is capped at about 64
characters (`max-w-prose-text`). The serif italic runs slightly large
(`font-size: 1.02em`) and tight (`-0.02em`) so it sits with the sans.

## Shape

Four radii and nothing else:

| Token              | Value  | Utility           | Use                                                      |
| ------------------ | ------ | ----------------- | -------------------------------------------------------- |
| `--radius-card`    | 24px   | `rounded-card`    | Cards, tiles, the demo frame, the shopping list, panels. |
| `--radius-panel`   | 16px   | `rounded-panel`   | Things inside a card: photographs, inner panels, menus.  |
| `--radius-control` | 12px   | `rounded-control` | Small controls: thumbnails, list rows, inputs.           |
| pill               | 9999px | `rounded-full`    | Buttons, chips, the navigation, the progress rail.       |

Below 640px the card radius becomes 20px (the token changes; use the token).

Depth comes from the step bg → surface → raised and from hairlines. The only
shadow is `--shadow-float` under things that float over the page (the pill
navigation, its menu, hotspots on a photograph, the picture that floats over
a row of the style index). Bento tiles use `--r-card` (20px).

## Spacing and layout

- 4px base scale (Tailwind's spacing).
- `.container-page`: max width 1360px; gutters 16px, 32px from 640px, 40px
  from 1024px.
- `.section`: 80px of vertical padding, 120px from 1024px. Sections follow
  each other on the same background; there are no alternating bands.
- A section opens with a `SectionLabel`, then the heading, then an optional
  lead, left-aligned. Only the hero and the closing call to action are
  centred.
- Card grids use a 16px gap (24px from 1024px).
- Designed from 360px to 1920px wide; nothing scrolls horizontally.

## Components

Primitives live in `src/components/ui/` and are plain server components.

- **`PillButton`** (`.pill`): full radius, 48px tall (`size="sm"`: 40px),
  weight 600. `variant="primary"`: ink fill, `on-ink` text; hover turns to
  an orange (`--pop-orange`) fill with ink text. `variant="ghost"`: transparent, `line-strong` border, ink text; hover
  fills with `raised`. `arrow` appends an arrow that moves 2px on hover.
  Renders a link when given `href`, otherwise a button. One primary button per
  view.
- **Icon button** (the `.icon-btn` class on a `button`): a 44px round ghost
  button for arrows, the menu and play/pause. Always has an `aria-label`; a
  toggle keeps its label and reports its state with `aria-pressed`.
- **`Chip`** (`.chip`): a small pill label, 26px tall, 12px text. `tone`
  `"outline"` (default: scrim fill, `line-strong` border; used for categories
  and tool groups), `"solid"` (ink fill, `on-ink` text; used for "Example"),
  `"accent"` (accent text and border on an accent tint; only for "Exact"),
  `"quiet"` (no border, muted text; "Similar" uses outline). Chips are labels,
  not buttons. A chip that can be selected is a `button` with
  `aria-pressed` and the `.chip-select` class; the chosen one is ink.
- **`SectionLabel`** (`.t-label`): the uppercase label above a heading. Given
  several `parts` it joins them with arrows ("PHOTO → RENDER → LIST").
- **`Emphasis` / `EmphasisText`**: the serif-italic phrase; see the pairing
  rule.
- **Text link** (`.link`): ink, underlined with a `line-strong` hairline that
  turns ink on hover. Onward links end with an arrow.
- **Field** (`auth/field.tsx`, `.field`): a 14px semibold label above a 48px
  input at control radius, `raised` with a `line-strong` hairline, 16px text.
  Under it a hint in `faint`, or, when the field is wrong, the problem in ink
  at weight 600 with the alert pictogram; the input's hairline turns ink.
  There is no error colour. A link that belongs to a field ("Forgot your
  password?") sits opposite the label.
- **Notice** (`auth/notice.tsx`, `.notice`): an outlined `raised` box at
  control radius with the alert pictogram, an optional bold title and muted
  text. It carries a problem with a whole form, the "not set up" state and
  calm notes. On the page background it is `surface` at panel radius.
- **Disabled**: a control or a form that cannot be used is shown at half
  opacity and does not react to hover.

Composite parts:

- **Pill navigation** (`site-header.tsx`, `site-nav.tsx`): one floating pill,
  sticky at the top, 12px from the edge, centred, never wider than 760px
  (960px from 1024px). It holds the wordmark, the links, the "In
  development" status, the EN / DE language switch and the account control.
  Fill is
  `--scrim` with `backdrop-filter: blur(18px)`; where backdrop filters are
  not supported the fill is solid `--surface`. Below 1024px the pill holds the
  wordmark, a menu button, the language switch (from 768px) and the account
  control; the links open in a panel underneath (16px radius, solid
  `--surface`, because it lies over text), and below 768px the language
  switch is at the end of that panel. Without JavaScript the links are shown
  inside the bar. Links are
  14px, muted, ink on hover, with a `raised` pill behind the hovered link.
  The "Tools" link is rendered only when the route `/[locale]/tools` exists
  (`src/lib/routes.ts`).
- **Account control** (`auth/account-menu.tsx`, `.account`): the last thing
  in the pill, in a landmark of its own. Signed out it is a 40px outlined
  pill, "Sign in"; that is also the server markup and the page without
  JavaScript. Signed in it is a 40px round `raised` button with the user's
  initial, which opens a menu under the pill (panel radius, solid `surface`,
  the float shadow): the user's name in muted text over a hairline, then
  Account, My designs and Sign out as rows styled like the navigation links.
  An administrator has one more row, Admin, before Sign out; nobody else is
  shown any trace of it.
  The menu follows the menu-button pattern: arrow keys, Home and End move,
  Escape closes and returns focus.
- **Card** (`.card`): `surface` fill, `line` border, card radius, 24px padding
  (32px from 1024px). Interactive cards lighten their border to `line-strong`
  on hover; nothing moves except a photograph inside, which scales to 1.04.
- **Photo tile**: a photograph that fills a card-radius tile, with
  `.photo-shade` at the bottom and, over it, a label, a title with one
  emphasised phrase and an arrow link.
- **Design card**: photo tile, 4:3; "Example" chip top left; title, metadata
  and total over the shade.
- **Shopping list**: a card; rows separated by hairlines; each row has the
  Exact/Similar chip, category, name, details and the line price; the total
  is set in `.t-figure` in accent.
- **Before/after slider**: panel radius inside a card frame; the split line
  and knob are ink; "Before"/"After" are outline chips.
- **Product demo** (`src/components/demo/`): a card-radius frame that looks
  like the workspace: a top bar, the photograph on the left and a side panel
  on the right, with a four-segment progress rail and a play/pause button
  underneath. It always carries a solid "Example" chip.
- **Tool card** (`.tool-card`, in the tool row): 280 by 232px surface card with
  the tool's group as an outline chip, its number, name and one-line summary.
  It becomes a link when the tool pages exist.
- **Directory card** (`tool-card.tsx`, `.dir-card`, in the tools directory):
  typographic, no picture. Its number, the tool's name as an `h3`, the
  one-line summary and, at the foot under a hairline, the controls the tool
  offers. A tool with an agent is a surface card and a link, with an arrow
  that turns ink on hover. A planned tool has no fill, a dashed
  `line-strong` outline, muted text and a "Planned" chip, and is not a link.
- **Workspace** (`src/components/workspace/`, `.ws`): the real thing the
  product demo is a picture of. A card-radius surface frame with a bar (the
  mark, the tool's name, whether the agent is connected) and three
  panel-radius boxes on the page colour: the conversation, the message area
  and the brief. From 1024px the brief is a 376px column on the right, always
  in view; below that it is a sheet opened from the message area. While the
  agent can be used the frame is as tall as the screen allows under the
  navigation, the conversation scrolls inside its box and the message box
  stays in view. Until then a notice comes first, above the conversation:
  that the agent is not connected, a "Sign in to use this tool" panel (a
  semibold line, muted text, a primary "Sign in" pill and a ghost "Create an
  account" pill), or what stops new designs for now (the month's free
  designs used up, with the thin ink meter of the account page, full; or the
  tools paused for the day). Nothing in these notices is coloured. For a
  signed-in user the bar ends with the free designs that are left, the
  figure in ink and the rest muted.
  - *Messages*: the agent's are `raised` bubbles on the left, the user's are
    outlined `surface` bubbles on the right; 15px text, the author above in
    `faint`. A step ("Rendering the room") is a small outlined pill with a
    pulsing dot while it runs and a tick afterwards. An error is an outlined
    bubble on the agent's side with a ghost "Try again" pill.
  - *Render result*: the picture at panel radius in the photo's proportions,
    "Before" / "After" as chips that can be chosen (`.chip-select`) over its
    top left corner, and beside it (below it when narrow) the shopping list as
    a small surface card: packshot, name, an outline "Illustrative" chip, line
    price, and the total in `.t-figure` in accent. Under the picture, a text
    link with a tick says "Saved to My designs" once the design is kept.
  - *Brief controls*: 12px muted labels with the current value on the right.
    Market is a two-segment pill whose chosen segment is ink. It starts in
    the market of the visitor's country (`/api/region`), else the page
    language's; a market the visitor picks is never overridden. A visitor
    from a country with no market of its own sees a muted hint under it
    that the shops may not deliver there. Style is a list
    in a `surface` box, one row per style with its name and a one-line
    description; the chosen row is `raised` and shows the description in
    full. Budget is the figure in accent, a slider with an ink fill and thumb,
    a field with the currency sign for an exact amount and a "No limit"
    switch. Inputs are `surface` with a `line-strong` hairline at control
    radius.
  - *Message area*: the pictures (a dashed "add" button, or a thumbnail with
    progress, state and a remove button), the brief in one line
    ("UK · Living room · Japandi · up to £2,000"), and the message box with a
    round ink send button inside it. An empty conversation holds a dashed drop
    target for the room photo.
- **Sign-in pages** (`auth/auth-shell.tsx`): left-aligned like every other
  page. The label, the `h1` with one emphasised phrase and a lead on the
  left; on the right, from 1024px, a card with the form (under the heading
  when narrow). The card holds a ghost "Continue with Google" pill, a
  hairline divider with a label, the fields and one primary pill, all full
  width. Under the text on wide screens: three ticked lines saying what an
  account holds, and an example render as a photo tile with its "Example"
  chip. Once a form is sent, a confirmation replaces it in the card: a round
  outlined pictogram, an `h2` and muted text. The Google button is text only,
  because the site shows no third-party logos.
- **Account pages** (`components/account/`): the label, an `h1` with one
  emphasised phrase and a lead, then a row of three outlined pills (Overview,
  My designs, Settings) over a hairline, the current one in ink
  (`.account-tab`). The overview has two cards on the left (the month's
  designs as a large `.t-figure` over a thin ink meter on a `raised` track;
  the profile as a definition list) and the latest designs on the right.
  - *History card* (`history-card.tsx`): a photo tile like the design card,
    4:3, with the title, the tool and the date over the shade and the total
    in accent. A design whose pictures were not kept is a hatched `surface`
    tile with an outline chip that says so.
  - *Empty state* (`.empty`): a dashed `line-strong` outline at card radius,
    like a planned tool, with a heading, a line of muted text and the way on.
  - *A design*: the layout of an example design's page (breadcrumb, `h1`,
    facts on the right, before/after beside the shopping list) without the
    "Example" chip. Illustrative products carry an outline "Illustrative"
    chip in place of Exact or Similar and have no link.
  - *Settings*: the profile form in a card (a field, and the market as a
    two-segment pill whose chosen segment is ink, `.segments`), a card with
    the sign-in details, and "Delete the account" in a dashed outline with a
    field to type the email address and a ghost button. Nothing is red.
  - *Deleting a design*: a quiet ghost pill that opens a notice with the
    question and a second ghost pill that really deletes.
- **Admin panel** (`components/admin/`, `styles/admin.css`): for the owner
  only; everyone else gets the 404 page. It is built like the account pages:
  the label (with a solid "Sample data" chip when the figures are the
  development fake's), an `h1` with one emphasised phrase and a lead, then
  the six sections as the row of outlined pills (`.account-tab`).
  - *Period*: a `raised` pill of four segments (Today, 7, 30, 90 days), the
    chosen one in ink, and beside it two date fields and a ghost "Show" pill
    for a custom period. Under them one line says which days are shown and
    which they are compared with. The period lives in the address.
  - *Stat tile* (`stat-tile.tsx`, `.admin-tile`): a card with a label, the
    figure in `.t-figure` in ink, the change against the period before in
    words ("Up 12%"), the earlier figure in `faint`, and an optional note at
    the foot. Amounts in several currencies are one line each, never a sum.
    Nothing is green or red.
  - *Bar chart* (`bar-chart.tsx`, `.admin-chart`): plain SVG in a card, one
    bar per UTC day. The primary series is the accent; a second series
    stands behind it, wider, in `line-strong`. Three hairline grid lines,
    axis figures in `faint` at 11px, a legend of two small squares. No
    animation, no script. Under it a text link opens the same figures as a
    real table; a period with nothing to draw is a dashed box that says so.
  - *Data table* (`data-table.tsx`, `.admin-table`): hairline rows, 12px
    `faint` headers that sort when pressed (a small arrow marks the order,
    `aria-sort` says it), figures right-aligned in tabular numerals, the
    row's name as its header. A share is a 2px ink bar under the name. A
    value that is not known is written out in `muted` ("price not set",
    "Not known"), never shown as 0. On a narrow screen a table scrolls
    sideways inside its card.
  - *Money side by side* (`.admin-sides`): revenue in its own currencies on
    the left, the cost of the tools in US dollars on the right, a hairline
    between them, and a sentence saying that they are not converted or
    netted.
  - *Not connected*: where payments or the affiliate network are not
    connected, a plain Notice says so above the figures, and an empty table
    is one muted sentence, not a row of zeros.
- **Legal pages** (`legal-document.tsx`, `styles/legal.css`): the label, the
  `h1` and a quiet "Last updated" line on the left, with the five documents
  as small links under a hairline from 1024px; the text on the right in one
  card, its sections divided by hairlines, each with an `h3`-sized heading.
  A long document opens with "On this page": an outlined panel, without a
  fill, that lists the sections in two columns. Running text is muted and
  keeps the 64-character measure. A list is marked with short hairline
  dashes. Company details are a definition list between hairlines, the label
  in `faint` and the value in ink. A table has `faint` 12px column names,
  hairline rows and the row's name in ink at weight 600; below 768px every
  row becomes a `raised` box at control radius with each value under its
  column's name, so nothing scrolls sideways. Links are text links. Nothing
  is coloured.
- **Cookie notice** (`cookie-notice.tsx`, `styles/cookie-notice.css`): shown
  once to a new visitor. A `surface` box at panel radius with a hairline and
  the float shadow, never wider than 640px, centred 16px above the foot of
  the screen: one sentence in muted 14px text, a text link to the cookie
  policy and a small ghost "OK" pill. It is not a dialog: it blocks nothing,
  takes no focus, comes last in the tab order and is announced politely. It
  enters with the Reveal (fade and 12px rise) and floats, so nothing shifts.
  On a tool's page, where the message box sits at the foot of the screen, it
  lies in the page after the footer instead, without the shadow. It never
  appears in the admin panel. There are no "accept" and "reject" buttons,
  because the site sets nothing optional; a consent mode with categories is
  a prop that is not built yet.
- **Hero** (`landing/hero.tsx`): left-aligned. A chip with an orange dot,
  then the `h1` at hero size with its emphasised phrase in the gradient
  (`#7A55E6` → `#E4481A`, `.hero-title .t-em`), and on the right from 1024px
  the lead and two pills. Under it the **bento** (`.hero-bento`): six tiles,
  2 columns below 640px, 4 to 1024px, then 6 columns in two rows. The large
  tile is the hero render with its "made with AI, not a real room" note; a
  lilac tile counts the example rooms; two photo tiles link to example
  designs, each with its style as a dark chip; an orange tile with an eye
  says every piece will be labelled exact or similar; an ink tile with
  orange and lilac rings says the budget comes first. Tile copy is in the
  future tense. The product demo follows below the bento.
- **Style index** (`landing/style-index.tsx`): the example designs as a
  numbered list, one row per design: a `NN/` pill, the style name very large
  in `faint` (ink on hover, sliding 16px right), and the room type and number
  of pieces on the right. From 1024px the design's picture floats over the
  row while it is hovered or focused, tilted −4°, with the float shadow; the
  picture is decorative (`alt=""`). Rows are links to the design.
- **Scroll story** (`landing/scroll-story.tsx`): an ordered list; text on the
  left, a sticky 4:3 stage on the right whose picture is that of the step in
  the middle of the screen. Stacked cards below 1024px.
- **Feature tile** (`.tile`): a card with an inset `bg` stage for a looping
  illustration (`PlayInView`) above a label, an `h3` and a paragraph.
- **Footer**: hairline on top, the wordmark large, three columns of small
  links, the affiliate note and the operating company.

## Motion

Motion explains; it does not decorate. Rules (they are also the Global
Constraints of the redesign plan):

1. **Motion never hides content.** Every animated section is complete and
   readable with JavaScript off and with `prefers-reduced-motion: reduce`. In
   both cases it shows its final state: no autoplay, no loops, no parallax.
   Server-rendered markup is always the final state; animation starts from
   the client after hydration.
2. **Transform and opacity only.** No animated width, height, top, left,
   margin or filter. Wipes are done with a pair of counter-translating
   elements, bars with `scaleX`.
3. **Nothing shifts layout.** Animated parts have reserved space.
4. **Loops pause off-screen** (IntersectionObserver) and when the tab is
   hidden, and every loop has a visible pause control that is reachable by
   keyboard. A carousel also pauses on hover and focus.
5. **The page does not wait for motion.** Text and calls to action are in the
   HTML and paint first; animated demos start only once they are in view.

Vocabulary:

| Name      | What                                                                 | Timing                                   |
| --------- | -------------------------------------------------------------------- | ---------------------------------------- |
| Reveal    | Section entrance: fade and 12px rise, once (`motion/reveal.tsx`).    | 600ms, `--ease-out`                      |
| Step      | A change inside the demo or the scroll story.                        | 500–900ms, `--ease-out`                  |
| Wipe      | The render replacing the photo, left to right, behind a light sweep. | 1400ms, `--ease-in-out`                  |
| Count     | A figure counting up (`motion/count-up.tsx`).                        | 900–1400ms, ease-out                     |
| Marquee   | The tool row drifting left.                                          | about 28px per second, linear            |
| Hover     | Border, fill and colour changes; photo scale 1.04; tilt of ≤ 4°.    | 200ms (photo 700ms)                      |

`--ease-out` is `cubic-bezier(0.22, 1, 0.36, 1)`; `--ease-in-out` is
`cubic-bezier(0.65, 0, 0.35, 1)`. Helpers in `src/components/motion/`:
`Reveal`, `CountUp`, `TiltCard`, `PlayInView` (sets `data-play` on a CSS loop
only while it is on screen), `usePrefersReducedMotion` (true on the server,
so server markup is the still), `useInView` and `usePageVisible`. Component
styles live in `src/styles/*.css` and are imported into the `components`
layer by `globals.css`. Under reduced motion the global rule
in `globals.css` also collapses any remaining CSS transition or animation.

## Imagery

Only this repository's own pictures: the example rooms in
`public/designs/<slug>/` (before and after, 4:3) and the illustrative product
packshots in `public/catalog-demo/`. No stock photography, no illustrations,
no third-party logos. Small pictograms (arrows, tick, play/pause, the
wordmark) are inline SVG drawn for this site, 1.5px stroke. Diagrams that
explain something (a ruler against a wall, a budget meter) are built in HTML
and CSS from the tokens, with real figures from an example design.

Every picture of an example design carries the word "Example" where it
appears, and demo products are called illustrative.

## Copy

British English, plain and specific; German pages in plain German that
addresses the reader as "Sie", with German quotation marks („…“), a
non-breaking space before units and the euro sign, and the same rules as the
English. Long German compounds are hyphenated (`hyphens: auto` under
`:lang(de)`). The product is in development: copy says
"will", never "can" or "now", for anything the tool does. No retailer names,
partnerships, user numbers, ratings or testimonials. No exclamation marks.
