---
name: Tracelings
description: Free printable worksheets made with your child's name, and a personalized homeschool program.
colors:
  paper: "#fbf8f2"
  table: "#f1e8d8"
  table-light: "#f7f0e3"
  table-dark: "#ebdfca"
  sheet: "#fffefb"
  sheet-edge: "#e3dccd"
  ink: "#1e2a44"
  body-ink: "#2c3954"
  muted: "#556074"
  quiet: "#6b7488"
  hairline: "#dce3ee"
  field-edge: "#7f889b"
  rule: "#5b86d9"
  mid: "#e46a72"
  pencil: "#f2c14e"
  pencil-dark: "#d9a52f"
  leaf: "#1f7a50"
  link: "#2f5fc4"
  alert: "#b4232c"
  wash: "#eef2f8"
  sky: "#eef4ff"
  badge: "#fff4d6"
  badge-ink: "#7a5a00"
  paid-wash: "#fff8e3"
  paid-ink: "#6b4e00"
  free-wash: "#f3fbf6"
  footer-ink: "#d7deea"
typography:
  display:
    fontFamily: "Andika, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1.8
  display-phone:
    fontFamily: "Andika, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.8
  section:
    fontFamily: "Andika, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "Andika, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.35
  body:
    fontFamily: "Andika, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.075rem"
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "Andika, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.4
rounded:
  sheet: "4px"
  frame: "6px"
  control: "10px"
  card: "12px"
  panel: "20px"
  pill: "9999px"
spacing:
  gutter-phone: "16px"
  gutter: "24px"
  container: "72rem"
  section: "64px"
  section-lg: "96px"
components:
  button-primary:
    backgroundColor: "{colors.pencil}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "12px 20px"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  sheet:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.sheet}"
  table-band:
    backgroundColor: "{colors.table}"
  tab-free:
    backgroundColor: "{colors.free-wash}"
    textColor: "{colors.leaf}"
  tab-paid:
    backgroundColor: "{colors.paid-wash}"
    textColor: "{colors.paid-ink}"
---

# Design System: Tracelings

Direction, page compositions and signature moments: [`docs/design.md`](docs/design.md). Tokens live in `src/styles/global.css` (`@theme`); this file mirrors them. Use the token utilities (`bg-paper`, `text-muted`, `shadow-sheet`), never a hex in a class (`text-[#...]`).

## Overview

**Creative North Star: "Real sheets on the kitchen table."**

Wherever a parent decides something, they see the actual printed pages, with their child's name on them, lying on a warm table. The page is the product; the site is the table it sits on. Headlines sit on handwriting lines (blue top and base line, dashed red midline), the same lines a child traces on.

**Key characteristics:**
- One typeface, Andika, made for beginning readers, so the site reads like the sheets.
- Warm paper page, a darker table band behind real sheets, near-white sheets with a soft long shadow.
- Pencil-yellow buttons with a pressed bottom edge; blue handwriting rules as the only line ornament.
- Real product images only (previews of real sheets, scene art from the program). No stock photos, no drawn mockups.

## Colors

Warm paper and table, dark ink, and three school-supply accents: rule blue, pencil yellow, leaf green.

- **Paper** (#fbf8f2): page background.
- **Table** (#f1e8d8, light #f7f0e3, dark #ebdfca): the band behind fanned sheets, shelves and the placement check.
- **Sheet** (#fffefb, edge #e3dccd): every printed page and framed preview.
- **Ink** (#1e2a44): headings and primary text. **Muted** (#556074): secondary text, at least 4.5:1 on paper and table.
- **Rule blue** (#5b86d9) and **midline red** (#e46a72): handwriting lines, focus outline, selected states.
- **Pencil** (#f2c14e, dark #d9a52f): the one primary button style.
- **Leaf** (#1f7a50): the word "free" and free tabs. **Paid ink** (#6b4e00) on paid wash for paid tabs.
- **Link** (#2f5fc4): underlined links in prose.
- **Field edge** (#7f889b): input borders, 3:1 against the page. Hairline (#dce3ee) is for cards only.

**The Free Is Green Rule.** Green means free, yellow means paid or action. Never swap them.

## Typography

**Display, body and labels:** Andika (fallback ui-sans-serif, system-ui).

- **Display** (700, 2rem phone / 2.75rem desktop, line-height 1.8): the page H1, always on `.ruled` handwriting lines.
- **Section** (700, 1.7 to 2.2rem, 1.2): section heads, balanced (`text-wrap: balance`).
- **Title** (700, 1.125rem): item and card titles.
- **Body** (400, 1.075rem, 1.7): prose, measure under 70ch.
- **Label** (700, 13px, sentence case, no tracking): small labels and sheet tabs.

**The No Eyebrow Rule.** No small label above a heading, no uppercase or letter-spaced labels anywhere.

## Layout

Container 72rem centered, gutters 16px phone and 24px from `sm`. Sections 64 to 96px apart. Heroes split text and the table band at `lg` (`minmax(0,1.1fr) minmax(0,1fr)`); single-column grids use `grid-cols-[minmax(0,1fr)]` so nothing overflows at 320px. `html` and `body` carry `overflow-x: clip`. Shelves of sheets scroll sideways with native scroll-snap, never a carousel script.

## Elevation & Depth

Depth comes from paper on a table: sheets cast a long, soft, warm shadow; panels and menus a cool ink shadow. Nothing glows.

- **sheet** (`0 22px 40px -24px` warm 50%): fanned and shelved sheets.
- **thumb / thumb-sm**: small sheet thumbnails in lists.
- **frame / frame-deep** (`0 10px 30px -18px` ink 35 to 45%): framed tool previews.
- **lift** (`0 20px 50px -20px` ink 55%): dropdown panels and raised cards.
- **field** (inset 1px): text inputs.

## Shapes

Sheets are nearly square-cornered (4px) and may rotate between -6 and 5 degrees in a fan; controls 10px; cards 12px; big panels 20px. One radius per nesting level. Never a card inside a card: an island that draws its own card sits on a table band, not inside another bordered box.

## Components

### Buttons
- **Primary:** `.btn-pencil`, pencil yellow, ink text, 10px radius, pressed bottom edge (`inset 0 -3px 0` pencil-dark), `white-space: nowrap`. One primary style per site.
- **Secondary:** underlined link text, or a bordered hairline button in menus.
- **Focus:** 3px rule-blue outline, 2px offset, on every control. Disabled: 55% opacity, not-allowed cursor.

### Inputs
Sheet background, field-edge border, 10px radius, large text (1.25 to 1.5rem) for typing a child's name. Focus turns the border rule blue. Placeholder in `quiet` (#6b7488).

### Sheet tabs
`.tab-label` and `.fan-tab`: a small paper tab on a sheet that names it ("Free", "Picture book"). Green dashed edge for free, yellow for paid.

### Navigation
Sticky solid paper header with the ruled `header-rule` under it; dropdown panels on desktop, a full menu sheet on phones. Footer in ink with the handwriting-line rule on top.

### Signature components
- **Hero fan** (`.fan`, `.fan-sheet`): the typed name appears on a tracing sheet, a coloring sheet and a picture book page.
- **Week shelf** (`WeekShelf.astro`, `.shelf`): a swipeable row of real week 1 pages.
- **Next steps ladder** (`NextSteps.astro`): free tool, free tool, free week.

## Do's and Don'ts

**Do**
- Show the real sheet with the child's name instead of describing it.
- Keep every color and shadow in a token; add a token to `@theme` before using a new value.
- Check pages at 320, 390, 768, 1440 and 1920 for sideways scroll and overlapping text.
- Keep motion to `transform` and `opacity`, with a `prefers-reduced-motion` fallback.

**Never**
- An eyebrow label over a heading, or tracked all-caps labels.
- One colored or italic word inside a headline.
- A newsletter box ending every page; email capture belongs to the download step.
- A form that says thanks without sending.
- Invented numbers, testimonials or logos.
- `transition: all`, animating width, height, top or left, or `overflow-x: hidden` on html or body.
- Purple-to-blue gradients, glass blur headers, glowing blobs, emoji as icons.
- A hex color in a Tailwind class (`text-[#...]`) or a card nested inside a card.
