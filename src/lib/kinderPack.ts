// The Kindergarten Reading and Math Pack: one PDF with every word family page, the kindergarten sight words and a set
// of math pages in teaching order, with the child's name on each sheet, page numbers and an answer key. Bought once
// (see lib/pack.ts). The single pages stay free on the site; the pack is the whole set, ready to print. It is built
// in the buyer's browser with the same page makers as the free tools, so the child's name never leaves the device.
import { COLORS, PAPER, styleName, type Item, type Page, type Paper } from './sheet';
import { M, box, footer, para, centered } from './homeschool';
import { FAMILY_INFO, FAMILY_KINDS, buildFamilyPage } from './wordFamilies';
import { buildMathPage, type BlankLayout, type Compare, type MathKind, type MathRange, type MathSeries } from './mathSheets';
import { buildWordProblemPage, type WPKind, type WPRange } from './wordProblems';
import { buildWordPages } from './rowSheet';
import { buildFlashCards } from './flashcards';
import { buildColoringPage } from './coloring';
import type { LoadedFont } from './fontshape';
import type { ThemeId } from './program/types';
import levels from '../data/sight-words.json';

export interface KinderPackOptions { name: string; paper: Paper; bubble: LoadedFont }
export interface PackSection { title: string; from: number; to: number; note: string }

const INK = COLORS.ink;
const PACK_TITLE = 'Kindergarten Reading and Math Pack';
export const PACK_SIGHT_WORDS: string[] = levels.find((l) => l.slug === 'kindergarten')!.words;
/** The themes the word problem pages use; load their pictures before building. */
export const PACK_THEMES: ThemeId[] = ['farm', 'dinosaurs', 'ocean', 'trucks', 'pets', 'bugs'];

type MathSpec = [kind: MathKind, range: MathRange, seed: number, extra?: { compare?: Compare; blank?: BlankLayout }];
const MATH: { title: string; note: string; series: MathSeries; pages: MathSpec[] }[] = [
  { title: 'Ten frames', note: 'Count, draw and make 10', series: 'ten-frames', pages: [
    ['blank-frame', 10, 1, { blank: 'one' }], ['blank-frame', 10, 1, { blank: 'six' }],
    ['ten-frame', 5, 1], ['ten-frame', 10, 2], ['ten-frame', 10, 3], ['show-number', 5, 1], ['show-number', 10, 2],
    ['make-ten', 10, 1], ['make-ten', 10, 2], ['tf-add', 5, 1], ['tf-add', 10, 2],
    ['blank-frame', 20, 1, { blank: 'double' }], ['ten-frame', 20, 1], ['show-number', 20, 1],
  ] },
  { title: 'More or less', note: 'Compare groups and numbers', series: 'more-less', pages: [
    ['more-less', 5, 1], ['more-less', 10, 2, { compare: 'fewer' }], ['compare-numbers', 10, 1], ['compare-numbers', 10, 2, { compare: 'fewer' }],
    ['one-more-less', 10, 1], ['compare-symbols', 10, 1], ['compare-numbers', 20, 1], ['one-more-less', 20, 1], ['compare-symbols', 20, 2],
  ] },
  { title: 'Addition', note: 'Pictures, number lines, then facts', series: 'k-addition', pages: [
    ['add-pictures', 5, 1], ['add-pictures', 5, 2], ['add-number-line', 5, 1], ['add-facts', 5, 1],
    ['add-pictures', 10, 3], ['add-pictures', 10, 4], ['add-number-line', 10, 2], ['add-number-line', 10, 3], ['add-facts', 10, 2], ['add-facts', 10, 3],
  ] },
  { title: 'Subtraction', note: 'Pictures, number lines, then facts', series: 'k-subtraction', pages: [
    ['subtract-pictures', 5, 1], ['subtract-cross', 5, 1], ['subtract-number-line', 5, 1], ['subtract-facts', 5, 1],
    ['subtract-pictures', 10, 2], ['subtract-cross', 10, 2], ['subtract-number-line', 10, 2], ['subtract-number-line', 10, 3], ['subtract-facts', 10, 2], ['subtract-facts', 10, 3],
  ] },
  { title: 'Add or subtract', note: 'Both signs on one page', series: 'k-mixed', pages: [
    ['mixed-pictures', 5, 1], ['plus-minus', 5, 1], ['mixed-facts', 5, 1], ['mixed-pictures', 10, 2], ['mixed-number-line', 10, 1], ['plus-minus', 10, 2], ['mixed-facts', 10, 2], ['mixed-facts', 10, 3],
  ] },
];
const PROBLEMS: [WPKind, WPRange, ThemeId][] = [
  ['wp-add', 5, 'farm'], ['wp-subtract', 5, 'pets'], ['wp-add', 10, 'dinosaurs'], ['wp-subtract', 10, 'ocean'], ['wp-mixed', 10, 'trucks'], ['wp-draw', 10, 'bugs'],
];

const blankPage = (paper: Paper): Page => ({ ...PAPER[paper], items: [] });
const say = (items: Item[], text: string, x: number, y: number, size: number, color = INK, align: 'left' | 'center' | 'right' = 'left') =>
  items.push({ kind: 'text', x, y, size, text, color, align });

function guidePage(paper: Paper, sections: PackSection[], total: number): Page {
  const p = blankPage(paper);
  const { w, items } = p;
  say(items, "What's in this pack", M, 74, 24);
  let y = 106;
  for (const s of sections) {
    say(items, s.title, M, y, 13);
    say(items, s.note, M + 176, y, 11, COLORS.quiet);
    say(items, s.from === s.to ? `Page ${s.from}` : `Pages ${s.from} to ${s.to}`, w - M, y, 12, INK, 'right');
    items.push({ kind: 'line', x1: M, y1: y + 9, x2: w - M, y2: y + 9, color: COLORS.desc, width: 0.8 });
    y += 27;
  }
  y += 18;
  say(items, 'How to use it', M, y, 18);
  y += 24;
  const tips = [
    'Print a few pages at a time, not all of them. In your PDF viewer, type the page numbers above into the print box.',
    'A short sitting works well: one word family page, one row of sight words and one math page.',
    'Stay on one word family for a few days. Do its six pages in order, from the word list to the slider.',
    'The families are in teaching order, short a first. Skip any your child already reads with ease.',
    'In each math section the pages get harder as you go. Buttons or dry pasta make good counters.',
    'Color a box on the next page each time a word family or a sight word feels easy.',
  ];
  tips.forEach((t, i) => {
    say(items, String(i + 1), M + 4, y, 12);
    y = para(items, t, M + 24, y, 12, w - 2 * M - 24) + 7;
  });
  para(items, 'Kids learn to read at different speeds. If you have concerns, ask your child\'s teacher or pediatrician.', M, y + 8, 10.5, w - 2 * M, COLORS.quiet);
  footer(items, w, p.h, false, `${PACK_TITLE}, ${total} pages`);
  return p;
}

function trackerPage(paper: Paper, name: string): Page {
  const p = blankPage(paper);
  const { w, h, items } = p;
  const who = styleName(name, 'capital');
  say(items, who ? `Words ${who} can read` : 'Words I can read', M, 74, 24);
  say(items, 'Color a box when the words feel easy.', M, 96, 11, COLORS.quiet);
  const grid = (words: string[], cols: number, y0: number, cellH: number, cap: number) => {
    const gap = 7;
    const cw = (w - 2 * M - (cols - 1) * gap) / cols;
    words.forEach((t, i) => {
      const x = M + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (cellH + gap);
      items.push({ kind: 'path', d: box(x, y, cw, cellH, 6), color: INK, width: 1.1 });
      centered(items, t, x + cw / 2, y + cellH / 2 + cap * 0.35, cap);
    });
    return y0 + Math.ceil(words.length / cols) * (cellH + gap);
  };
  say(items, 'Word families', M, 128, 15);
  let y = grid(FAMILY_INFO.map((f) => `-${f.slug}`), 6, 140, 42, 20);
  y += 24;
  say(items, 'Sight words', M, y, 15);
  const top = y + 12;
  const rows = Math.ceil(PACK_SIGHT_WORDS.length / 6);
  grid(PACK_SIGHT_WORDS, 6, top, Math.min(42, (h - M - 24 - top) / rows - 7), 15);
  footer(items, w, h, false, 'My progress');
  return p;
}

interface Key { page: number; title: string; answers: string[] }
function keyPages(paper: Paper, keys: Key[]): Page[] {
  const out: Page[] = [];
  let p = blankPage(paper), y = 0;
  const { w, h } = p;
  const start = () => { p = blankPage(paper); say(p.items, 'Answer key', M, 74, 24); say(p.items, 'Answers run left to right, then down the page.', M, 94, 11, COLORS.quiet); y = 124; };
  const finish = () => { footer(p.items, w, h, false, 'Answer key'); out.push(p); };
  start();
  for (const k of keys) {
    if (y > h - M - 34) { finish(); start(); }
    say(p.items, `Page ${k.page}`, M, y, 11.5);
    say(p.items, k.title, M + 66, y, 11, COLORS.quiet);
    y = para(p.items, k.answers.join(',   '), M + 286, y, 11.5, w - 2 * M - 306);
    p.items.push({ kind: 'line', x1: M, y1: y - 8, x2: w - M, y2: y - 8, color: COLORS.desc, width: 0.6 });
    y += 5;
  }
  finish();
  return out;
}

/** Every page of the pack in print order. Load PACK_THEMES' pictures (loadThemeIcons) first. */
export function buildKinderPack(o: KinderPackOptions): { pages: Page[]; sections: PackSection[] } {
  const { paper, name } = o;
  const who = styleName(name, 'capital');
  const writeName = (p: Page) => { if (who) p.items.push({ kind: 'text', x: M + 44, y: 53, size: 14, text: who, color: INK, align: 'left' }); return p; };
  const pages: Page[] = [];
  const sections: PackSection[] = [];
  const keys: Key[] = [];
  const unnumbered = new Set<Page>();
  const FRONT = 3; // cover, contents, progress page
  const add = (title: string, note: string, list: Page[]) => {
    const from = FRONT + pages.length + 1;
    pages.push(...list);
    sections.push({ title, note, from, to: FRONT + pages.length });
  };

  add('Word families', '17 short vowel families, 6 pages each',
    FAMILY_INFO.flatMap((f) => FAMILY_KINDS.map((k) => buildFamilyPage({ family: f.slug, kind: k.v, name, paper, credit: false, seed: 1 }))));
  add('Sight word tracing', `The ${PACK_SIGHT_WORDS.length} kindergarten words on the Dolch list`,
    buildWordPages({ lines: PACK_SIGHT_WORDS, size: 'medium', paper, practice: 'trace-write', startDots: true, model: true, credit: false }).map(writeName));
  const cards = buildFlashCards({ words: PACK_SIGHT_WORDS, paper, label: 'Kindergarten', credit: false });
  cards.forEach((c) => unnumbered.add(c)); // the cards fill the sheet up to the cut lines
  add('Sight word flash cards', 'The same words, 8 cards to a page', cards);
  for (const s of MATH) {
    const list = s.pages.map(([kind, range, seed, x]) => buildMathPage({ kind, range, number: 1, compare: x?.compare ?? 'more', name, paper, credit: false, seed, blank: x?.blank, series: s.series }));
    add(s.title, s.note, list);
  }
  add('Word problems', 'Stories to read out loud together', PROBLEMS.map(([kind, range, theme]) => buildWordProblemPage({ kind, range, theme, name, paper, credit: false, seed: 1 })));

  pages.forEach((p, i) => {
    if (!p.answers) return;
    const sec = sections.find((s) => FRONT + i + 1 >= s.from && FRONT + i + 1 <= s.to)!;
    const head = p.items.find((it) => it.kind === 'text' && it.size === 20);
    keys.push({ page: FRONT + i + 1, title: head?.kind === 'text' ? head.text : sec.title, answers: p.answers });
  });
  add('Answer key', 'For the math pages', keyPages(paper, keys));

  // The name alone in big letters (long names keep their size), with the pack's title printed small inside the border.
  const cover = buildColoringPage(o.bubble, { name: who || 'Reading and Math', theme: 'stars', paper, credit: false, caps: false });
  cover.items.push({ kind: 'path', d: box(cover.w / 2 - 150, cover.h - M - 34, 300, 32, 8), color: INK, width: 1.4, fill: '#ffffff' });
  cover.items.push({ kind: 'text', x: cover.w / 2, y: cover.h - M - 13, size: 14, text: PACK_TITLE, color: INK, align: 'center' });
  unnumbered.add(cover);
  const total = FRONT + pages.length;
  const all = [cover, guidePage(paper, sections, total), trackerPage(paper, name), ...pages];
  all.forEach((p, i) => { if (!unnumbered.has(p)) p.items.push({ kind: 'text', x: M, y: p.h - M + 14, size: 9, text: `Page ${i + 1}`, color: COLORS.ink, align: 'left' }); });
  return { pages: all, sections };
}
