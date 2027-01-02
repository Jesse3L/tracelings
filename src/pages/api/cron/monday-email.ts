import type { APIRoute } from 'astro';
import { cronAuthorized } from './daily-digest';
import { json } from '../../../lib/server/session';
import { squareConfigured } from '../../../lib/server/square';
import { resendConfigured } from '../../../lib/server/resend';
import { programFamilies } from '../../../lib/server/members';
import { runMonday } from '../../../lib/server/mondayEmail';

export const prerender = false;

// Mondays (vercel.json, 13:00 UTC: 7 or 8am Central), after the night job has moved the plans on. Sends nothing unless
// MEMBER_MONDAY_EMAIL is set (see lib/server/mondayEmail.ts).
export const GET: APIRoute = async ({ request }) => {
  if (!cronAuthorized(request.headers.get('authorization'))) return json(401, { error: 'unauthorized' });
  if (!squareConfigured() || !resendConfigured()) return json(503, { error: 'not_configured' });
  try {
    const r = await runMonday(programFamilies);
    console.log('monday email', JSON.stringify(r));
    return json(200, r);
  } catch (e) {
    console.error('monday email failed', (e as Error).message);
    return json(500, { error: 'failed' });
  }
};
