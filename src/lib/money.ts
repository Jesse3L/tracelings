// Money worksheets (/math-worksheets/money/): count coins, match coins to amounts, and circle the group worth more.
// Coins are simple drawn circles in their real size order (dime smallest, then penny, nickel, quarter), each with its
// value and name, so a child learns to read the coin rather than guess from size.
import { PAPER, COLORS, type Item, type Page, type Paper } from './sheet';
import { M, rng, header, footer, instruction, box, circlePath } from './homeschool';

const INK = COLORS.ink;

export type MoneyKind = 'count' | 'match' | 'compare';
export type MoneyLevel = 'pennies' | 'pnd' | 'all' | 'dollar';
export type Coin = 1 | 5 | 10 | 25;

export const MONEY_KINDS: { v: MoneyKind; label: string; sub: string }[] = [
  { v: 'count', label: 'Count the coins', sub: 'Add up each group and write the amount' },
  { v: 'match', label: 'Match the amount', sub: 'Draw a line from each group to its amount' },
  { v: 'compare', label: 'Which is more?', sub: 'Circle the group worth more' },
];
export const MONEY_LEVELS: { v: MoneyLevel; label: string; sub: string }[] = [
  { v: 'pennies', label: 'Pennies', sub: 'up to 10¢' },
  { v: 'pnd', label: 'Pennies, nickels, dimes', sub: 'up to 50¢' },
  { v: 'all', label: 'With quarters', sub: 'up to 99¢' },
  { v: 'dollar', label: 'Make a dollar', sub: 'to exactly $1.00' },
];

export const COIN_NAME: Record<Coin, string> = { 1: 'penny', 5: 'nickel', 10: 'dime', 25: 'quarter' };
// Diameters in mm (US Mint): dime 17.91, penny 19.05, nickel 21.21, quarter 24.26.
const COIN_SIZE: Record<Coin, number> = { 1: 19.05, 5: 21.21, 10: 17.91, 25: 24.26 };

export interface MoneyOptions { kind: MoneyKind; level: MoneyLevel; paper: Paper; credit: boolean; seed: number }

/** One coin: rim, inner ring, value and name. s is the size of a penny's radius. */
export function drawCoin(items: Item[], c: Coin, cx: number, cy: number, s: number) {
  const r = s * COIN_SIZE[c] / COIN_SIZE[1];
  items.push({ kind: 'path', d: circlePath(cx, cy, r), color: INK, width: 1.2, fill: c === 1 ? '#f4e3d3' : '#eef0f3' });
  items.push({ kind: 'path', d: circlePath(cx, cy, r * 0.84), color: COLORS.quiet, width: 0.6 });
  items.push({ kind: 'text', x: cx, y: cy + r * 0.12, size: r * 0.56, text: `${c}¢`, color: INK, align: 'center' });
  items.push({ kind: 'text', x: cx, y: cy + r * 0.52, size: r * 0.27, text: COIN_NAME[c], color: INK, align: 'center' });
}

/** Width a row of coins takes, so it can be centered or checked. */
const rowWidth = (coins: Coin[], s: number, gap: number) => coins.reduce((a, c) => a + 2 * s * COIN_SIZE[c] / COIN_SIZE[1], 0) + gap * (coins.length - 1);

/** Coins in a row starting at x (largest value first, the way kids are taught to count). Wraps to a second row. */
function coinRow(items: Item[], coins: Coin[], x: number, cy: number, s: number, maxW: number) {
  const gap = s * 0.25;
  const sorted = [...coins].sort((a, b) => b - a);
  let cx = x, y = cy;
  for (const c of sorted) {
    const r = s * COIN_SIZE[c] / COIN_SIZE[1];
    if (cx + 2 * r > x + maxW) { cx = x; y += s * 2.7; }
    drawCoin(items, c, cx + r, y, s);
    cx += 2 * r + gap;
  }
}

const total = (coins: Coin[]) => coins.reduce((a, c) => a + c, 0);
export const cents = (n: number) => (n >= 100 ? `$${(n / 100).toFixed(2)}` : `${n}¢`);

function group(level: MoneyLevel, rand: () => number): Coin[] {
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  if (level === 'pennies') return Array.from({ length: 1 + Math.floor(rand() * 10) }, () => 1 as Coin);
  const kinds: Coin[] = level === 'pnd' ? [1, 5, 10] : [1, 5, 10, 25];
  const cap = level === 'pnd' ? 50 : level === 'all' ? 99 : 100;
  const maxCoins = level === 'pnd' ? 6 : 7;
  if (level === 'dollar') {
    // Build to exactly 100: some quarters, then dimes and nickels, at most 8 coins.
    for (let tries = 0; tries < 50; tries++) {
      const g: Coin[] = [];
      let left = 100;
      const q = 1 + Math.floor(rand() * 3);
      for (let i = 0; i < q; i++) { g.push(25); left -= 25; }
      while (left > 0) {
        const c: Coin = left >= 10 && rand() < 0.6 ? 10 : 5;
        g.push(c); left -= c;
      }
      if (g.length <= 8) return g;
    }
    return [25, 25, 25, 10, 10, 5];
  }
  for (let tries = 0; tries < 200; tries++) {
    const n = 2 + Math.floor(rand() * (maxCoins - 1));
    const g = Array.from({ length: n }, () => pick(kinds));
    if (total(g) <= cap && new Set(g).size >= Math.min(2, kinds.length)) return g;
  }
  return level === 'dollar' ? [25, 25, 25, 10, 10, 5] : [10, 5, 1];
}

function groups(level: MoneyLevel, n: number, rand: () => number, distinct = true): Coin[][] {
  const out: Coin[][] = [];
  const seen = new Set<number>();
  let guard = 0;
  while (out.length < n && guard++ < 400) {
    const g = group(level, rand);
    if (distinct && level !== 'dollar' && seen.has(total(g))) continue;
    seen.add(total(g));
    out.push(g);
  }
  return out;
}

/** A $1.00 group with one coin swapped so it comes to a little more or less than a dollar. */
function offDollar(g: Coin[]): Coin[] {
  const b = [...g];
  const i = b.findIndex((c) => c === 10 || c === 5 || c === 25);
  if (i < 0) return [...b, 1];
  b[i] = b[i] === 10 ? 5 : b[i] === 5 ? 10 : 10;
  return b;
}

function shuffle<T>(a: T[], rand: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

export function buildMoneyPage(o: MoneyOptions): Page {
  const { w, h } = PAPER[o.paper];
  const items: Item[] = [];
  const rand = rng(`money-${o.kind}-${o.level}-${o.seed}`);
  const lv = MONEY_LEVELS.find((x) => x.v === o.level)!;
  // "Make a dollar": the count page mixes groups that make exactly $1.00 with groups just under or over.
  const level: MoneyLevel = o.level;
  header(items, w);
  let key = '';
  const s = level === 'pennies' ? 19 : 22;

  if (o.kind === 'count') {
    const top = instruction(items, w, level === 'dollar' ? 'Count to a dollar' : 'Count the coins',
      level === 'dollar' ? 'Count each group, starting with the biggest coins. Write the amount. Circle every group that makes exactly $1.00.'
        : level === 'pennies' ? 'Count the pennies in each row. Each penny is 1 cent. Write how many cents.'
          : 'Count each group, starting with the biggest coins. Write how many cents.');
    const n = 5;
    const gs = level === 'dollar'
      ? shuffle([...groups('dollar', 3, rand), ...groups('dollar', 2, rand).map(offDollar)], rand)
      : groups(level, n, rand);
    const gTop = top + 8, gBot = h - M - 34, rowH = (gBot - gTop) / n;
    gs.forEach((g, i) => {
      const y = gTop + i * rowH;
      items.push({ kind: 'path', d: box(M, y + 4, w - 2 * M, rowH - 10, 12), color: COLORS.quiet, width: 0.7, dash: [4, 3] });
      const tw = rowWidth(g, s, s * 0.25);
      const oneRow = tw <= w - 2 * M - 150;
      coinRow(items, g, M + 14, y + 4 + (rowH - 10) / 2 - (oneRow ? 0 : s * 1.35), s, w - 2 * M - 150);
      const bx = w - M - 112, by = y + 4 + (rowH - 10) / 2;
      items.push({ kind: 'path', d: box(bx, by - 22, 72, 44, 8), color: INK, width: 1.2 });
      if (level !== 'dollar') items.push({ kind: 'text', x: bx + 84, y: by + 9, size: 22, text: '¢', color: INK, align: 'left' });
    });
    key = `Answers: ${gs.map((g) => cents(total(g))).join(', ')}.`;
  } else if (o.kind === 'match') {
    const n = 4;
    const gs = level === 'dollar' ? groups('all', n, rand) : groups(level, n, rand);
    const order = shuffle(gs.map((_, i) => i), rand);
    const top = instruction(items, w, 'Match the amount', 'Count the coins in each group. Draw a line to the amount it makes.');
    const gTop = top + 8, gBot = h - M - 34, rowH = (gBot - gTop) / n;
    const maxW = w - 2 * M - 190;
    gs.forEach((g, i) => {
      const cy = gTop + i * rowH + rowH / 2;
      const oneRow = rowWidth(g, s, s * 0.25) <= maxW;
      coinRow(items, g, M, cy - (oneRow ? 0 : s * 1.35), s, maxW);
      items.push({ kind: 'dot', cx: M + Math.min(rowWidth(g, s, s * 0.25), maxW) + 14, cy, r: 4, color: INK });
      items.push({ kind: 'dot', cx: w - M - 116, cy, r: 4, color: INK });
      items.push({ kind: 'path', d: box(w - M - 100, cy - 26, 100, 52, 10), color: INK, width: 1.2 });
      items.push({ kind: 'text', x: w - M - 50, y: cy + 11, size: 28, text: cents(total(gs[order[i]])), color: INK, align: 'center' });
    });
    key = `Answers, top to bottom: ${gs.map((g) => cents(total(g))).join(', ')}.`;
  } else {
    const n = 4;
    const top = instruction(items, w, 'Which is more?', 'Count both groups. Circle the group that is worth more money. Fewer coins can still be more money!');
    const gTop = top + 8, gBot = h - M - 34, rowH = (gBot - gTop) / n;
    const colW = (w - 2 * M - 16) / 2;
    const lv2: MoneyLevel = level === 'dollar' ? 'all' : level;
    const answers: string[] = [];
    for (let i = 0; i < n; i++) {
      let a = group(lv2, rand), b = group(lv2, rand), guard = 0;
      while (total(a) === total(b) && guard++ < 50) b = group(lv2, rand);
      const y = gTop + i * rowH;
      [a, b].forEach((g, k) => {
        const x = M + k * (colW + 16);
        items.push({ kind: 'path', d: box(x, y + 4, colW, rowH - 12, 12), color: COLORS.quiet, width: 0.8, dash: [4, 3] });
        const oneRow = rowWidth(g, s, s * 0.25) <= colW - 24;
        coinRow(items, g, x + 12, y + 4 + (rowH - 12) / 2 - (oneRow ? 0 : s * 1.35), s, colW - 24);
      });
      answers.push(`${i + 1} ${total(a) > total(b) ? 'left' : 'right'} (${cents(total(a))} and ${cents(total(b))})`);
    }
    key = `Answers: ${answers.join(', ')}.`;
  }
  if (key) items.push({ kind: 'text', x: M, y: h - M - 4, size: 8, text: key.length > 150 ? key.slice(0, 147) + '...' : key, color: COLORS.quiet, align: 'left' });
  footer(items, w, h, o.credit, `Money: ${lv.label.toLowerCase()}`);
  return { w, h, items };
}
