// One page model drives both the on-screen preview (SVG) and the PDF, so they always match.
// All coordinates are PDF points with the origin at the top-left of the page (y grows downward).
import { GLYPHS, LETTER_GAP, SPACE_W, type Glyph, type Stroke } from './glyphs';
import { SITE } from '../config';

export type LetterStyle = 'capital' | 'caps' | 'lower';
export type LineSize = 'large' | 'medium' | 'small';
export type Paper = 'letter' | 'a4';
export type Practice = 'trace' | 'trace-write';

export interface SheetOptions {
  name: string;
  style: LetterStyle;
  size: LineSize;
  paper: Paper;
  practice: Practice;
  startDots: boolean;
  modelRow: boolean;
  credit: boolean;
  /** Fixed row texts (letter and number sheets). Row 0 is the model row; trace rows cycle through the rest. */
  rowTexts?: string[];
}

export type Item =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; width: number; dash?: number[] }
  | { kind: 'path'; d: string; color: string; width: number; dash?: number[]; fill?: string; evenOdd?: boolean }
  | { kind: 'dot'; cx: number; cy: number; r: number; color: string }
  | { kind: 'text'; x: number; y: number; size: number; text: string; color: string; align: 'left' | 'center' | 'right'; rotate?: number } // rotate: degrees clockwise around (x, y)
  // A raster picture (PNG or JPEG) drawn into the box x, y, w, h (top-left origin). src is its public URL; the PDF
  // embeds the bytes loaded with loadImages (render.ts), the on-screen SVG links the URL.
  | { kind: 'image'; x: number; y: number; w: number; h: number; src: string };

export interface Page {
  w: number; h: number; items: Item[];
  /** The answers in reading order, on pages that have right answers (the paid pack prints them as an answer key). Never drawn on the page itself. */
  answers?: string[];
}

export const PAPER: Record<Paper, { w: number; h: number }> = {
  letter: { w: 612, h: 792 },
  a4: { w: 595.28, h: 841.89 },
};

const CAP: Record<LineSize, number> = { large: 64, medium: 46, small: 32 };

export const COLORS = {
  guide: '#5b86d9',
  mid: '#e46a72',
  desc: '#c9d6f0',
  model: '#34405a',
  trace: '#9ba4b8',
  start: '#2f9e6b',
  ink: '#34405a',
  quiet: '#8a93a6',
};

// Letters that don't split into a base letter plus an accent under NFD, and look-alike punctuation.
const LATIN_SPECIAL: Record<string, string> = {
  'ß': 'ss', 'ẞ': 'SS', 'æ': 'ae', 'Æ': 'AE', 'œ': 'oe', 'Œ': 'OE', 'ø': 'o', 'Ø': 'O', 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D',
  'ð': 'd', 'Ð': 'D', 'þ': 'th', 'Þ': 'Th', 'ı': 'i', 'ħ': 'h', 'Ħ': 'H', 'ŀ': 'l', 'Ŀ': 'L', 'ŧ': 't', 'Ŧ': 'T', 'ĸ': 'k', 'ſ': 's',
  '\u2018': "'", '\u2019': "'", '\u02bc': "'", '`': "'", '\u00b4': "'", '\u2010': '-', '\u2011': '-', '\u2013': '-', '\u2014': '-',
};

/** Accented Latin letters to their plain base letter (José → Jose, Núñez → Nunez, Søren → Soren). Other characters pass through. */
export function toLatin(raw: string): string {
  return [...raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')].map((c) => LATIN_SPECIAL[c] ?? c).join('');
}

/** A name cleaned to what the tracing letters can draw: A to Z, digits, spaces, apostrophes and hyphens. */
export function cleanName(raw: string, max = 24): string {
  return toLatin(raw)
    .replace(/[^A-Za-z0-9 '-]/g, '')
    .replace(/\s*-\s*/g, '-').replace(/'+/g, "'").replace(/-+/g, '-')
    .replace(/\s+/g, ' ').trim()
    .replace(/(^|\s)['-]+|['-]+(?=\s|$)/g, '$1')
    .slice(0, max).trim();
}

/** A note for the tool UI when a typed name can't be traced as typed, or null when it can. */
export function nameNote(raw: string, punctuation = "'-"): string | null {
  if (!raw.trim()) return null;
  if (!/[A-Za-z0-9]/.test(toLatin(raw))) return 'Our tracing letters are A to Z, so this name can’t be traced yet. The sheet shows a placeholder for now. You can type the name in English letters instead.';
  const ok = new RegExp(`[^A-Za-z0-9\\s${punctuation.replace(/[-\]\\^]/g, '\\$&')}]`);
  if (ok.test(toLatin(raw))) return 'Some characters can’t be traced and were left out. Letters A to Z, numbers, apostrophes and hyphens work.';
  return null;
}

/** Capital first: the first letter of each word becomes a capital and the rest stays as typed (McKenzie, DeShawn,
 *  Mary-Kate). A word typed all in capitals (MIA) or all in lowercase (mia) becomes Mia. */
function capitalFirst(word: string): string {
  if (!word) return word;
  const letters = word.replace(/[^A-Za-z]/g, '');
  const allCaps = letters.length > 1 && letters === letters.toUpperCase();
  const fix = (part: string) => (part ? part[0].toUpperCase() + (allCaps ? part.slice(1).toLowerCase() : part.slice(1)) : part);
  // Each part of a hyphenated name gets its own capital (mary-kate → Mary-Kate).
  return word.split('-').map(fix).join('-');
}

export function styleName(raw: string, style: LetterStyle): string {
  const clean = cleanName(raw);
  if (style === 'caps') return clean.toUpperCase();
  if (style === 'lower') return clean.toLowerCase();
  return clean.split(' ').map(capitalFirst).join(' ');
}

// Punctuation that sight words need (don't). Kept here so the letter set in glyphs.ts stays A to Z, a to z, 0 to 9.
const EXTRA_GLYPHS: Record<string, Glyph> = {
  "'": { w: 0.02, strokes: [[['M', 0, -1], ['L', 0, -0.8]]] },
  '\u2019': { w: 0.02, strokes: [[['M', 0, -1], ['L', 0, -0.8]]] },
  // Sentence punctuation for the word tracing tool.
  '.': { w: 0.04, strokes: [], dots: [[0.02, -0.03]] },
  ',': { w: 0.06, strokes: [[['M', 0.05, -0.05], ['L', 0, 0.13]]] },
  '!': { w: 0.02, strokes: [[['M', 0, -1], ['L', 0, -0.28]]], dots: [[0, -0.03]] },
  '?': { w: 0.4, strokes: [[['M', 0, -0.78], ['C', 0, -1.03, 0.4, -1.03, 0.4, -0.78], ['C', 0.4, -0.58, 0.2, -0.55, 0.2, -0.3]]], dots: [[0.2, -0.03]] },
  '-': { w: 0.28, strokes: [[['M', 0, -0.27], ['L', 0.28, -0.27]]] },
  // Colon and semicolon, for Bible verse copywork.
  ':': { w: 0.04, strokes: [], dots: [[0.02, -0.45], [0.02, -0.03]] },
  ';': { w: 0.06, strokes: [[['M', 0.05, -0.05], ['L', 0, 0.13]]], dots: [[0.05, -0.45]] },
};
export const glyphFor = (ch: string): Glyph | undefined => GLYPHS[ch] ?? EXTRA_GLYPHS[ch];

export interface Placed { ch: string; x: number }

export function layoutWord(text: string): { placed: Placed[]; width: number } {
  const placed: Placed[] = [];
  let x = 0;
  for (const ch of text) {
    if (ch === ' ') { x += SPACE_W; continue; }
    const g = glyphFor(ch);
    if (!g) continue;
    placed.push({ ch, x });
    x += g.w + LETTER_GAP;
  }
  return { placed, width: Math.max(0, x - LETTER_GAP) };
}

const f = (n: number) => (Math.round(n * 100) / 100).toString();

export function strokeToPath(s: Stroke, ox: number, base: number, cap: number): string {
  return s
    .map((c) => {
      if (c[0] === 'M' || c[0] === 'L') return `${c[0]}${f(ox + c[1] * cap)} ${f(base + c[2] * cap)}`;
      return `C${f(ox + c[1] * cap)} ${f(base + c[2] * cap)} ${f(ox + c[3] * cap)} ${f(base + c[4] * cap)} ${f(ox + c[5] * cap)} ${f(base + c[6] * cap)}`;
    })
    .join(' ');
}

export type RowKind = 'model' | 'trace' | 'blank';

/** Which rows a sheet gets for a given letter height. Word sheets use it to know how many words fit on a page. */
export function rowKinds(o: Pick<SheetOptions, 'size' | 'paper' | 'practice' | 'modelRow'>, cap = CAP[o.size]): RowKind[] {
  const { h } = PAPER[o.paper];
  const m = 40;
  const pitch = cap * 1.5 + Math.max(16, cap * 0.42);
  const top0 = 92;
  const bottom = h - m - 22;
  const rowCount = Math.max(1, Math.floor((bottom - top0 - cap * 1.5) / pitch) + 1);
  const kinds: RowKind[] = [];
  for (let i = 0; i < rowCount; i++) kinds.push('trace');
  if (o.modelRow) kinds[0] = 'model';
  if (o.practice === 'trace-write' && rowCount >= 3) {
    const blanks = rowCount >= 6 ? 2 : 1;
    for (let i = rowCount - blanks; i < rowCount; i++) kinds[i] = 'blank';
  }
  return kinds;
}

export function buildSheet(o: SheetOptions): Page {
  const { w, h } = PAPER[o.paper];
  const m = 40;
  const items: Item[] = [];
  const name = styleName(o.name, o.style) || (o.style === 'caps' ? 'NAME' : o.style === 'lower' ? 'name' : 'Name');
  const texts = o.rowTexts?.length ? o.rowTexts : [name];
  const layouts = texts.map((t) => layoutWord(t));
  const unitsW = Math.max(...layouts.map((l) => l.width), 0.1);

  // Header: name and date lines for the child's work.
  items.push({ kind: 'text', x: m, y: 56, size: 11, text: 'Name', color: COLORS.ink, align: 'left' });
  items.push({ kind: 'line', x1: m + 36, y1: 58, x2: m + 250, y2: 58, color: COLORS.quiet, width: 0.75 });
  items.push({ kind: 'text', x: w - m - 168, y: 56, size: 11, text: 'Date', color: COLORS.ink, align: 'left' });
  items.push({ kind: 'line', x1: w - m - 136, y1: 58, x2: w - m, y2: 58, color: COLORS.quiet, width: 0.75 });

  const inset = 14;
  const avail = w - 2 * m - 2 * inset;
  let cap = CAP[o.size];
  if (unitsW * cap > avail) cap = avail / unitsW; // long names shrink to fit one row

  // Short texts repeat across the row for more practice.
  const repeatGap = 0.9 * cap;
  const rowLayout = (i: number, kind: RowKind) => {
    const idx = texts.length === 1 ? 0 : kind === 'model' ? 0 : 1 + ((i - (o.modelRow ? 1 : 0)) % (texts.length - 1));
    const lay = layouts[idx];
    const oneW = lay.width * cap;
    const reps = Math.max(1, Math.floor((avail + repeatGap) / (oneW + repeatGap)));
    return { placed: lay.placed, oneW, reps };
  };

  const pitch = cap * 1.5 + Math.max(16, cap * 0.42);
  const top0 = 92;
  const kinds = rowKinds(o, cap);

  const strokeW = { model: Math.max(2, cap * 0.055), trace: Math.max(1.4, cap * 0.042) };
  const dash = [Math.max(2.2, cap * 0.075), Math.max(1.8, cap * 0.06)];

  kinds.forEach((kind, i) => {
    const yTop = top0 + i * pitch;
    const yMid = yTop + cap * 0.5;
    const yBase = yTop + cap;
    const yDesc = yTop + cap * 1.5;
    const x1 = m, x2 = w - m;
    items.push({ kind: 'line', x1, y1: yTop, x2, y2: yTop, color: COLORS.guide, width: 1 });
    items.push({ kind: 'line', x1, y1: yMid, x2, y2: yMid, color: COLORS.mid, width: 0.9, dash: [4, 3] });
    items.push({ kind: 'line', x1, y1: yBase, x2, y2: yBase, color: COLORS.guide, width: 1.2 });
    items.push({ kind: 'line', x1, y1: yDesc, x2, y2: yDesc, color: COLORS.desc, width: 0.7 });
    if (kind === 'blank') return;

    const color = kind === 'model' ? COLORS.model : COLORS.trace;
    const sw = kind === 'model' ? strokeW.model : strokeW.trace;
    const d = kind === 'trace' ? dash : undefined;
    const { placed, oneW, reps } = rowLayout(i, kind);
    const totalW = reps * oneW + (reps - 1) * repeatGap;
    const startX = m + inset + (reps === 1 ? 0 : (avail - totalW) / 2);

    for (let r = 0; r < reps; r++) {
      const ox0 = startX + r * (oneW + repeatGap);
      for (const p of placed) {
        const g = glyphFor(p.ch)!;
        const ox = ox0 + p.x * cap;
        for (const s of g.strokes) {
          items.push({ kind: 'path', d: strokeToPath(s, ox, yBase, cap), color, width: sw, dash: d });
        }
        for (const [dx, dy] of g.dots ?? []) {
          items.push({ kind: 'dot', cx: ox + dx * cap, cy: yBase + dy * cap, r: sw * 0.95, color });
        }
        if (kind === 'trace' && o.startDots) {
          for (const s of g.strokes) {
            const c0 = s[0];
            items.push({ kind: 'dot', cx: ox + c0[1] * cap, cy: yBase + c0[2] * cap, r: Math.max(1.9, cap * 0.045), color: COLORS.start });
          }
        }
      }
    }
  });

  if (o.credit) {
    items.push({ kind: 'text', x: w / 2, y: h - m + 14, size: 8, text: `Free printable from ${SITE.domain}`, color: COLORS.quiet, align: 'center' });
  }
  return { w, h, items };
}
