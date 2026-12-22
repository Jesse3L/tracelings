import type { APIRoute } from 'astro';
import { json } from '../../../lib/server/session';
import { readPack } from '../../../lib/server/pack';

export const prerender = false;

// GET /api/pack/check/?t=TOKEN: confirms an emailed pack link is genuine before a device keeps it.
export const GET: APIRoute = async ({ url }) => {
  let r: ReturnType<typeof readPack> = null;
  try { r = readPack(url.searchParams.get('t')); } catch (e) { console.error('pack check failed', (e as Error).message); return json(503, { ok: false, error: 'unavailable' }); }
  if (!r) return json(400, { ok: false, error: 'invalid' });
  return json(200, { ok: true, packId: r.pack.id });
};
