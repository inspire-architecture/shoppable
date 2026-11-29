# Roomlinq design direction

The site should read like a page from an interiors magazine, not like a
software landing page. Photographs of rooms carry it; type and colour stay out
of their way. Everything is left-aligned on a wide grid with a narrow "margin
column" for headings, the way a printed feature sets a headline beside its
text.

This direction was chosen from the brief and from the example photographs
(white walls, oak floors, a mustard sofa, a bottle-green armchair). It was not
derived from a survey of other websites.

What it is not: no gradients, no glass or blur effects, no drop shadows, no
emoji or decorative icons, no row of three identical icon cards, no layout
where every block is centred.

## Colour

Colours are CSS custom properties on `:root` in `src/app/globals.css`, with a
second set under `prefers-color-scheme: dark`. Components use the role names
(`bg-paper`, `text-muted`, `border-line`, …), never raw values.

| Token            | Light     | Dark      | Role                                                         |
| ---------------- | --------- | --------- | ------------------------------------------------------------ |
| `--paper`        | `#F5F0E6` | `#181510` | Page background. Set explicitly on `body`.                   |
| `--surface`      | `#FBF8F1` | `#221E17` | Raised panels: shopping list, legal banner.                  |
| `--sunken`       | `#EBE3D4` | `#110F0B` | Alternate section band; image placeholder.                   |
| `--ink`          | `#231E18` | `#EEE7D9` | Headings and body text.                                      |
| `--muted`        | `#5F574C` | `#B4AA97` | Secondary text, captions, labels.                            |
| `--line`         | `#D8CEBC` | `#3B342A` | Hairline rules and borders (decorative, 1px).                |
| `--primary`      | `#2D4A3A` | `#A9C5AF` | Buttons, links, "exact" badge. Bottle green.                 |
| `--primary-hover`| `#223A2D` | `#BDD4C2` | Hover and active state of primary.                           |
| `--on-primary`   | `#F5F0E6` | `#15120E` | Text on primary.                                             |
| `--accent`       | `#B57A1E` | `#D7A340` | Ochre. Thin rules, the slider handle, small marks only.      |
| `--accent-ink`   | `#85560F` | `#DFB25E` | Ochre dark enough for text: step numerals, figure callouts.  |
| `--band`         | `#24392E` | `#223329` | The one dark band (closing call to action).                  |
| `--on-band`      | `#F5F0E6` | `#EEE7D9` | Text on the band.                                            |
| `--on-band-muted`| `#C9D3C6` | `#B9C4B6` | Secondary text on the band.                                  |

Measured contrast: ink on paper 14.6:1, muted on paper 6.3:1 (5.6:1 on
sunken), primary on paper 8.6:1, accent-ink on paper 5.5:1; dark mode values
are all above 7:1. `--accent` is 3.2:1 on paper, so it is never used for text.

There is one action colour (green) and one accent (ochre). No status colours
are needed in this stage; the legal draft banner uses the accent rule on a
surface panel.

## Typography

Two families, both self-hosted from npm, no network requests:

- **Display:** Newsreader Variable (`@fontsource-variable/newsreader`, optical
  size axis). Headings, the wordmark, step numerals, prices in totals.
  Weight 400; 500 for small headings.
- **Body:** Instrument Sans Variable (`@fontsource-variable/instrument-sans`).
  Everything else. Weight 400; 500–600 for labels and buttons.

| Class        | Size                                       | Line height | Use                               |
| ------------ | ------------------------------------------ | ----------- | --------------------------------- |
| `.t-display` | `clamp(2.5rem, 1.55rem + 4.2vw, 4.5rem)`   | 1.04        | The `h1` of the landing page.     |
| `.t-title`   | `clamp(2.25rem, 1.6rem + 2.9vw, 3.5rem)`   | 1.06        | The `h1` of every other page.     |
| `.t-h2`      | `clamp(1.875rem, 1.45rem + 1.9vw, 2.875rem)` | 1.1       | Section headings.                 |
| `.t-h3`      | `1.375rem`                                 | 1.25        | Step titles, questions, card titles. |
| `.t-lead`    | `1.125rem` (1.1875rem from 1024px)         | 1.6         | Opening paragraph of a section.   |
| body         | `1rem`                                     | 1.65        | Running text.                     |
| `.t-small`   | `0.875rem`                                 | 1.5         | Captions, list metadata, footer.  |
| `.t-eyebrow` | `0.75rem`, 600, uppercase, 0.14em tracking | 1.3         | Section labels above headings.    |

Display sizes use negative tracking (−0.02em) and `text-wrap: balance`.
Running text is capped at about 66 characters per line (`max-w-prose-text`).
Prices use tabular lining numerals.

## Spacing and layout

- 4px base scale (Tailwind's default spacing).
- Page container: max width 1320px; gutters 16px below 640px, 32px from 640px,
  48px from 1024px. The layout is designed from 360px wide upwards and never
  scrolls horizontally.
- Vertical rhythm between sections: 72px on narrow screens, 128px from 1024px.
- From 1024px sections sit on a 12-column grid with 32px gaps. The recurring
  pattern is a heading in columns 1–4 and content in columns 6–12, leaving
  column 5 empty. Below 1024px everything stacks in one column.

## Shape and depth

- Radius: 2px on images, buttons, badges and panels. Nothing is pill-shaped
  or heavily rounded.
- No shadows. Separation comes from hairline rules (`--line`) and the tone
  step between paper, surface and sunken.

## Components

- **Primary button:** primary fill, on-primary text, 48px tall, 24px
  horizontal padding, 2px radius, weight 600. Hover: primary-hover. Focus: 2px
  outline in primary, offset 3px (all interactive elements share this focus
  style). On the dark band the button inverts (on-band fill, band text).
- **Text link:** primary colour, underlined, 1px underline offset 4px; hover
  thickens the underline. Links that lead onward end in an arrow (→).
- **Header:** wordmark in the display face on the left, three plain text links
  on the right; only "Explore" is kept below 640px. A hairline underneath.
- **Footer:** hairline on top; wordmark and affiliate note, legal links,
  operating company. Small type.
- **Photograph:** 4:3, `object-fit: cover`, 2px radius, sunken placeholder
  behind it. Captions sit underneath, left-aligned, in `.t-small` muted.
- **Before/after slider:** the furnished picture is revealed from the left; a
  1px ochre line with a round handle marks the split. "After" and "Before"
  tags sit in the top corners. A native range input covers the picture, so it
  works with pointer, touch and arrow keys. Without JavaScript the two
  pictures are stacked.
- **Design card:** picture, then title in `.t-h3`, one line of metadata and
  the total. No box around it.
- **Shopping list:** surface panel with a hairline border; one row per item
  separated by hairlines: badge, name, metadata line, price right-aligned,
  shop link. When a design uses several of an item, "× N" follows the name in
  muted text, the price is the line total and the unit price joins the
  metadata line. Total at the bottom in the display face.
- **Badge:** `.t-eyebrow` scale, 2px radius. "Exact" is primary text on a
  primary tint with a primary border; "Similar" is muted text with a line
  border.
- **Numbered steps and questions:** rows separated by hairlines, not cards.
  Step numerals are set large in the display face in accent-ink.
- **Figure callouts:** small circled letters (A, B, C) in accent-ink tie a
  paragraph to the part of the shopping list it describes.
- **Legal draft banner:** surface panel with a 3px accent rule on the left.

## Imagery

Only the example room photographs in `public/designs/<slug>/` (before and
after, 4:3). No stock photos, illustrations, icons or third-party images.
Every picture of an example design is labelled as an example where it appears.

## Motion

Almost none: colour transitions of 150ms on links and buttons, and a slight
image scale on card hover, both disabled under `prefers-reduced-motion`.
