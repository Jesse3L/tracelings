# Tracelings design (refresh v2, Dec 2026)

Tokens, components and the never-do list are in the root [`DESIGN.md`](../DESIGN.md). This file keeps the direction, compositions and signature moments.

The earlier blue-grey, card-row version is kept in `docs/refresh/design-before.md` (it lived only in `global.css`).

## Visual idea
**Real sheets on the kitchen table.** Wherever a parent decides something, they see the actual printed pages, with their child's name on them, lying on a warm table in a loose fan. The page is the product; the site is the table it sits on.

## Type
- Andika for everything (a typeface made for beginning readers, so the site reads like the sheets).
- Display: 2.0rem phone / 3.0rem desktop, bold, on the ruled handwriting lines (`.ruled`, unchanged).
- Labels: "sheet tabs" (`.tab-label`), small bold text on a paper tab, not uppercase eyebrow text.

## Color
- `paper` #fbf8f2 (warm page background), `table` #f1e8d8 (the table band behind sheets), white sheets.
- Ink #1e2a44, muted #556074 (darkened from #5c667a for 4.5:1 on the table band), rule blue #5b86d9, midline red #e46a72, pencil yellow #f2c14e, leaf green #1f7a50 for "free".

## Layout tokens
- Container 72rem, gutters 1rem / 1.5rem.
- Sheets: radius 4px, 1px hairline, soft long shadow, rotations between -5 and 5 degrees.
- Panels: radius 16px. Buttons: pencil yellow with a pressed bottom edge (unchanged).

## Composition
```
HOME 1440                                   HOME 390
+-------------------+-------------------+   +----------------+
| H1 on ruled lines | ~table band~      |   | H1 (4 lines)   |
| lead (1 para)     |  [book]           |   | lead           |
| [name____][Make]  |    [coloring]     |   | [name______]   |
| stays on device   |      [TRACING]    |   | [Make sheet]   |
+-------------------+-------------------+   | ~fan of sheets~|
| What does your child love? (picker)   |   | picker ...     |
| week 1 shelf  > > > (scroll-snap)     |   | shelf > > >    |
| tools as a sheet index (2 cols)       |   | tools          |
+---------------------------------------+   +----------------+

PROGRAM                                     TOOL PAGES (name, letter)
+-------------------+-------------------+   unchanged tool + preview, then a
| H1, lead, CTA     | fan: book, words, |   "what comes next" strip: this sheet
| price line        | counting (theme)  |   (free) -> name coloring (free) ->
+-------------------+-------------------+   week 1 picture book (free week)
| week 1 shelf  > > >                    |
| how it works (one ruled line, 4 steps) |
| placement check (unchanged island)     |
+---------------------------------------+
```

## Signature moments
1. **Hero sheet fan.** The name typed in the hero appears live on three sheets: the tracing sheet (free), a name coloring sheet (free) and a page from the week 1 picture book (free week). It shows the free-to-paid ladder without a word of selling. On load the sheets spread from a neat stack.
2. **Week 1 shelf.** A horizontal scroll-snap row of real pages from a free week (story page, word problems, counting, tracing, plan page), swipeable, arrow-key reachable, each with a tab label. On home and on the program page, right above the placement check.
3. **Handwriting lines** stay the thread: ruled H1s, a ruled rule under the header, and the footer rule.

## Motion
- Fan spread: 600ms ease-out once on load; hover lifts a sheet 4px on pointer devices.
- Shelf: native scroll only, `scroll-snap-type: x mandatory`.
- `prefers-reduced-motion`: everything static, already enforced in `global.css`.
