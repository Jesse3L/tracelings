// Worksheet packs: a big set of printable pages bought once and downloaded as one PDF (built in the buyer's browser by
// lib/kinderPack.ts). The buyer's browser keeps the signed receipt from the server; its body ({p: pack id}) is
// readable here without the secret, the same way coloring book receipts work.

export interface WorksheetPack {
  id: string;
  title: string;
  cents: number;
  /** Page counts per paper size. scripts/render-kinder-pack.mts fails when they no longer match the PDF. */
  pages: { letter: number; a4: number };
  path: string;
}

export const PACKS: Record<string, WorksheetPack> = {
  kindergarten: {
    id: 'kindergarten',
    title: 'Kindergarten Reading and Math Pack',
    cents: 900,
    pages: { letter: 179, a4: 178 },
    path: '/kindergarten-worksheet-pack/',
  },
};

export const packPrice = (p: WorksheetPack) => `$${p.cents % 100 ? (p.cents / 100).toFixed(2) : p.cents / 100}`;

const KEY = 'tl-packs';

function tokens(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter((t) => typeof t === 'string') : []; } catch { return []; }
}
const packIdOf = (token: string): string | null => {
  try { const v = JSON.parse(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); return typeof v?.p === 'string' ? v.p : null; } catch { return null; }
};

/** Keeps a receipt from /api/pack/pay/ or an emailed link on this device. */
export function savePackToken(token: string) {
  try { localStorage.setItem(KEY, JSON.stringify([token, ...tokens().filter((t) => t !== token)].slice(0, 12))); } catch { /* private mode: the emailed link still works */ }
}
/** The saved receipt for a pack on this device, or null. */
export function ownedPackToken(packId: string): string | null {
  if (typeof window === 'undefined') return null;
  return tokens().find((t) => packIdOf(t) === packId) ?? null;
}

/** Sample pages shown on the sales page (page numbers are US Letter). scripts/make-pack-previews.mts draws them. */
export const PACK_SAMPLES = [
  { page: 1, file: 'cover', label: 'Cover to color', alt: 'Pack cover with the name Emma in big bubble letters and stars to color' },
  { page: 5, file: 'word-family-tracing', label: 'Trace the words', alt: 'Tracing page for -at words: cat, bat, hat, mat, rat, sat and pat on handwriting lines' },
  { page: 8, file: 'word-family-house', label: 'Word family house', alt: 'Word family house for -at with boxes for the first letter and lines to write each word' },
  { page: 9, file: 'word-slider', label: 'Word slider', alt: 'Cut-out word slider for -at with a letter strip c, b, h, m, r, s, p' },
  { page: 106, file: 'sight-word-tracing', label: 'Sight word tracing', alt: 'Sight word tracing page with all, am, are, at, ate, be and black' },
  { page: 114, file: 'sight-word-flash-cards', label: 'Flash cards', alt: 'Eight cut-out sight word flash cards: all, am, are, at, ate, be, black and brown' },
  { page: 128, file: 'make-10', label: 'Make 10', alt: 'Make 10 math page with partly filled ten frames and boxes for the missing number' },
  { page: 167, file: 'add-or-subtract', label: 'Add or subtract', alt: 'Math page mixing picture addition and subtraction within 10' },
  { page: 174, file: 'word-problems', label: 'Word problems', alt: 'Addition word problems within 10 with dinosaurs to count' },
  { page: 178, file: 'answer-key', label: 'Answer key', alt: 'Answer key listing the answers for each math page by page number' },
] as const;
