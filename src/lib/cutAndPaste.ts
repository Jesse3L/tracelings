// Cut and paste worksheets (/cut-and-paste-worksheets/): sort pictures by theme, count and paste a group next to its
// number, or finish a picture pattern. Pictures are the program's theme icons; the theme changes with each New page.
import { PAPER, COLORS, type Item, type Page, type Paper } from './sheet';
import { M, rng, header, footer, instruction, box } from './homeschool';
import { THEMES } from './program/themes';
import { drawIcon } from './program/pages';
import type { ThemeId } from './program/types';

const INK = COLORS.ink;

export type CutKind = 'sort' | 'count' | 'pattern';
export type CutLevel = 'pre-k' | 'kindergarten';

export const CUT_KINDS: { v: CutKind; label: string; sub: string }[] = [
  { v: 'sort', label: 'Cut and sort', sub: 'Glue each picture under the right group' },
  { v: 'count', label: 'Count and paste', sub: 'Glue each group next to its number' },
  { v: 'pattern', label: 'Finish the pattern', sub: 'Glue the pictures that come next' },
];
export const CUT_LEVELS: { v: CutLevel; label: string; sub: string }[] = [
  { v: 'pre-k', label: 'Preschool', sub: 'Fewer, bigger pieces' },
  { v: 'kindergarten', label: 'Kindergarten', sub: 'More pieces, to 10' },
];

/** Theme pairs for the sort page: no picture appears in both themes, and the two groups look clearly different. */
const SORT_PAIRS: [ThemeId, ThemeId][] = [
  ['dinosaurs', 'ocean'], ['farm', 'space'], ['bugs', 'trucks'], ['castles', 'jungle'], ['trains', 'pets'], ['unicorns', 'sports'],
];
const PATTERN_THEMES: ThemeId[] = ['dinosaurs', 'ocean', 'farm', 'space', 'bugs', 'trucks', 'jungle', 'pets', 'sports', 'unicorns', 'castles', 'trains'];
export const CUT_THEMES = (): ThemeId[] => [...new Set([...SORT_PAIRS.flat(), ...PATTERN_THEMES])];

export interface CutOptions { kind: CutKind; level: CutLevel; paper: Paper; credit: boolean; seed: number }

const NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const name = (t: ThemeId, id: string) => THEMES[t].icons.find((i) => i.id === id)?.one ?? id;

function shuffle<T>(a: T[], rand: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Dashed squares to cut out, centered in rows of `perRow`, from `top`. Returns the bottom edge. */
function cutStrip(items: Item[], w: number, top: number, cell: number, perRow: number, n: number, draw: (i: number, cx: number, cy: number, s: number) => void) {
  items.push({ kind: 'text', x: M, y: top - 6, size: 10, text: 'Cut on the dashed lines.', color: COLORS.quiet, align: 'left' });
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow), inRow = Math.min(perRow, n - row * perRow);
    const x0 = M + (w - 2 * M - cell * inRow) / 2;
    const x = x0 + (i % perRow) * cell, y = top + row * cell;
    items.push({ kind: 'path', d: `M${x} ${y} H${x + cell} V${y + cell} H${x} Z`, color: INK, width: 1, dash: [5, 4] });
    draw(i, x + cell / 2, y + cell / 2, cell);
  }
  return top + Math.ceil(n / perRow) * cell;
}

/** n copies of a small icon in a neat grid inside a box. */
function iconGroup(items: Item[], theme: ThemeId, id: string, n: number, cx: number, cy: number, bw: number, bh: number, maxCols: number) {
  // Same picture size on every card (sized for the fullest card), so a bigger number never looks like smaller things.
  const s = Math.min(bw / (maxCols + 0.4), bh / 2.4);
  const cols = Math.min(n <= 3 ? n : n === 4 ? 2 : Math.ceil(n / 2), maxCols);
  const rows = Math.ceil(n / cols);
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols);
    const x = cx + ((i % cols) - (inRow - 1) / 2) * s, y = cy + (r - (rows - 1) / 2) * s;
    drawIcon(items, theme, id, x, y, s * 0.82);
  }
}

export function buildCutPage(o: CutOptions): Page {
  const { w, h } = PAPER[o.paper];
  const items: Item[] = [];
  const rand = rng(`cut-${o.kind}-${o.level}-${o.seed}`);
  const pre = o.level === 'pre-k';
  const lv = CUT_LEVELS.find((x) => x.v === o.level)!;
  header(items, w);
  let key = '';
  let label = '';

  if (o.kind === 'sort') {
    const [ta, tb] = SORT_PAIRS[(o.seed - 1 + SORT_PAIRS.length * 10) % SORT_PAIRS.length];
    const per = pre ? 3 : 4;
    const pick = (t: ThemeId) => shuffle(THEMES[t].icons.slice(0, 6), rand).slice(0, per).map((i) => ({ t, id: i.id }));
    const a = pick(ta), b = pick(tb);
    const used = shuffle([...a, ...b], rand);
    const top = instruction(items, w, `Sort them: ${THEMES[ta].label} or ${THEMES[tb].label}`, 'Cut out the pictures at the bottom. Say what each one is, then glue it in the right box.');
    const colW = (w - 2 * M - 20) / 2;
    const perRow = pre ? 3 : 4;
    const cell = Math.min((w - 2 * M) / perRow, pre ? 104 : 92);
    const stripRows = Math.ceil(used.length / perRow);
    const stripTop = h - M - 34 - stripRows * cell;
    const boxH = stripTop - 26 - (top + 6);
    [ta, tb].forEach((t, k) => {
      const x = M + k * (colW + 20);
      items.push({ kind: 'path', d: box(x, top + 6, colW, boxH, 12), color: INK, width: 1.4 });
      drawIcon(items, t, THEMES[t].cover, x + 34, top + 38, 38);
      items.push({ kind: 'text', x: x + 62, y: top + 46, size: 22, text: THEMES[t].label, color: INK, align: 'left' });
      const slot = Math.min((colW - 30) / 2, (boxH - 78) / Math.ceil(per / 2) - 8);
      const sx0 = x + (colW - (2 * slot + 10)) / 2;
      for (let i = 0; i < per; i++) {
        const sx = sx0 + (i % 2) * (slot + 10), sy = top + 72 + Math.floor(i / 2) * (slot + 8);
        items.push({ kind: 'path', d: box(sx, sy, slot, slot, 8), color: COLORS.quiet, width: 0.8, dash: [4, 3] });
      }
    });
    cutStrip(items, w, stripTop, cell, perRow, used.length, (i, cx, cy, s) => drawIcon(items, used[i].t, used[i].id, cx, cy, s * 0.66));
    key = `Answers. ${THEMES[ta].label}: ${a.map((p) => name(p.t, p.id)).join(', ')}. ${THEMES[tb].label}: ${b.map((p) => name(p.t, p.id)).join(', ')}.`;
    label = `Cut and paste: sort, ${lv.label.toLowerCase()}`;
  } else if (o.kind === 'count') {
    const theme = PATTERN_THEMES[(o.seed - 1 + PATTERN_THEMES.length * 10) % PATTERN_THEMES.length];
    const smalls = THEMES[theme].icons.filter((i) => i.small);
    const icon = smalls[Math.floor(rand() * smalls.length)] ?? THEMES[theme].icons[0];
    const n = 4;
    const nums = shuffle(Array.from({ length: pre ? 5 : 10 }, (_, i) => i + 1), rand).slice(0, n);
    const cards = shuffle(nums, rand);
    const top = instruction(items, w, 'Count and paste', `Cut out the boxes at the bottom. Count the ${icon.many} in each one, then glue it next to the matching number.`);
    const cardW = (w - 2 * M) / n, cardH = cardW * 0.72;
    const stripTop = h - M - 34 - cardH;
    const rowsTop = top + 8, rowH = (stripTop - 26 - rowsTop) / n;
    nums.forEach((num, i) => {
      const cy = rowsTop + i * rowH + rowH / 2;
      items.push({ kind: 'text', x: M + 40, y: cy + 16, size: 46, text: String(num), color: INK, align: 'center' });
      items.push({ kind: 'text', x: M + 40, y: cy + 34, size: 11, text: NUM_WORDS[num], color: COLORS.quiet, align: 'center' });
      const gh = Math.min(cardH, rowH - 10);
      items.push({ kind: 'path', d: box(w - M - cardW - 8, cy - gh / 2, cardW + 8, gh, 10), color: COLORS.quiet, width: 0.8, dash: [4, 3] });
      items.push({ kind: 'line', x1: M + 84, y1: cy, x2: w - M - cardW - 24, y2: cy, color: COLORS.quiet, width: 0.8, dash: [2, 4] });
      items.push({ kind: 'text', x: w - M - cardW / 2 - 4, y: cy + 4, size: 10, text: 'glue here', color: COLORS.quiet, align: 'center' });
    });
    // The glue box is cardW + 8 wide and at most cardH tall; the cards are cut to exactly cardW x cardH.
    items.push({ kind: 'text', x: M, y: stripTop - 6, size: 10, text: 'Cut on the dashed lines.', color: COLORS.quiet, align: 'left' });
    cards.forEach((num, i) => {
      const x = M + i * cardW, y = stripTop;
      items.push({ kind: 'path', d: `M${x} ${y} H${x + cardW} V${y + cardH} H${x} Z`, color: INK, width: 1, dash: [5, 4] });
      iconGroup(items, theme, icon.id, num, x + cardW / 2, y + cardH / 2, cardW - 14, cardH - 14, pre ? 3 : 5);
    });
    key = `Answers: ${nums.join(', ')} ${icon.many}, top to bottom.`;
    label = `Cut and paste: count, ${lv.label.toLowerCase()}`;
  } else {
    const start = (o.seed - 1 + PATTERN_THEMES.length * 10) % PATTERN_THEMES.length;
    const shapes = pre ? ['AB', 'AB', 'AB', 'AB'] : shuffle(['AB', 'AAB', 'ABB', 'ABC'], rand);
    const blanks = pre ? 1 : 2;
    const len = 6;
    const top = instruction(items, w, 'Finish the pattern', `Say each pattern out loud. Cut out the pictures at the bottom and glue ${pre ? 'the one that comes' : 'the two that come'} next.`);
    const rows = shapes.map((shape, r) => {
      const theme = PATTERN_THEMES[(start + Math.floor(r / 2)) % PATTERN_THEMES.length];
      const ids = shuffle(THEMES[theme].icons.slice(0, 7), rand).slice(0, 3).map((i) => i.id);
      const seq = Array.from({ length: len }, (_, i) => ids[shape.charCodeAt(i % shape.length) - 65]);
      return { theme, seq };
    });
    const pieces = shuffle(rows.flatMap((row) => row.seq.slice(len - blanks).map((id) => ({ t: row.theme, id }))), rand);
    const perRow = pre ? 4 : 4;
    const stripRows = Math.ceil(pieces.length / perRow);
    const cell0 = Math.min((w - 2 * M - (len - 1) * 6) / len, 80);
    const room = h - M - 34 - (top + 8) - 26;
    const cell = Math.min(cell0, room / (4 + stripRows + 4 * 0.2));
    const stripTop = h - M - 34 - stripRows * cell;
    const rowsTop = top + 8, rowH = (stripTop - 26 - rowsTop) / 4;
    const gap = Math.min(6, (w - 2 * M - len * cell) / (len - 1));
    const x0 = M + (w - 2 * M - (len * cell + (len - 1) * gap)) / 2;
    rows.forEach((row, r) => {
      const y = rowsTop + r * rowH + (rowH - cell) / 2;
      row.seq.forEach((id, i) => {
        const x = x0 + i * (cell + gap);
        const blank = i >= len - blanks;
        items.push({ kind: 'path', d: box(x, y, cell, cell, 8), color: blank ? COLORS.quiet : INK, width: blank ? 0.8 : 1.1, dash: blank ? [4, 3] : undefined });
        if (!blank) drawIcon(items, row.theme, id, x + cell / 2, y + cell / 2, cell * 0.66);
      });
    });
    cutStrip(items, w, stripTop, cell, perRow, pieces.length, (i, cx, cy, s) => drawIcon(items, pieces[i].t, pieces[i].id, cx, cy, s * 0.66));
    key = `Answers: ${rows.map((row, r) => `${r + 1} ${row.seq.slice(len - blanks).map((id) => name(row.theme, id)).join(' then ')}`).join('; ')}.`;
    label = `Cut and paste: patterns, ${lv.label.toLowerCase()}`;
  }
  if (key) items.push({ kind: 'text', x: M, y: h - M - 4, size: 8, text: key.length > 160 ? key.slice(0, 157) + '...' : key, color: COLORS.quiet, align: 'left' });
  footer(items, w, h, o.credit, label);
  return { w, h, items };
}
