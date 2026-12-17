import { buildSheet, rowKinds, type LineSize, type Page, type Paper } from './sheet';

export type AlphabetCase = 'both' | 'upper' | 'lower';
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');
const CAP: Record<LineSize, number> = { large: 64, medium: 46, small: 32 };

/** Keeps letters on the first `n` rows only, so a short last page ends with empty handwriting lines instead of repeats. */
function keepRows(page: Page, n: number, size: LineSize): Page {
  const cap = CAP[size];
  const gap = Math.max(16, cap * 0.42);
  const cutoff = 92 + n * (cap * 1.5 + gap) - gap / 2;
  const yOf = (d: string) => Number(d.replace(/^[A-Z]/, '').split(' ')[1]);
  return {
    ...page,
    items: page.items.filter((it) => (it.kind === 'path' ? yOf(it.d) < cutoff : it.kind === 'dot' ? it.cy < cutoff : true)),
  };
}

export function buildAlphabetPages(letterCase: AlphabetCase, size: LineSize, paper: Paper, startDots: boolean, credit: boolean): Page[] {
  const rows = ALPHABET.map((l) => (letterCase === 'upper' ? l.toUpperCase() : letterCase === 'lower' ? l : `${l.toUpperCase()} ${l}`));
  const perPage = Math.max(1, rowKinds({ size, paper, practice: 'trace', modelRow: false }).length);
  const out: Page[] = [];
  for (let i = 0; i < rows.length; i += perPage) {
    const chunk = rows.slice(i, i + perPage);
    // Trace rows read rowTexts[1..], so index 0 is padding. A one-letter chunk is passed alone so every row gets that letter.
    const page = buildSheet({ name: '', style: 'capital', size, paper, practice: 'trace', startDots, modelRow: false, credit, rowTexts: chunk.length === 1 ? chunk : [chunk[0], ...chunk] });
    out.push(chunk.length < perPage ? keepRows(page, chunk.length, size) : page);
  }
  return out;
}

