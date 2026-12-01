import type { APIRoute } from 'astro';
import { squareConfigured, customersByEmail, activeMembership } from '../../../lib/server/square';
import { json, sameOrigin, readLinkToken, setSession } from '../../../lib/server/session';
import { markMember } from '../../../lib/server/email';
import { claimOnce } from '../../../lib/server/once';
import { rateLimited, clientIp } from '../../../lib/server/programApi';

export const prerender = false;

// Spends an emailed sign-in link (see /api/member/email-link) and signs this browser in.
export const POST: APIRoute = async ({ request, url, cookies }) => {
  if (!sameOrigin(request, url)) return json(403, { error: 'bad_origin' });
  if (!squareConfigured()) return json(503, { error: 'not_configured' });
  if (rateLimited('link-use-ip', clientIp(request), 20, 10 * 60_000)) return json(429, { error: 'too_many_attempts' });
  const body = await request.json().catch(() => ({}));
  let t: ReturnType<typeof readLinkToken>;
  try { t = readLinkToken(body?.token); } catch { return json(503, { error: 'not_configured' }); }
  if (t === 'expired') return json(410, { error: 'expired' });
  if (!t) return json(400, { error: 'bad_link' });

  const claim = await claimOnce(`signin-link/${t.nonce}`);
  if (claim === 'seen') return json(410, { error: 'used' });
  // 'unavailable': the link is still signed and short-lived, so sign-in goes ahead rather than locking members out.

  try {
    const cids = (await customersByEmail(t.email)).map((c) => c.id);
    const sub = (await activeMembership(cids)) ?? (await activeMembership(cids, 'club'));
    if (!sub) return json(404, { error: 'not_found' });
    setSession(cookies, t.email, cids);
    await markMember(t.email);
    return json(200, { ok: true });
  } catch (e) {
    console.error('link sign-in failed', (e as Error).message);
    return json(502, { error: 'lookup_failed' });
  }
};
