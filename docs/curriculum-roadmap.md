# Tracelings curriculum roadmap: 1st, 2nd and 3rd grade

Written Nov 28, 2026 for Jesse. This is the rulebook for the twice-weekly **curriculum build** (a scheduled task,
separate from the every-other-day growth build in `docs/growth-playbook.md`). The growth build adds free pages that
bring families in. The curriculum build makes the paid program deeper: real teaching, in order, for each grade.

## What a grade has to cover

Standards differ by state, and homeschool rules differ too. The lists below follow the Common Core State Standards
for math and English language arts, which most states' own standards closely resemble. **Before building a week,
read the standard it teaches on its official page** (thecorestandards.org, or a state education department's
published copy) and put the code in the week's data (for example `1.OA.C.6`). Never describe a standard from memory
in anything a parent reads. On parent-facing pages say "covers the skills most states expect in first grade" and tell
parents how to check their own state. Never promise a plan "meets" a named state's standards.

### 1st grade (ages 6 to 7)

- **Math, the four big areas:** adding and subtracting within 20 with strategies (count on, make ten, doubles, fact
  families); place value with tens and ones, counting and comparing to 120; measuring length with repeated units and
  telling time to the hour and half hour; shapes, including halves and fourths.
- **Reading and phonics:** short vowel review and blends, digraphs (sh, ch, th, wh, ck), silent e, vowel teams
  (ai, ay, ee, ea, oa, ow, igh), r-controlled vowels (ar, or, er, ir, ur), endings (-s, -es, -ed, -ing), two-syllable
  and compound words. Sight words: the Dolch first grade list, after reviewing pre-primer and primer.
- **Writing:** complete sentences with a capital and end mark, neat print, and short pieces of three kinds: a story,
  an opinion with a reason, and a few facts about a topic.
- **Read aloud and talk:** retell a story with the key details, ask and answer questions about it.

### 2nd grade (ages 7 to 8)

- **Math:** place value to 1,000 (hundreds, tens, ones), skip counting by 5s, 10s and 100s; fluent adding and
  subtracting within 100, facts within 20 from memory; measuring in inches and centimeters, time to 5 minutes, money;
  shapes, equal shares, rows and columns that lead into multiplication.
- **Reading and phonics:** remaining vowel teams and diphthongs, prefixes and suffixes, longer words, reading
  fluently with expression, short chapter books. Dolch second grade list.
- **Writing:** paragraphs with a topic sentence, opinion, informative and narrative pieces, editing and revising.

### 3rd grade (ages 8 to 9)

- **Math:** multiplication and division within 100 (facts from memory by the end of the year); fractions as numbers,
  starting with unit fractions; area and arrays; perimeter; two-step word problems; time to the minute.
- **Reading:** multi-syllable words, chapter books, main idea and supporting details, comparing two texts.
- **Writing:** multi-paragraph pieces, research on a topic, and cursive in many programs (our cursive tools exist).

**Science and social studies.** Kept light and interest-led through the weekly reading passage and the parent note's
off-paper ideas (animals and habitats, weather, plants, light and sound, maps, community helpers). Not a full course.

## What other programs offer, and how we make it our own

Looked at Nov 28, 2026. Prices move: check each publisher's own site before quoting any of them, and never name a
competitor on a selling page.

| Program | What it is | What parents like | What we do differently |
|---|---|---|---|
| Time4Learning | Online lessons the child works through alone, pre-K to 12; review sites reported about $20 to $40 a month in 2026 | Plans the day, grades the work, keeps records | We keep the parent teaching, 15 to 30 minutes a day, on paper or a tablet, built around the child's interests. Borrow: records. Our progress report should list skills and dates. |
| The Good and the Beautiful | Open-and-go language arts and math books, free PDFs with paid print sets | Gentle, pretty, little prep | Borrow: open-and-go. Every week must be usable with zero prep. Ours is personal (name, theme, level) and ready each Monday. |
| Math-U-See | Mastery math with blocks and videos; one review site listed the first grade set at about $220 | One idea at a time until it sticks | Borrow: mastery. Our check-in already adds review weeks. Add "use real objects" steps to every math activity. |
| All About Reading | Phonics placed by ability, not grade | Kids start where they are | Borrow: placement by ability. Extend our placement check with 1st grade skills. |
| Sonlight | Literature-based packages with a schedule | Real books, a clear schedule | Borrow: a weekly read-aloud suggestion (public library titles, named only by title and author). |

Our edge, to protect in every build: **one child's level, pace and interests; a story starring them every week;
a plan the parent can teach in minutes; print or screen; up to 4 kids for one price.**

## First grade: the 36-week outline

Each week keeps the shape parents already know: a plan page, a short page for every day, the story, word problems,
a tracing or copywork sentence, a parent note and the check-in.

| Weeks | Phonics and reading | Sight words | Math |
|---|---|---|---|
| 1 to 4 | Short vowel review, beginning blends (bl, cr, st...) | Primer review | Add and subtract within 10, fact families |
| 5 to 8 | Digraphs: sh, ch, th, wh, ck | Dolch 1st grade, 5 a week | Count on, doubles, make ten |
| 9 to 12 | Ending blends, -ng, -nk, double letters (ll, ss, ff) | continue | Add and subtract within 20 |
| 13 to 18 | Silent e: a_e, i_e, o_e, u_e, then mixed | continue | Tens and ones, count to 120, compare with < > = |
| 19 to 24 | Vowel teams: ai/ay, ee/ea, oa/ow, igh | continue | Add a two-digit and a one-digit number, add and subtract tens |
| 25 to 28 | R-controlled: ar, or, er/ir/ur | review | Measure with units, order by length, time to the hour and half hour |
| 29 to 32 | Endings -s, -es, -ed, -ing, compound and two-syllable words | review | Sort and graph, shapes, halves and fourths |
| 33 to 36 | oo, ou/ow, oi/oy, then review | review | Mixed review and two-question word problems |

Writing runs all year: weeks 1 to 12 copy and finish a sentence; 13 to 24 write two or three sentences about the
story; 25 to 36 one short story, one opinion and one "all about" piece each month.

## Build order (one item per run)

Work top to bottom. Mark each done here with the date and PR number. Items marked **Jesse** stay as open pull
requests for him.

1. First grade data: `PLANS['first-grade']` in `src/lib/homeschool.ts` with all 36 weeks from the outline above
   (phonics pattern, word list of real decodable words, sight words, math step, standard codes). Tests for it.
2. Phonics pattern page types for first grade (digraph, silent e, vowel team word sort and read-and-write pages),
   built on `wordFamilies.ts`.
3. First grade math page types: make ten, fact family houses, tens and ones blocks, compare with < > =.
4. First grade math page types: two-digit plus one-digit on a number line, time to the hour and half hour, measuring
   with units, halves and fourths.
5. Sentence writing pages: copy, finish the sentence, write about the story (handwriting lines, picture box).
6. First grade plan page at `/homeschool/first-grade/` (outline readable by anyone, week 1 free, weeks for members),
   linked from the homeschool hub and `llms.txt`.
7. **Jesse:** placement check and rules engine learn the first grade track (`src/lib/program/engine.ts`, `types.ts`),
   so a child can place into 1st grade and move up from kindergarten.
8. **Jesse:** first grade story templates and themed word problems in the personalized program.
9. Reading passages with 3 questions (decodable, by phonics stage), one per week.
10. Progress report lists skills with dates by subject, for homeschool records.
11. Pre-K and kindergarten depth: for each track, one new page type or one improved week per run, chosen from the
    weakest check-in skill areas and thinnest weeks.
12. Second grade outline (repeat this document's process: read the standards, write the 36-week table, then data).
13. Third grade outline.

After item 13, loop: each run improves the thinnest week of any grade (clearer teaching note, a better page, a
missing skill) and records what changed.

## Rules for every curriculum run

- Follow every rule in `docs/growth-playbook.md` ("Rules that never change") and `docs/content-guide.md`.
- Program depth is member work. Week 1 of each plan stays free. Never move a free one-page tool behind the paywall.
- Names never leave the device. No new server endpoints, no AI calls, no changes to pricing, payments or sign-in.
- Real teaching order: never introduce a pattern in a story or word list before the week that teaches it. Word lists
  use only real, common, kid-safe words; check each one.
- Math answers are computed and checked by code, never typed by hand.
- Everything must also work in the on-screen week (`programWeekParts` in `src/lib/program/pages.ts`): a new activity
  needs a title, a short "how to teach it" line and its pages.
- Render every new page type (Letter and A4, long name) and look at it. Nothing overlapping, clipped or off the page.
