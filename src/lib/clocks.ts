// Telling time worksheets (/math-worksheets/telling-time/): read the clock, draw the hands, match clocks to digital
// times. Levels follow the usual order: to the hour, half hour, quarter hour, then five minutes.
import { PAPER, COLORS, type Item, type Page, type Paper } from './sheet';
import { M, rng, header, footer, instruction, box, circlePath } from './homeschool';

const INK = COLORS.ink;
const f2 = (n: number) => Math.round(n * 100) / 100;

export type ClockKind = 'read' | 'draw' | 'match';
export type ClockLevel = 'hour' | 'half' | 'quarter' | 'five';

export const CLOCK_KINDS: { v: ClockKind; label: string; sub: string }[] = [
  { v: 'read', label: 'Read the clock', sub: 'Write the time under each clock' },
  { v: 'draw', label: 'Draw the hands', sub: 'Draw the hands to show the time' },
  { v: 'match', label: 'Match the times', sub: 'Draw a line from each clock to its time' },
];
export const CLOCK_LEVELS: { v: ClockLevel; label: string; sub: string }[] = [
  { v: 'hour', label: 'To the hour', sub: "3:00, o'clock" },
  { v: 'half', label: 'Half hour', sub: '3:00 and 3:30' },
  { v: 'quarter', label: 'Quarter hour', sub: '3:15, 3:45' },
  { v: 'five', label: 'Five minutes', sub: '3:05, 3:50' },
];

export interface ClockOptions { kind: ClockKind; level: ClockLevel; paper: Paper; credit: boolean; seed: number }

const pad = (m: number) => (m < 10 ? `0${m}` : `${m}`);
export const timeText = (h: number, m: number) => `${h}:${pad(m)}`;

function times(level: ClockLevel, n: number, rand: () => number): [number, number][] {
  const mins = level === 'hour' ? [0] : level === 'half' ? [0, 30] : level === 'quarter' ? [0, 15, 30, 45] : Array.from({ length: 12 }, (_, i) => i * 5);
  const out: [number, number][] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (out.length < n && guard++ < 500) {
    const h = 1 + Math.floor(rand() * 12);
    // Above the hour level, most clocks are not on the hour (that's the new skill).
    const pool = level === 'hour' || rand() < 0.25 ? mins : mins.filter((x) => x !== 0);
    const m = pool[Math.floor(rand() * pool.length)];
    const k = `${h}:${m}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push([h, m]);
  }
  return out;
}

/** A clock face: rim, minute ticks, numbers 1 to 12, and (optionally) the hands. */
export function drawClock(items: Item[], cx: number, cy: number, r: number, hands?: [number, number]) {
  items.push({ kind: 'path', d: circlePath(cx, cy, r), color: INK, width: Math.max(1.4, r * 0.035), fill: '#ffffff' });
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const big = i % 5 === 0;
    const r1 = r * (big ? 0.86 : 0.91), r2 = r * 0.96;
    items.push({ kind: 'line', x1: f2(cx + r1 * Math.sin(a)), y1: f2(cy - r1 * Math.cos(a)), x2: f2(cx + r2 * Math.sin(a)), y2: f2(cy - r2 * Math.cos(a)), color: INK, width: big ? Math.max(1, r * 0.022) : 0.5 });
  }
  const ns = Math.max(7, r * 0.2);
  for (let n = 1; n <= 12; n++) {
    const a = (n / 12) * Math.PI * 2;
    const rr = r * 0.74;
    items.push({ kind: 'text', x: f2(cx + rr * Math.sin(a)), y: f2(cy - rr * Math.cos(a) + ns * 0.36), size: ns, text: String(n), color: INK, align: 'center' });
  }
  if (hands) {
    const [h, m] = hands;
    const ha = ((h % 12) + m / 60) / 12 * Math.PI * 2;
    const ma = (m / 60) * Math.PI * 2;
    items.push({ kind: 'line', x1: cx, y1: cy, x2: f2(cx + r * 0.4 * Math.sin(ha)), y2: f2(cy - r * 0.4 * Math.cos(ha)), color: INK, width: Math.max(2.2, r * 0.06) });
    items.push({ kind: 'line', x1: cx, y1: cy, x2: f2(cx + r * 0.6 * Math.sin(ma)), y2: f2(cy - r * 0.6 * Math.cos(ma)), color: INK, width: Math.max(1.3, r * 0.03) });
  }
  items.push({ kind: 'dot', cx, cy, r: Math.max(2, r * 0.045), color: INK });
}

/** "__ : __" answer boxes centered at cx, baseline y. */
function answerBoxes(items: Item[], cx: number, y: number, s: number) {
  const bw = s * 1.5, bh = s * 1.25, gap = s * 0.7;
  items.push({ kind: 'path', d: box(cx - gap / 2 - bw, y - bh, bw, bh, 5), color: INK, width: 1.1 });
  items.push({ kind: 'path', d: box(cx + gap / 2, y - bh, bw, bh, 5), color: INK, width: 1.1 });
  items.push({ kind: 'text', x: cx, y: y - bh * 0.24, size: s, text: ':', color: INK, align: 'center' });
}

function shuffle<T>(a: T[], rand: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

export function buildClockPage(o: ClockOptions): Page {
  const { w, h } = PAPER[o.paper];
  const items: Item[] = [];
  const rand = rng(`clock-${o.kind}-${o.level}-${o.seed}`);
  const lv = CLOCK_LEVELS.find((x) => x.v === o.level)!;
  header(items, w);
  let key = '';

  if (o.kind === 'read' || o.kind === 'draw') {
    const read = o.kind === 'read';
    const top = instruction(items, w, read ? 'What time is it?' : 'Draw the hands',
      read ? 'Look at the short hour hand and the long minute hand. Write the time in the boxes.'
        : 'Draw a short hour hand and a long minute hand to show each time.');
    const cols = 3, rows = 3;
    const t = times(o.level, cols * rows, rand);
    const gTop = top + 8, gBot = h - M - 34;
    const cw = (w - 2 * M) / cols, ch = (gBot - gTop) / rows;
    const r = Math.min(cw * 0.36, (ch - 52) / 2);
    t.forEach(([hh, mm], i) => {
      const c = i % cols, rr = Math.floor(i / cols);
      const cx = M + c * cw + cw / 2, cy = gTop + rr * ch + 6 + r;
      drawClock(items, cx, cy, r, read ? [hh, mm] : undefined);
      const by = cy + r + 38;
      if (read) answerBoxes(items, cx, by, 20);
      else items.push({ kind: 'text', x: cx, y: by - 6, size: 22, text: timeText(hh, mm), color: INK, align: 'center' });
    });
    if (read) key = `Answers: ${t.map(([hh, mm]) => timeText(hh, mm)).join(', ')}.`;
  } else {
    const n = 5;
    const t = times(o.level, n, rand);
    const order = shuffle(t.map((_, i) => i), rand);
    const top = instruction(items, w, 'Match the times', 'Read each clock. Draw a line to the time it shows.');
    const gTop = top + 6, gBot = h - M - 34, rowH = (gBot - gTop) / n;
    const r = Math.min(rowH * 0.42, 58);
    t.forEach(([hh, mm], i) => {
      const cy = gTop + rowH * i + rowH / 2;
      drawClock(items, M + 10 + r, cy, r, [hh, mm]);
      items.push({ kind: 'dot', cx: M + 2 * r + 36, cy, r: 4, color: INK });
      items.push({ kind: 'dot', cx: w - M - 150, cy, r: 4, color: INK });
      const [oh, om] = t[order[i]];
      items.push({ kind: 'path', d: box(w - M - 130, cy - 26, 120, 52, 10), color: INK, width: 1.2 });
      items.push({ kind: 'text', x: w - M - 70, y: cy + 11, size: 30, text: timeText(oh, om), color: INK, align: 'center' });
    });
    key = `Answers, top to bottom: ${t.map(([hh, mm]) => timeText(hh, mm)).join(', ')}.`;
  }
  if (key) items.push({ kind: 'text', x: M, y: h - M - 4, size: 8, text: key, color: COLORS.quiet, align: 'left' });
  footer(items, w, h, o.credit, `Telling time: ${lv.label.toLowerCase()}`);
  return { w, h, items };
}
