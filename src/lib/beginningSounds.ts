// Beginning sounds worksheets (/beginning-sounds-worksheets/): circle the pictures that start with a sound, match
// pictures to first letters, write the first letter, or sort pictures under two letters. Pictures come from the
// program's theme icons; every picture is named on the page (small, at the bottom) so a grown-up knows what it shows.
import { PAPER, COLORS, type Item, type Page, type Paper } from './sheet';
import { M, rng, header, footer, instruction, box, para } from './homeschool';
import { THEMES, THEME_IDS } from './program/themes';
import { drawIcon } from './program/pages';
import { startsWithSound } from './program/templates';
import type { ThemeId } from './program/types';

const INK = COLORS.ink;

export type BSKind = 'circle' | 'match' | 'write' | 'sort';
export type BSLevel = 'pre-k' | 'kindergarten';

export const BS_KINDS: { v: BSKind; label: string; sub: string }[] = [
  { v: 'circle', label: 'Circle the sound', sub: 'Circle every picture that starts with the letter' },
  { v: 'match', label: 'Match to the letter', sub: 'Draw a line from each picture to its first letter' },
  { v: 'write', label: 'Write the first letter', sub: 'Say the picture, write the letter it starts with' },
  { v: 'sort', label: 'Cut and sort', sub: 'Sort pictures under two letters' },
];

export interface BSPicture { theme: ThemeId; id: string; word: string }

/** Pictures whose spoken name doesn't start with the first word of their label, or that could be named two ways. */
const SKIP = new Set(['long-neck dinosaur', 'dinosaur egg', 'magic wand', 'palm tree', 'bat and ball', 'ball of yarn', 'food bowl',
  'conductor hat', 'crossing sign', 'train car', 'sea turtle', 'passenger car', 'carriage', 'T-rex', 'triceratops', 'stegosaurus', 'engine', 'boxcar']);
const RENAME: Record<string, string> = { 'bunch of bananas': 'bananas' };

let cache: Record<string, BSPicture[]> | null = null;
/** Every usable picture, grouped by the letter its name starts with (by sound, see startsWithSound). */
export function picturesByLetter(): Record<string, BSPicture[]> {
  if (cache) return cache;
  const by: Record<string, BSPicture[]> = {};
  const seen = new Set<string>();
  for (const theme of THEME_IDS) for (const ic of THEMES[theme].icons) {
    if (SKIP.has(ic.one)) continue;
    const word = (RENAME[ic.one] ?? ic.one).toLowerCase();
    if (seen.has(word)) continue;
    const first = word.split(/[ -]/)[0];
    for (const l of 'abcdefghijklmnopqrstuvwxyz') {
      if (startsWithSound(l, first)) { (by[l] ??= []).push({ theme, id: ic.id, word }); seen.add(word); break; }
    }
  }
  cache = by;
  return by;
}

/** Letters with enough pictures for a page (at least 3). */
export const BS_LETTERS = () => Object.keys(picturesByLetter()).filter((l) => picturesByLetter()[l].length >= 3).sort();

/** Themes whose pictures a page might use (load these before building). */
export const BS_THEMES = (): ThemeId[] => [...new Set(Object.values(picturesByLetter()).flat().map((p) => p.theme))];

export interface BSOptions {
  kind: BSKind;
  letter: string;   // the sound the page is about
  level: BSLevel;
  paper: Paper;
  credit: boolean;
  seed: number;
}

function shuffle<T>(a: T[], rand: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** A second letter for the sort and match pages: one that sounds clearly different from the first. */
const CONFUSE: Record<string, string[]> = { b: ['d', 'p'], d: ['b', 't'], p: ['b'], t: ['d'], c: ['g', 'k', 'q'], k: ['c', 'q'], g: ['c'], m: ['n'], f: ['v'] };
/** Letters that share a sound: never a wrong answer for each other. */
const SAME: Record<string, string[]> = { c: ['k', 'q'], k: ['c', 'q'] };
function otherLetters(letter: string, n: number, rand: () => number): string[] {
  const avoid = new Set([letter, ...(CONFUSE[letter] ?? [])]);
  return shuffle(BS_LETTERS().filter((l) => !avoid.has(l)), rand).slice(0, n);
}

const bigLetter = (items: Item[], w: number, letter: string) => {
  items.push({ kind: 'path', d: box(w - M - 92, 74, 92, 56, 10), color: INK, width: 1.4 });
  items.push({ kind: 'text', x: w - M - 46, y: 116, size: 36, text: `${letter.toUpperCase()}${letter}`, color: INK, align: 'center' });
};
const key = (items: Item[], w: number, h: number, pics: BSPicture[]) => {
  const t = `Pictures: ${pics.map((p) => p.word).join(', ')}.`;
  items.push({ kind: 'text', x: M, y: h - M - 22, size: 8.5, text: t.length > 150 ? t.slice(0, 147) + '...' : t, color: COLORS.quiet, align: 'left' });
};
const sound = (l: string) => (l === 'c' ? '/k/' : `/${l}/`);

export function buildBeginningSoundsPage(o: BSOptions): Page {
  const { w, h } = PAPER[o.paper];
  const items: Item[] = [];
  const rand = rng(`bs-${o.kind}-${o.letter}-${o.level}-${o.seed}`);
  const by = picturesByLetter();
  const L = o.letter.toUpperCase();
  const pre = o.level === 'pre-k';
  const label = `Beginning sounds: ${L}`;
  header(items, w);
  let used: BSPicture[] = [];

  if (o.kind === 'circle') {
    items.push({ kind: 'text', x: M, y: 100, size: 21, text: `Beginning sound ${L}`, color: INK, align: 'left' });
    const top = para(items, `Say the name of each picture. Circle every picture that starts with the ${sound(o.letter)} sound, like ${by[o.letter][0].word}.`, M, 122, 11.5, w - 2 * M - 112, COLORS.quiet);
    bigLetter(items, w, o.letter);
    const cols = 3, rows = pre ? 3 : 4, total = cols * rows;
    const nT = Math.min(by[o.letter].length, pre ? 4 : 5);
    const targets = shuffle(by[o.letter], rand).slice(0, nT);
    const pool = shuffle(Object.entries(by).filter(([l]) => l !== o.letter && !(SAME[o.letter] ?? []).includes(l)).flatMap(([, v]) => v), rand).slice(0, total - nT);
    used = shuffle([...targets, ...pool], rand);
    const gTop = Math.max(top, 140) + 8, gBot = h - M - 40;
    const cw = (w - 2 * M) / cols, ch = (gBot - gTop) / rows;
    used.forEach((p, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const cx = M + c * cw + cw / 2, cy = gTop + r * ch + ch / 2;
      items.push({ kind: 'path', d: box(M + c * cw + 8, gTop + r * ch + 6, cw - 16, ch - 12, 12), color: COLORS.quiet, width: 0.8, dash: [4, 3] });
      drawIcon(items, p.theme, p.id, cx, cy, Math.min(cw, ch) * 0.62);
    });
  } else if (o.kind === 'match') {
    const n = pre ? 4 : 5;
    const letters = shuffle([o.letter, ...otherLetters(o.letter, n - 1, rand)], rand);
    used = letters.map((l) => shuffle(by[l], rand)[0]);
    const order = shuffle(letters, rand);
    const top = instruction(items, w, `Match the first letter`, 'Say the name of each picture. Draw a line to the letter it starts with.');
    const gTop = top + 10, gBot = h - M - 40, rowH = (gBot - gTop) / n;
    used.forEach((p, i) => {
      const cy = gTop + rowH * i + rowH / 2;
      const s = Math.min(rowH * 0.7, 96);
      drawIcon(items, p.theme, p.id, M + 70, cy, s);
      items.push({ kind: 'dot', cx: M + 150, cy, r: 4, color: INK });
      items.push({ kind: 'dot', cx: w - M - 130, cy, r: 4, color: INK });
      const l = order[i];
      items.push({ kind: 'text', x: w - M - 60, y: cy + 16, size: 44, text: `${l.toUpperCase()}${l}`, color: INK, align: 'center' });
    });
  } else if (o.kind === 'write') {
    const n = pre ? 6 : 8;
    const letters = [o.letter, ...otherLetters(o.letter, n - 1, rand)];
    const pickFor = (l: string) => shuffle(by[l], rand)[0];
    const mine = shuffle(by[o.letter], rand);
    // Half the pictures (at least 2) start with the page's letter, the rest with other letters.
    const nMine = Math.max(2, Math.min(mine.length, Math.floor(n / 2)));
    used = shuffle([...mine.slice(0, nMine), ...letters.slice(1, 1 + n - nMine).map(pickFor)], rand);
    const top = instruction(items, w, `Write the first letter`, `Say the name of each picture. Write the letter it starts with in the box. Some start with ${L}.`);
    const cols = 2, rows = n / 2;
    const gTop = top + 10, gBot = h - M - 40, cw = (w - 2 * M) / cols, rh = (gBot - gTop) / rows;
    used.forEach((p, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const x0 = M + c * cw, cy = gTop + r * rh + rh / 2;
      const s = Math.min(rh * 0.72, 100);
      drawIcon(items, p.theme, p.id, x0 + s / 2 + 12, cy, s);
      const bs = Math.min(64, rh * 0.6);
      items.push({ kind: 'path', d: box(x0 + s + 36, cy - bs / 2, bs, bs, 8), color: INK, width: 1.4 });
      items.push({ kind: 'line', x1: x0 + s + 36 + bs * 0.12, y1: cy + bs * 0.18, x2: x0 + s + 36 + bs * 0.88, y2: cy + bs * 0.18, color: COLORS.guide, width: 0.8, dash: [3, 3] });
    });
  } else {
    const other = otherLetters(o.letter, 1, rand)[0];
    const per = pre ? 3 : 4;
    const a = shuffle(by[o.letter], rand).slice(0, per), b = shuffle(by[other], rand).slice(0, per);
    used = shuffle([...a, ...b], rand);
    const top = instruction(items, w, `Sort the sounds: ${L} or ${other.toUpperCase()}`, 'Cut out the pictures at the bottom. Say each name, then glue it under the letter it starts with.');
    const colW = (w - 2 * M - 20) / 2;
    const slotsH = (h - M - 40 - top) * 0.5;
    [o.letter, other].forEach((l, k) => {
      const x = M + k * (colW + 20);
      items.push({ kind: 'path', d: box(x, top + 6, colW, slotsH, 12), color: INK, width: 1.4 });
      items.push({ kind: 'text', x: x + colW / 2, y: top + 52, size: 38, text: `${l.toUpperCase()}${l}`, color: INK, align: 'center' });
      const slot = Math.min((colW - 30) / 2, (slotsH - 80) / Math.ceil(per / 2));
      for (let i = 0; i < Math.max(per, Math.max(a.length, b.length)); i++) {
        const sx = x + 10 + (i % 2) * (slot + 10), sy = top + 70 + Math.floor(i / 2) * (slot + 6);
        items.push({ kind: 'path', d: box(sx, sy, slot, slot - 4, 8), color: COLORS.quiet, width: 0.8, dash: [4, 3] });
      }
    });
    const stripTop = top + 6 + slotsH + 20;
    const perRow = Math.ceil(used.length / 2);
    const cell = Math.min((w - 2 * M) / perRow, (h - M - 44 - stripTop) / 2);
    const x0 = M + (w - 2 * M - cell * perRow) / 2;
    items.push({ kind: 'text', x: M, y: stripTop - 6, size: 10, text: 'Cut on the dashed lines.', color: COLORS.quiet, align: 'left' });
    used.forEach((p, i) => {
      const x = x0 + (i % perRow) * cell, y = stripTop + Math.floor(i / perRow) * cell;
      items.push({ kind: 'path', d: `M${x} ${y} H${x + cell} V${y + cell} H${x} Z`, color: INK, width: 1, dash: [5, 4] });
      drawIcon(items, p.theme, p.id, x + cell / 2, y + cell / 2, cell * 0.66);
    });
  }
  key(items, w, h, used);
  footer(items, w, h, o.credit, label);
  return { w, h, items };
}
