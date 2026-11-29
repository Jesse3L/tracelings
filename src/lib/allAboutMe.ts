// All About Me worksheets (/all-about-me-worksheet/): one page with the child's name to trace, their age, and boxes
// to draw (and, from kindergarten, write) about themselves. Optional picture theme in the corners.
// Drawn in the browser; the name never leaves the device.
import { PAPER, COLORS, styleName, layoutWord, type Item, type Page, type Paper } from './sheet';
import { drawCell, drawText } from './rowSheet';
import { M, box, starPath, heartPath, footer } from './homeschool';
import { THEMES } from './program/themes';
import { drawIcon } from './program/pages';
import type { ThemeId } from './program/types';

const INK = COLORS.ink;

export type AAMKind = 'pre-k' | 'kindergarten' | 'first-day' | 'end-of-year';
export const AAM_KINDS: { v: AAMKind; label: string; sub: string }[] = [
  { v: 'pre-k', label: 'Preschool', sub: 'Trace your name, circle your age, draw' },
  { v: 'kindergarten', label: 'Kindergarten', sub: 'Draw and write a few words' },
  { v: 'first-day', label: 'First day of school', sub: 'Grade, teacher, what I want to learn' },
  { v: 'end-of-year', label: 'End of the year', sub: 'What I learned, my favorite day' },
];

export type AAMDecor = 'stars' | 'hearts' | ThemeId;

export interface AAMOptions {
  kind: AAMKind;
  name: string;
  decor: AAMDecor;
  paper: Paper;
  credit: boolean;
}

function decorate(items: Item[], decor: AAMDecor, cx: number, cy: number, size: number, i: number) {
  if (decor === 'stars') items.push({ kind: 'path', d: starPath(cx, cy, size * 0.45), color: INK, width: 1.4, fill: '#ffffff' });
  else if (decor === 'hearts') items.push({ kind: 'path', d: heartPath(cx, cy, size * 0.42), color: INK, width: 1.4, fill: '#ffffff' });
  else {
    const icons = THEMES[decor].icons;
    drawIcon(items, decor, icons[i % icons.length].id, cx, cy, size);
  }
}

/** A labeled box to draw in, with an optional writing line under the drawing. */
function drawBox(items: Item[], x: number, y: number, w: number, h: number, label: string, line?: string) {
  items.push({ kind: 'path', d: box(x, y, w, h, 12), color: INK, width: 1.4 });
  items.push({ kind: 'text', x: x + 12, y: y + 20, size: 12.5, text: label, color: INK, align: 'left' });
  if (line !== undefined) {
    const ly = y + h - 16;
    if (line) items.push({ kind: 'text', x: x + 12, y: ly - 2, size: 11, text: line, color: COLORS.quiet, align: 'left' });
    const lx = line ? x + 14 + line.length * 5.6 : x + 12;
    items.push({ kind: 'line', x1: lx, y1: ly, x2: x + w - 12, y2: ly, color: COLORS.quiet, width: 0.9 });
  }
}

/** A writing row with guide lines: label on the left, room to write on the right. */
function labeledRow(items: Item[], w: number, y: number, label: string, size = 13) {
  items.push({ kind: 'text', x: M, y: y + 22, size, text: label, color: INK, align: 'left' });
  const x1 = M + label.length * size * 0.5 + 10;
  drawCell(items, '', x1, w - M, y, 22, { practice: 'trace', startDots: false, model: false });
}

export function buildAllAboutMePage(o: AAMOptions): Page {
  const { w, h } = PAPER[o.paper];
  const items: Item[] = [];
  const first = o.kind === 'first-day', last = o.kind === 'end-of-year', pre = o.kind === 'pre-k';
  const title = first ? 'My First Day of School' : last ? 'My Year in Review' : 'All About Me';

  // Title with a picture on each side.
  items.push({ kind: 'text', x: w / 2, y: 80, size: first || last ? 28 : 34, text: title, color: INK, align: 'center' });
  decorate(items, o.decor, M + 26, 68, 48, 0);
  decorate(items, o.decor, w - M - 26, 68, 48, 1);

  // Name to trace (or blank handwriting lines).
  let y = 104;
  items.push({ kind: 'text', x: M, y: y + 12, size: 13, text: 'My name is', color: INK, align: 'left' });
  y += 20;
  const name = styleName(o.name, 'capital');
  const avail = w - 2 * M - 24;
  let cap = 40;
  if (name) cap = Math.max(22, Math.min(40, avail / Math.max(0.1, layoutWord(name).width)));
  drawCell(items, '', M, w - M, y + (40 - cap), cap, { practice: 'trace', startDots: false, model: false });
  if (name) drawText(items, name, M + 12, y + (40 - cap) + cap, cap, 'trace', true);
  y += 40 * 1.5 + 14;

  // Age (and grade on the school pages).
  if (pre) {
    items.push({ kind: 'text', x: M, y: y + 22, size: 15, text: 'I am', color: INK, align: 'left' });
    [3, 4, 5, 6, 7].forEach((n, i) => {
      const cx = M + 74 + i * 52;
      items.push({ kind: 'path', d: box(cx - 19, y + 2, 38, 30, 15), color: COLORS.quiet, width: 0.9 });
      items.push({ kind: 'text', x: cx, y: y + 24, size: 18, text: String(n), color: INK, align: 'center' });
    });
    items.push({ kind: 'text', x: M + 74 + 5 * 52 - 6, y: y + 22, size: 15, text: 'years old. (Circle it.)', color: INK, align: 'left' });
    y += 46;
  } else if (first || last) {
    labeledRow(items, w, y, first ? 'Today I start' : 'This year I was in');
    y += 44;
    const half = (w - 2 * M) / 2;
    items.push({ kind: 'text', x: M, y: y + 18, size: 13, text: 'I am', color: INK, align: 'left' });
    items.push({ kind: 'path', d: box(M + 36, y, 46, 28, 6), color: INK, width: 1.2 });
    items.push({ kind: 'text', x: M + 90, y: y + 18, size: 13, text: 'years old.', color: INK, align: 'left' });
    items.push({ kind: 'text', x: M + half, y: y + 18, size: 13, text: 'My teacher is', color: INK, align: 'left' });
    items.push({ kind: 'line', x1: M + half + 92, y1: y + 20, x2: w - M, y2: y + 20, color: COLORS.quiet, width: 0.9 });
    y += 42;
  } else {
    items.push({ kind: 'text', x: M, y: y + 20, size: 15, text: 'I am', color: INK, align: 'left' });
    items.push({ kind: 'path', d: box(M + 42, y, 52, 32, 6), color: INK, width: 1.2 });
    items.push({ kind: 'text', x: M + 104, y: y + 20, size: 15, text: 'years old.', color: INK, align: 'left' });
    y += 46;
  }

  // Four boxes, two by two.
  const bottomH = pre ? 78 : 70;
  const gap = 12;
  const gridBottom = h - M - 30 - bottomH - 10;
  const bw = (w - 2 * M - gap) / 2, bh = (gridBottom - y - gap) / 2;
  const boxes: [string, string | undefined][] = first
    ? [['Me on my first day', undefined], ['I want to learn', ''], ['I feel', ''], ['My favorite thing to do', '']]
    : last
      ? [['Me at the end of the year', undefined], ['I learned how to', ''], ['My favorite day was', ''], ['Next year I want to', '']]
      : pre
        ? [['This is me', undefined], ['My family', undefined], ['My favorite food', undefined], ['My favorite animal', undefined]]
        : [['This is me', undefined], ['My family', 'How many people?'], ['My favorite food', ''], ['My favorite animal', '']];
  boxes.forEach(([label, line], i) => {
    const c = i % 2, r = Math.floor(i / 2);
    drawBox(items, M + c * (bw + gap), y + r * (bh + gap), bw, bh, label, line);
  });

  // Bottom row.
  const by = gridBottom + 10;
  if (pre) {
    items.push({ kind: 'text', x: M, y: by + 20, size: 13, text: 'My favorite color. Color the crayon!', color: INK, align: 'left' });
    // A big crayon outline to color.
    const cx = M + 12, cy = by + 34, cw = w - 2 * M - 70, chh = 34;
    items.push({ kind: 'path', d: `M${cx} ${cy} H${cx + cw} L${cx + cw + 46} ${cy + chh / 2} L${cx + cw} ${cy + chh} H${cx} Z`, color: INK, width: 1.4 });
    items.push({ kind: 'line', x1: cx + 30, y1: cy, x2: cx + 30, y2: cy + chh, color: INK, width: 1 });
    items.push({ kind: 'line', x1: cx + cw - 30, y1: cy, x2: cx + cw - 30, y2: cy + chh, color: INK, width: 1 });
  } else {
    labeledRow(items, w, by + 6, first ? 'I am excited to' : last ? 'I am proud that I' : 'When I grow up, I want to be');
  }

  footer(items, w, h, o.credit, first ? 'First day of school' : last ? 'End of the year' : 'All about me');
  return { w, h, items };
}
