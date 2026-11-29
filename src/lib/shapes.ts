// Shapes worksheets (/shapes-worksheets/): trace one shape, trace all the shapes, color by shape, match, count,
// patterns and cutting practice. Pure geometry, drawn in the browser.
import { PAPER, COLORS, layoutWord, type Item, type Page, type Paper } from './sheet';
import { drawText } from './rowSheet';
import { M, rng, header, footer, instruction, box, starPath, heartPath } from './homeschool';

const INK = COLORS.ink;
const f2 = (n: number) => Math.round(n * 100) / 100;

export type ShapeId = 'circle' | 'square' | 'triangle' | 'rectangle' | 'oval' | 'star' | 'heart' | 'diamond';
export const SHAPES: { v: ShapeId; label: string; sides: string }[] = [
  { v: 'circle', label: 'Circle', sides: 'no sides and no corners' },
  { v: 'square', label: 'Square', sides: '4 sides that are all the same length, and 4 corners' },
  { v: 'triangle', label: 'Triangle', sides: '3 sides and 3 corners' },
  { v: 'rectangle', label: 'Rectangle', sides: '4 sides (2 long, 2 short) and 4 corners' },
  { v: 'oval', label: 'Oval', sides: 'no sides and no corners, like a stretched circle' },
  { v: 'star', label: 'Star', sides: '5 points' },
  { v: 'heart', label: 'Heart', sides: 'two round bumps on top and a point at the bottom' },
  { v: 'diamond', label: 'Diamond', sides: '4 sides that are all the same length, standing on a corner' },
];
const BASIC: ShapeId[] = ['circle', 'square', 'triangle', 'rectangle'];

export type ShapeKind = 'trace-one' | 'trace-all' | 'color' | 'match' | 'count' | 'pattern' | 'cut';
export type ShapeLevel = 'pre-k' | 'kindergarten';
export const SHAPE_KINDS: { v: ShapeKind; label: string; sub: string; usesShape: boolean }[] = [
  { v: 'trace-one', label: 'Trace one shape', sub: 'A page of one shape to trace, with its name', usesShape: true },
  { v: 'trace-all', label: 'Trace all the shapes', sub: 'Every shape once, with its name to say', usesShape: false },
  { v: 'color', label: 'Color by shape', sub: 'Color each kind of shape its own color', usesShape: false },
  { v: 'match', label: 'Match the shapes', sub: 'Draw a line between shapes that match', usesShape: false },
  { v: 'count', label: 'Count the shapes', sub: 'How many of each shape?', usesShape: false },
  { v: 'pattern', label: 'Shape patterns', sub: 'Draw the shape that comes next', usesShape: false },
  { v: 'cut', label: 'Cutting shapes', sub: 'Scissors practice on dashed lines', usesShape: true },
];

/** The outline of a shape that fits a box of size s centered on cx, cy. */
export function shapePath(id: ShapeId, cx: number, cy: number, s: number): string {
  const r = s / 2;
  const ellipse = (rx: number, ry: number) => {
    const kx = 0.5523 * rx, ky = 0.5523 * ry;
    return `M${f2(cx + rx)} ${f2(cy)} C${f2(cx + rx)} ${f2(cy + ky)} ${f2(cx + kx)} ${f2(cy + ry)} ${f2(cx)} ${f2(cy + ry)} C${f2(cx - kx)} ${f2(cy + ry)} ${f2(cx - rx)} ${f2(cy + ky)} ${f2(cx - rx)} ${f2(cy)} C${f2(cx - rx)} ${f2(cy - ky)} ${f2(cx - kx)} ${f2(cy - ry)} ${f2(cx)} ${f2(cy - ry)} C${f2(cx + kx)} ${f2(cy - ry)} ${f2(cx + rx)} ${f2(cy - ky)} ${f2(cx + rx)} ${f2(cy)} Z`;
  };
  const poly = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${f2(x)} ${f2(y)}`).join(' L')} Z`;
  switch (id) {
    case 'circle': return ellipse(r * 0.95, r * 0.95);
    case 'oval': return ellipse(r, r * 0.64);
    case 'square': return poly([[cx - r * 0.82, cy - r * 0.82], [cx + r * 0.82, cy - r * 0.82], [cx + r * 0.82, cy + r * 0.82], [cx - r * 0.82, cy + r * 0.82]]);
    case 'rectangle': return poly([[cx - r, cy - r * 0.56], [cx + r, cy - r * 0.56], [cx + r, cy + r * 0.56], [cx - r, cy + r * 0.56]]);
    case 'triangle': return poly([[cx, cy - r * 0.92], [cx + r, cy + r * 0.8], [cx - r, cy + r * 0.8]]);
    case 'diamond': return poly([[cx, cy - r], [cx + r * 0.7, cy], [cx, cy + r], [cx - r * 0.7, cy]]);
    case 'star': return starPath(cx, cy + r * 0.06, r * 1.02);
    case 'heart': return heartPath(cx, cy, r * 0.92);
  }
}

const solid = (items: Item[], id: ShapeId, cx: number, cy: number, s: number, width = 2) => items.push({ kind: 'path', d: shapePath(id, cx, cy, s), color: INK, width, fill: '#ffffff' });
const dashed = (items: Item[], id: ShapeId, cx: number, cy: number, s: number) => items.push({ kind: 'path', d: shapePath(id, cx, cy, s), color: COLORS.trace, width: Math.max(1.6, s * 0.022), dash: [Math.max(4, s * 0.05), Math.max(3.5, s * 0.045)] });
const word = (items: Item[], text: string, cx: number, yBase: number, cap: number, kind: 'model' | 'trace') => {
  const wd = layoutWord(text).width * cap;
  drawText(items, text, cx - wd / 2, yBase, cap, kind, false);
};

export interface ShapeOptions { kind: ShapeKind; shape: ShapeId; level: ShapeLevel; paper: Paper; credit: boolean; seed: number }

function shuffle<T>(a: T[], rand: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

export function buildShapePage(o: ShapeOptions): Page {
  const { w, h } = PAPER[o.paper];
  const items: Item[] = [];
  const rand = rng(`shape-${o.kind}-${o.shape}-${o.level}-${o.seed}`);
  const pre = o.level === 'pre-k';
  const info = SHAPES.find((s) => s.v === o.shape)!;
  const set: ShapeId[] = pre ? BASIC : ['circle', 'square', 'triangle', 'rectangle', 'oval', 'star', 'heart', 'diamond'];
  const bottom = h - M - 34;
  header(items, w);
  let label = 'Shapes';

  if (o.kind === 'trace-one') {
    label = `Shapes: ${info.label.toLowerCase()}`;
    const top = instruction(items, w, `Trace the ${info.label.toLowerCase()}`, `A ${info.label.toLowerCase()} has ${info.sides}. Trace each one with a finger first, then with a crayon.`);
    // The name: one solid, then traced.
    const cap = 34;
    word(items, info.label.toLowerCase(), w / 2 - (w - 2 * M) / 4, top + 46, cap, 'model');
    word(items, info.label.toLowerCase(), w / 2 + (w - 2 * M) / 4, top + 46, cap, 'trace');
    const gTop = top + 74;
    const cols = pre ? 2 : 3, rows = pre ? 2 : 3;
    const cw = (w - 2 * M) / cols, ch = (bottom - gTop) / rows;
    const s = Math.min(cw, ch) * 0.78;
    for (let i = 0; i < cols * rows; i++) {
      const cx = M + (i % cols) * cw + cw / 2, cy = gTop + Math.floor(i / cols) * ch + ch / 2;
      if (i === 0) solid(items, o.shape, cx, cy, s);
      else dashed(items, o.shape, cx, cy, s);
    }
  } else if (o.kind === 'trace-all') {
    const top = instruction(items, w, 'Trace the shapes', 'Trace each shape. Say its name, then trace the word under it.');
    const cols = 2, rows = set.length / 2;
    const cw = (w - 2 * M) / cols, ch = (bottom - top - 6) / rows;
    set.forEach((id, i) => {
      const cx = M + (i % cols) * cw + cw / 2, cy = top + 6 + Math.floor(i / cols) * ch + ch * 0.42;
      dashed(items, id, cx, cy, Math.min(cw * 0.6, ch * 0.62));
      word(items, id, cx, top + 6 + Math.floor(i / cols) * ch + ch * 0.92, Math.min(24, ch * 0.16), 'trace');
    });
  } else if (o.kind === 'color') {
    const use = pre ? BASIC.slice(0, 3) : BASIC;
    const colors = ['red', 'blue', 'yellow', 'green'];
    const top = instruction(items, w, 'Color by shape', 'Color each shape the color in the key.');
    // Key
    use.forEach((id, i) => {
      const x = M + i * ((w - 2 * M) / use.length);
      solid(items, id, x + 18, top + 26, 30, 1.6);
      items.push({ kind: 'text', x: x + 40, y: top + 31, size: 14, text: `= ${colors[i]}`, color: INK, align: 'left' });
    });
    const gTop = top + 60;
    const cols = pre ? 4 : 5, rows = pre ? 4 : 5;
    const cw = (w - 2 * M) / cols, ch = (bottom - gTop) / rows;
    for (let i = 0; i < cols * rows; i++) {
      const id = use[Math.floor(rand() * use.length)];
      const cx = M + (i % cols) * cw + cw / 2 + (rand() - 0.5) * cw * 0.15, cy = gTop + Math.floor(i / cols) * ch + ch / 2 + (rand() - 0.5) * ch * 0.15;
      solid(items, id, cx, cy, Math.min(cw, ch) * (0.55 + rand() * 0.25), 1.8);
    }
  } else if (o.kind === 'match') {
    const n = pre ? 4 : 6;
    const left = shuffle(set, rand).slice(0, n), right = shuffle(left, rand);
    const top = instruction(items, w, 'Match the shapes', 'Draw a line from each shape to the shape that matches it. The sizes are different, the shapes are the same.');
    const rowH = (bottom - top - 6) / n;
    left.forEach((id, i) => {
      const cy = top + 6 + rowH * i + rowH / 2;
      solid(items, id, M + 60, cy, Math.min(rowH * 0.78, 96));
      items.push({ kind: 'dot', cx: M + 130, cy, r: 4, color: INK });
      items.push({ kind: 'dot', cx: w - M - 130, cy, r: 4, color: INK });
      solid(items, right[i], w - M - 60, cy, Math.min(rowH * 0.5, 62));
    });
  } else if (o.kind === 'count') {
    const use = pre ? BASIC.slice(0, 3) : BASIC;
    const top = instruction(items, w, 'Count the shapes', 'Count each kind of shape. Write how many in the box. Color them if you like.');
    const kBottom = bottom - 70;
    const cols = pre ? 4 : 6, rows = pre ? 3 : 4;
    const cw = (w - 2 * M) / cols, ch = (kBottom - top - 6) / rows;
    const counts: Record<string, number> = {};
    const cells = shuffle(Array.from({ length: cols * rows }, (_, i) => i), rand).slice(0, pre ? 9 : 16);
    cells.forEach((c, i) => {
      const id = use[i < use.length ? i : Math.floor(rand() * use.length)];
      counts[id] = (counts[id] ?? 0) + 1;
      solid(items, id, M + (c % cols) * cw + cw / 2, top + 6 + Math.floor(c / cols) * ch + ch / 2, Math.min(cw, ch) * (0.5 + rand() * 0.3), 1.8);
    });
    const kw = (w - 2 * M) / use.length;
    use.forEach((id, i) => {
      const x = M + i * kw;
      solid(items, id, x + 26, bottom - 30, 36, 1.6);
      items.push({ kind: 'path', d: box(x + 54, bottom - 52, 46, 44, 6), color: INK, width: 1.4 });
    });
  } else if (o.kind === 'pattern') {
    const top = instruction(items, w, 'Shape patterns', 'Say each pattern out loud: "circle, square, circle, square..." Draw the shape that comes next in the empty box.');
    const pats: number[][] = pre ? [[0, 1], [0, 1], [0, 0, 1], [0, 1]] : [[0, 1], [0, 0, 1], [0, 1, 2], [0, 1, 1], [0, 1, 2, 2]];
    const rowH = (bottom - top - 6) / pats.length;
    pats.forEach((p, r) => {
      const ids = shuffle(set, rand).slice(0, 3);
      const n = pre ? 6 : 8;
      const cell = Math.min((w - 2 * M) / n, rowH * 0.8);
      const cy = top + 6 + rowH * r + rowH / 2;
      for (let i = 0; i < n; i++) {
        const cx = M + cell * i + cell / 2;
        if (i === n - 1) items.push({ kind: 'path', d: box(cx - cell * 0.42, cy - cell * 0.42, cell * 0.84, cell * 0.84, 6), color: INK, width: 1.4, dash: [4, 3] });
        else solid(items, ids[p[i % p.length]], cx, cy, cell * 0.66, 1.8);
      }
    });
  } else {
    label = `Cutting: ${info.label.toLowerCase()}`;
    const top = instruction(items, w, `Cut out the ${info.label.toLowerCase()}s`, 'Cut on the dashed lines. Start with the big one. Turn the paper, not the scissors.');
    const sizes = pre ? [0.9, 0.62] : [0.75, 0.55, 0.42];
    let y = top + 10;
    const avail = bottom - y;
    sizes.forEach((f, i) => {
      const per = i === 0 ? 1 : pre ? 2 : 3;
      const rowH = avail * (i === 0 ? (pre ? 0.58 : 0.44) : (pre ? 0.42 : 0.28));
      const s = Math.min(rowH * 0.9, (w - 2 * M) / per * 0.85, (w - 2 * M) * f);
      for (let k = 0; k < per; k++) {
        const cx = M + ((w - 2 * M) / per) * (k + 0.5);
        items.push({ kind: 'path', d: shapePath(o.shape, cx, y + rowH / 2, s), color: INK, width: 2, dash: [8, 6] });
      }
      y += rowH;
    });
  }
  footer(items, w, h, o.credit, label);
  return { w, h, items };
}
