// Coloring books: a themed set of coloring pages bought once ($5), downloaded as one PDF with a cover that carries
// the child's name, and colorable on a tablet or phone with the on-screen crayons. The single pages stay free.
// The buyer's browser keeps the signed receipt from the server; its body ({b: book id}) is readable here without the
// secret, the same way the 30-day pass keeps its expiry.

export interface ColoringBook {
  id: string;
  title: string;
  cents: number;
  /** Coloring collections (src/data/coloring-plan.json) whose pages make up the book, in order. */
  collections: string[];
  path: string;
}

export const COLORING_BOOKS: Record<string, ColoringBook> = {
  christmas: {
    id: 'christmas',
    title: 'Christmas Coloring Book',
    cents: 500,
    collections: ['christmas-coloring-pages', 'winter-coloring-pages'],
    path: '/christmas-coloring-book/',
  },
};

export const bookForCollection = (slug: string): ColoringBook | undefined =>
  Object.values(COLORING_BOOKS).find((b) => b.collections.includes(slug));

const KEY = 'tl-coloring-books';

function tokens(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter((t) => typeof t === 'string') : []; } catch { return []; }
}

const bookIdOf = (token: string): string | null => {
  try { const v = JSON.parse(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); return typeof v?.b === 'string' ? v.b : null; } catch { return null; }
};

/** Keeps a receipt from /api/coloring-book/pay/ or an emailed link on this device. */
export function saveBookToken(token: string) {
  try {
    const list = tokens().filter((t) => t !== token);
    localStorage.setItem(KEY, JSON.stringify([token, ...list].slice(0, 12)));
  } catch { /* private mode: the emailed link still works */ }
}

/** The saved receipt for a book on this device, or null. */
export function ownedBookToken(bookId: string): string | null {
  if (typeof window === 'undefined') return null;
  return tokens().find((t) => bookIdOf(t) === bookId) ?? null;
}

/** Nov 1 to Dec 25: Christmas offers show on the coloring pages. */
export const christmasSeason = (d = new Date()) => d.getMonth() === 10 || (d.getMonth() === 11 && d.getDate() <= 25);
