import type { APIRoute } from 'astro';
import { squareConfigured, customersByEmail, activeMembership, lockedRenewal } from '../../../lib/server/square';
import { json, cleanEmail, sameOrigin, makeLinkToken, LINK_MINUTES } from '../../../lib/server/session';
import { rs, resendConfigured } from '../../../lib/server/resend';
import { rateLimited, clientIp } from '../../../lib/server/programApi';

export const prerender = false;

const FROM = 'Tracelings <hello@tracelings.com>';

// Emails a one-time sign-in link to a member (program or Storybook Club). The link opens /account/?signin=TOKEN;
// the account page then POSTs the token to /api/member/link, so an email scanner that only opens links can't spend it.
export const POST: APIRoute = async ({ request, url }) => {
  if (!sameOrigin(request, url)) return json(403, { error: 'bad_origin' });
  if (!squareConfigured() || !resendConfigured()) return json(503, { error: 'not_configured' });
  const body = await request.json().catch(() => ({}));
  const email = cleanEmail(body?.email);
  if (!email) return json(400, { error: 'invalid_email' });
  if (rateLimited('link-ip', clientIp(request), 10, 15 * 60_000)) return json(429, { error: 'too_many_attempts' });
  if (rateLimited('link-email', email, 3, 15 * 60_000)) return json(429, { error: 'too_many_attempts' });

  try {
    const cids = (await customersByEmail(email)).map((c) => c.id);
    const sub = (await activeMembership(cids)) ?? (await activeMembership(cids, 'club'));
    if (!sub) {
      // Paused for an unpaid renewal: point them at Square's pay page instead of "not found".
      const locked = await lockedRenewal(cids).catch(() => undefined);
      if (locked) return json(402, { error: 'past_due', payUrl: locked.payUrl });
      return json(404, { error: 'not_found' });
    }

    const link = `${url.origin}/account/?signin=${encodeURIComponent(makeLinkToken(email))}`;
    const html = `<!doctype html><html><body style="margin:0;background:#fff8ec;font-family:Arial,Helvetica,sans-serif;color:#2b2b2b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:480px;background:#ffffff;border-radius:18px;border:3px dashed #ffb347" cellpadding="0" cellspacing="0"><tr><td style="padding:28px 26px;text-align:center">
<p style="font-size:40px;margin:0">✏️🌈</p>
<h1 style="font-size:24px;margin:12px 0 8px;color:#2f5fc4">Here’s your magic sign-in link!</h1>
<p style="font-size:16px;line-height:1.5;margin:0 0 22px">Tap the big button to hop back into your Tracelings account. No password needed.</p>
<a href="${link}" style="display:inline-block;background:#5b86d9;color:#ffffff;text-decoration:none;font-weight:bold;font-size:18px;padding:14px 28px;border-radius:999px">Sign me in</a>
<p style="font-size:13px;line-height:1.5;color:#777;margin:22px 0 0">This link works once and expires in ${LINK_MINUTES} minutes. Didn’t ask for it? You can ignore this email.</p>
</td></tr></table>
<p style="font-size:12px;color:#999;margin:16px 0 0">Tracelings · tracelings.com</p>
</td></tr></table></body></html>`;
    const text = `Here's your Tracelings sign-in link:\n\n${link}\n\nIt works once and expires in ${LINK_MINUTES} minutes. Didn't ask for it? You can ignore this email.`;
    await rs('/emails', { body: { from: FROM, to: [email], subject: 'Your Tracelings sign-in link ✏️', html, text }, timeoutMs: 8000 });
    return json(200, { ok: true, sent: true });
  } catch (e) {
    console.error('email-link failed', (e as Error).message);
    return json(502, { error: 'send_failed' });
  }
};
