import type { APIRoute } from 'astro';
import { cronAuthorized } from './daily-digest';
import { json } from '../../../lib/server/session';
import { squareConfigured } from '../../../lib/server/square';
import { programFamilies } from '../../../lib/server/members';
import { runNightly } from '../../../lib/server/programWeekly';

export const prerender = false;

// Every night (vercel.json, 08:10 UTC: 2 or 3am Central). Moves plans on once a week and writes the coming stories.
// Sends no email. The log and the answer hold counts only.
export const GET: APIRoute = async ({ request }) => {
  if (!cronAuthorized(request.headers.get('authorization'))) return json(401, { error: 'unauthorized' });
  if (!squareConfigured()) return json(503, { error: 'not_configured' });
  try {
    const r = await runNightly(await programFamilies());
    console.log('program nightly', JSON.stringify(r));
    return json(200, r);
  } catch (e) {
    console.error('program nightly failed', (e as Error).message);
    return json(500, { error: 'failed' });
  }
};
