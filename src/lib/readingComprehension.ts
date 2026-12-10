// Reading comprehension worksheets (/reading-comprehension-worksheets/): a short story at the top of the page, then
// questions, first-next-last, or a picture to draw. Pre-K stories are read aloud and answered with pictures.
// Stories live in readingPassages.ts. Each page prints a small answer key at the bottom for the grown-up.
import { PAPER, COLORS, type Item, type Page, type Paper } from './sheet';
import { M, rng, header, footer, para, box, circlePath } from './homeschool';
import { drawIcon } from './program/pages';
import { PASSAGES, type RCLevel, type RCPassage } from './readingPassages';
import type { ThemeId } from './program/types';

const INK = COLORS.ink;

export type RCKind = 'questions' | 'sequence' | 'draw';
export type { RCLevel } from './readingPassages';

export const RC_KINDS: { v: RCKind; label: string; sub: string }[] = [
  { v: 'questions', label: 'Read and answer', sub: 'Three questions about the story' },
  { v: 'sequence', label: 'First, next, last', sub: 'Put three parts of the story in order' },
  { v: 'draw', label: 'Read and draw', sub: 'Draw the story, then write about it' },
];

export const RC_LEVELS: { v: RCLevel; label: string; sub: string }[] = [
  { v: 'pre-k', label: 'Pre-K', sub: 'read aloud' },
  { v: 'kindergarten', label: 'Kindergarten', sub: 'short words' },
  { v: 'first-grade', label: '1st grade', sub: 'longer stories' },
];

export const levelName = (l: RCLevel) => RC_LEVELS.find((x) => x.v === l)!.label;

/** Themes whose pictures any page might use (load these before building). */
export const RC_THEMES = (): ThemeId[] => [...new Set(Object.values(PASSAGES).flat().map((p) => p.theme))];

export interface RCOptions {
  kind: RCKind;
  level: RCLevel;
  story: number;     // index into PASSAGES[level]
  paper: Paper;
  credit: boolean;
}

export const passageFor = (level: RCLevel, story: number): RCPassage => {
  const list = PASSAGES[level];
  return list[((story % list.length) + list.length) % list.length];
};

function shuffle<T>(a: T[], rand: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Handwriting line: solid top and baseline, dashed midline. y is the baseline. */
function writeLine(items: Item[], x1: number, x2: number, y: number, h: number) {
  items.push({ kind: 'line', x1, y1: y - h, x2, y2: y - h, color: COLORS.guide, width: 0.9 });
  items.push({ kind: 'line', x1, y1: y - h / 2, x2, y2: y - h / 2, color: COLORS.mid, width: 0.7, dash: [4, 4] });
  items.push({ kind: 'line', x1, y1: y, x2, y2: y, color: COLORS.guide, width: 0.9 });
}

const SIZE: Record<RCLevel, number> = { 'pre-k': 14.5, kindergarten: 20, 'first-grade': 14.5 };
const LETTERS = ['a', 'b', 'c'];

/** The story in a soft box. Returns the y below the box. */
function story(items: Item[], w: number, top: number, p: RCPassage, level: RCLevel): number {
  const size = SIZE[level];
  const pad = 14;
  const tmp: Item[] = [];
  const end = para(tmp, p.text, M + pad, top + pad + size, size, w - 2 * M - 2 * pad, INK);
  const bottom = end - size * 0.35 + pad - 4;
  items.push({ kind: 'path', d: box(M, top, w - 2 * M, bottom - top, 12), color: COLORS.quiet, width: 0.9, fill: '#fbf8f1' });
  items.push(...tmp);
  return bottom;
}

function choiceBubble(items: Item[], x: number, y: number, letter: string, size: number) {
  const r = size * 0.55;
  items.push({ kind: 'path', d: circlePath(x + r, y - size * 0.34, r), color: INK, width: 1 });
  items.push({ kind: 'text', x: x + r, y: y - size * 0.34 + size * 0.3, size: size * 0.82, text: letter, color: INK, align: 'center' });
  return x + 2 * r + 8;
}

export function buildReadingPage(o: RCOptions): Page {
  const { w, h } = PAPER[o.paper];
  const items: Item[] = [];
  const p = passageFor(o.level, o.story);
  const rand = rng(`rc-${o.kind}-${o.level}-${o.story}`);
  const pre = o.level === 'pre-k', first = o.level === 'first-grade';
  const kindLabel = RC_KINDS.find((k) => k.v === o.kind)!.label;
  header(items, w);

  // Title with the theme picture on the right.
  items.push({ kind: 'text', x: M, y: 100, size: 21, text: p.title, color: INK, align: 'left' });
  drawIcon(items, p.theme, p.icon, w - M - 28, 92, 52);
  const note = pre
    ? (o.kind === 'questions' ? 'Read the story aloud. Read each question, then your child circles the right picture.'
      : o.kind === 'sequence' ? 'Read the story aloud. Read the three sentences, then your child numbers them 1, 2 and 3.'
      : 'Read the story aloud. Your child draws a picture of what happened.')
    : (o.kind === 'questions' ? 'Read the story. Then circle the letter of the right answer.'
      : o.kind === 'sequence' ? 'Read the story. Write 1, 2 and 3 to show what happened first, next and last.'
      : 'Read the story. Draw a picture of it, then write about it.');
  const afterNote = para(items, note, M, 120, 11, w - 2 * M - 70, COLORS.quiet);
  let y = story(items, w, Math.max(afterNote, 134) + 4, p, o.level) + 22;
  const bottom = h - M - 30;
  let key = '';

  if (o.kind === 'questions') {
    const answers: string[] = [];
    if (pre) {
      const blockH = (bottom - y) / 3;
      p.questions.forEach((q, i) => {
        items.push({ kind: 'text', x: M, y: y + 16, size: 15, text: `${i + 1}. ${q.q}`, color: INK, align: 'left' });
        const order = shuffle([0, 1, 2], rand);
        const cell = Math.min((w - 2 * M) / 3, blockH - 30);
        const s = Math.min(cell * 0.7, 74);
        order.forEach((c, k) => {
          const cx = M + (w - 2 * M) / 6 + k * ((w - 2 * M) / 3);
          const cy = y + 30 + (blockH - 34) / 2;
          items.push({ kind: 'path', d: box(cx - cell * 0.42, cy - (blockH - 42) / 2, cell * 0.84, blockH - 42, 12), color: COLORS.quiet, width: 0.8, dash: [4, 3] });
          drawIcon(items, p.theme, q.choices[c], cx, cy, s);
        });
        answers.push(`${i + 1} ${q.choices[0].replace(/-/g, ' ')}`);
        y += blockH;
      });
    } else {
      const qs = first ? 14 : 17, cs = first ? 13 : 16;
      const writeH = first && p.write ? 96 : 0;
      const blockH = Math.min((bottom - writeH - y) / 3, first ? 96 : 84);
      p.questions.forEach((q, i) => {
        para(items, `${i + 1}. ${q.q}`, M, y + qs, qs, w - 2 * M, INK);
        const order = shuffle([0, 1, 2], rand);
        order.forEach((c, k) => {
          if (first) {
            const ly = y + qs + 22 + k * (cs + 9);
            const x = choiceBubble(items, M + 16, ly, LETTERS[k], cs);
            items.push({ kind: 'text', x, y: ly, size: cs, text: q.choices[c], color: INK, align: 'left' });
          } else {
            const colW = (w - 2 * M) / 3;
            const ly = y + qs + 34;
            const x = choiceBubble(items, M + 16 + k * colW, ly, LETTERS[k], cs);
            items.push({ kind: 'text', x, y: ly, size: cs, text: q.choices[c], color: INK, align: 'left' });
          }
          if (c === 0) answers.push(`${i + 1} ${LETTERS[k]}`);
        });
        y += blockH;
      });
      if (!first && bottom - y > 150) {
        items.push({ kind: 'text', x: M, y: y + 12, size: 13, text: 'Draw your favorite part of the story.', color: INK, align: 'left' });
        items.push({ kind: 'path', d: box(M, y + 22, w - 2 * M, bottom - y - 22, 14), color: COLORS.quiet, width: 0.9, dash: [5, 4] });
      }
      if (writeH && p.write) {
        y += 6;
        para(items, `4. ${p.write}`, M, y + 14, 14, w - 2 * M, INK);
        writeLine(items, M, w - M, y + 54, 22);
        writeLine(items, M, w - M, y + 90, 22);
      }
    }
    key = `Answers: ${answers.join(', ')}.`;
  } else if (o.kind === 'sequence') {
    let order = shuffle([0, 1, 2], rand);
    if (order.every((v, i) => v === i)) order = [2, 0, 1];
    const ts = pre ? 15 : first ? 15 : 18;
    const rowH = 58;
    order.forEach((e, k) => {
      const ry = y + k * rowH;
      items.push({ kind: 'path', d: box(M, ry, 42, 42, 8), color: INK, width: 1.4 });
      para(items, p.order[e], M + 58, ry + 21 + ts * 0.35, ts, w - 2 * M - 58, INK);
    });
    y += 3 * rowH + 10;
    items.push({ kind: 'text', x: M, y: y + 12, size: 13, text: 'Draw what happened last.', color: INK, align: 'left' });
    items.push({ kind: 'path', d: box(M, y + 22, w - 2 * M, bottom - y - 22, 14), color: COLORS.quiet, width: 0.9, dash: [5, 4] });
    key = `Answers, top to bottom: ${order.map((e) => e + 1).join(', ')}.`;
  } else {
    const writeH = pre ? 0 : first ? 110 : 64;
    items.push({ kind: 'text', x: M, y: y + 12, size: 13, text: 'Draw a picture of the story.', color: INK, align: 'left' });
    items.push({ kind: 'path', d: box(M, y + 22, w - 2 * M, bottom - writeH - y - 22, 14), color: COLORS.quiet, width: 0.9, dash: [5, 4] });
    if (!pre) {
      const wy = bottom - writeH + 18;
      items.push({ kind: 'text', x: M, y: wy, size: 13, text: first ? p.write ?? 'Write about the story.' : 'Write a word from the story.', color: INK, align: 'left' });
      writeLine(items, M, w - M, wy + (first ? 40 : 42), first ? 22 : 28);
      if (first) writeLine(items, M, w - M, wy + 80, 22);
    }
  }

  if (key) items.push({ kind: 'text', x: M, y: h - M - 4, size: 8, text: key, color: COLORS.quiet, align: 'left' });
  footer(items, w, h, o.credit, `Reading comprehension: ${levelName(o.level)}, ${kindLabel.toLowerCase()}`);
  return { w, h, items };
}
