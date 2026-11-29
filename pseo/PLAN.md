# Tracelings programmatic SEO plan

Started Nov 29, 2026. Source of truth for the pSEO page set. Batch history lives in `pseo/LOG.md`.

## Baseline (Nov 29, 2026)

- Google Search Console: not reachable from the session yet. Waiting on Jesse's export of Performance > Queries (last 3 months) and the Pages > Indexed count.
- Ubersuggest (US): domain authority 6, 11 referring domains, 9 to 34 tracked keywords, every ranking at position 53 or lower, about 19 estimated organic visits a month. AI assistants are still the biggest traffic source (`docs/growth-playbook.md`).
- Site size: about 370 built pages. The growth build already covers letters A to Z, numbers 0 to 9, word families, sight words by grade, cursive, bubble letters and 20+ coloring collections.

## What the keyword data says

The skill's starting matrix was theme x skill x age. The data doesn't support the skill or age split:

| Search | US volume / SD |
|---|---|
| dinosaur worksheets | 720 / 29 |
| dinosaur worksheets for preschool | 590 / 27 |
| preschool dinosaur worksheets | 480 / 32 |
| kindergarten dinosaur worksheets | 170 / 26 |
| dinosaur math worksheets | 140 / 22 |
| dinosaur counting worksheets | 70 / 18 |
| dinosaur math worksheets kindergarten | 0 |
| bug worksheets for preschool | 480 / 23 |
| space worksheets | 480 / 29 |
| preschool space worksheets | 320 / 21 |
| space worksheets for preschool | 260 / 21 |
| space worksheets kindergarten | 140 / 25 |
| preschool transportation worksheets | 320 / 29 |
| transportation worksheets preschool | 260 / 27 |
| ocean worksheets | 320 / 24 |
| preschool ocean worksheets | 260 / 25 |
| ocean worksheets for preschoolers | 210 / 24 |
| preschool farm worksheets | 210 / 28 |
| farm worksheets | 170 / 26 |
| bug worksheets | 170 / 24 |
| lady bug worksheets | 140 / 18 |
| train worksheets | 110 / 20 |
| unicorn worksheets | 90 / 24 |
| jungle animal worksheets | 50 / 23 |
| castle worksheets | 40 / 22 |
| sports worksheets preschool | 30 / 7 |
| christmas worksheets for preschool | 1,000 / 29 (seasonal) |

Demand sits at theme level, mostly with "preschool" attached. Theme x skill pages ("dinosaur ten frames") and theme x grade pages beyond kindergarten are near zero, so splitting them would make thin near-duplicates. SERP for "preschool dinosaur worksheets" (Nov 22 collection): 123homeschool4me (DA 55) leads, but DA 30 to 33 blogs sit at #3 and #11, so it's beatable with a better tool.

## The matrix

One page per theme, URL `/worksheets/<theme>/`, targeting "<theme> worksheets", "preschool <theme> worksheets" and "kindergarten <theme> worksheets" together. A Pre-K / Kindergarten switch on the page changes the generator (count to 5 vs 10, addition within 5 vs 10), instead of two separate URLs.

Each page is a working one-page generator built from the program's existing themed builders in `src/lib/program/pages.ts`: count the pictures, ten frames, picture addition, more or less, read-aloud word problems and a trace-the-sentence page, all drawn with that theme's own icon set. Free one page at a time (fits the playbook's free side); members get the whole themed week.

Unique data per row (`pseo/data/themes.json`): the theme's icon list, its CVC words, its nouns, which page types it supports well (small icons for ten frames), the matching coloring collection, the matching letter of the week, the program interest id, and a real sample render.

### Ranked rows (intent, then volume, then SD, then fit with the paid program)

| # | Page | Combined volume | Program theme | Notes |
|---|---|---|---|---|
| 1 | /worksheets/dinosaur/ | ~2,100 | dinosaurs | Best fit: the program's flagship theme |
| 2 | /worksheets/space/ | ~1,300 | space | |
| 3 | /worksheets/ocean/ | ~1,100 | ocean | |
| 4 | /worksheets/bugs/ | ~900 | bugs | Ladybug, butterfly, bee icons |
| 5 | /worksheets/transportation/ | ~800 | trucks | Title uses "transportation", the word parents search |
| 6 | /worksheets/farm/ | ~480 | farm | |
| 7 | /worksheets/train/ | ~150 | trains | |
| 8 | /worksheets/unicorn/ | ~110 | unicorns | |
| - | /worksheets/ (hub) | | | Links all theme pages |
| held | jungle, castles, sports, pets | under 60 each | | `publish: false` until volume shows up |
| held | Christmas / winter / Valentine's | 1,000+ | none yet | Needs holiday icon sets first; Christmas is too late this year (rule is 6 to 8 weeks ahead). Queue Valentine's art for mid December. |

So batch 1 is 9 pages, not 50. The skill caps a batch at 50 but says never to pad, and the extra combinations have no demand.

## Guardrails for this site

- Free side only: one page at a time, no free multi-page packs (`docs/growth-playbook.md`).
- Names never leave the device; PDFs build in the browser.
- Follow `docs/content-guide.md` for every word.
- Don't touch checkout, Square, sign-in, `src/lib/server/` or env setup.
- Coordinate with the every-other-day growth build: add a `docs/growth-queue.json` note so it doesn't build the same theme pages.
