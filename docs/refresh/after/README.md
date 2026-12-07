# Refresh v2 quality results (Dec 7, 2026)

Raw output in this folder; the same runs on `main` are in `../baseline/`.

## Gates (local static build, Lighthouse mobile, axe WCAG 2.1 AA at 390 and 1440)
| Page | main perf / a11y / BP / SEO | branch perf / a11y / BP / SEO | axe serious+critical |
|---|---|---|---|
| / | 100 / 100 / 96 / 100 | 100 / 100 / 96 / 100 | 0 / 0 |
| /program/ | 99 / 100 / 96 / 100 | 99 / 100 / 96 / 100 | 0 / 0 |
| /membership/ | 99 / 100 / 96 / 100 | 99 / 100 / 96 / 100 | 0 / 0 |
| /name-tracing/ | 100 / 100 / 96 / 100 | 100 / 100 / 96 / 100 | 0 / 0 |
| /letter-tracing/ | 99 / 100 / 96 / 100 | 99 / 100 / 96 / 100 | 0 / 0 |
| /learn/christmas-crafts-for-preschoolers/ | 100 / 100 / 96 / 100 | 100 / 100 / 96 / 100 | 0 / 0 |
| /coloring-pages/ | 96 / 100 / 96 / 100 | 96 / 100 / 96 / 100 | 0 / 0 |

Best practices 96 on both is the "errors in console" audit: Vercel Analytics scripts 404 on a local static server. Not present on Vercel.

## SEO diff
`node scripts/qa/seo-diff.mjs <main> <branch>`: 416 pages, 0 problems (title, meta description, H1, canonical, JSON-LD, internal links).

## Impeccable detector (`npx impeccable detect .vercel/output/static`)
Fixed on this branch: every low-contrast finding (muted text on the table band 4.4:1, placeholders 2.3:1), the two new card-in-card wrappers (membership checkout, program placement).

Accepted, site-wide, present on `main` too unless noted:
- `repeating-stripes-gradient`: the dashed red midline of handwriting paper on headlines, header and footer. It is the subject's own material.
- `side-tab` on `.btn-pencil`: the pressed bottom edge of the pencil button, not a side stripe.
- `cream-palette` (new): the warm paper page is the approved "kitchen table" direction (Andika display, pencil-yellow accent, no serif).
- `cramped-padding` (mostly the hidden mobile menu and framed sheet images that fill their frame on purpose), `nested-cards` inside tool islands, `tight-leading` on ruled headlines (line height 1.8 sits on the lines), `shape-assembled-illustration` (the live name sheet the hero tool draws).

## Hallmark sloplint (`--url`, home, program, membership, name tracing)
0 Floor fails except gate 58 (words on one screen and the program hero's extra label). Those screens are FAQ and guide copy that ranks; copy changes wait for Jesse. Reflex findings are fixed or waived in the stamp at the top of `src/styles/global.css`.
