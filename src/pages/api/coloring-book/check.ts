import type { APIRoute } from 'astro';
import { json } from '../../../lib/server/session';
import { readColoringBook } from '../../../lib/server/coloringBook';

export const prerender = false;

// GET /api/coloring-book/check/?t=TOKEN: confirms an emailed coloring book link is genuine before a device keeps it.
export const GET: APIRoute = async ({ url }) => {
  let r: ReturnType<typeof readColoringBook> = null;
  try { r = readColoringBook(url.searchParams.get('t')); } catch (e) { console.error('coloring book check failed', (e as Error).message); return json(503, { ok: false, error: 'unavailable' }); }
  if (!r) return json(400, { ok: false, error: 'invalid' });
  return json(200, { ok: true, bookId: r.book.id });
};
