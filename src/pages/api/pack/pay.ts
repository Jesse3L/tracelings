import type { APIRoute } from 'astro';
import { payConfig, payItemInPlace, cardMessage } from '../../../lib/server/square';
import { json, cleanEmail, sameOrigin } from '../../../lib/server/session';
import { notify, placeFrom } from '../../../lib/server/notify';
import { recordEvent } from '../../../lib/server/events';
import { addSignup } from '../../../lib/server/email';
import { signPack, emailPackLink } from '../../../lib/server/pack';
import { PACKS } from '../../../lib/pack';

export const prerender = false;

// POST /api/pack/pay/ {packId, email, sourceId, verificationToken?}: buys one worksheet pack (one time, price from
// lib/pack.ts) with the in-page Square card form. The child's name never comes here; the browser builds the PDF.
export const POST: APIRoute = async ({ request, url }) => {
  if (!sameOrigin(request, url)) return json(403, { error: 'bad_origin' });
  if (!(await payConfig().catch(() => null))) return json(503, { error: 'not_configured' });
  const body = await request.json().catch(() => ({}));
  const pack = typeof body?.packId === 'string' && Object.hasOwn(PACKS, body.packId) ? PACKS[body.packId] : undefined;
  if (!pack) return json(400, { error: 'invalid_pack' });
  const email = cleanEmail(body?.email);
  if (!email) return json(400, { error: 'invalid_email', message: 'Check the email address; your download link goes there.' });
  const sourceId = typeof body?.sourceId === 'string' && /^[A-Za-z0-9:_\-]{8,256}$/.test(body.sourceId) ? body.sourceId : '';
  if (!sourceId) return json(400, { error: 'invalid_source', message: 'The card form expired. Re-enter the card and try again.' });
  const verificationToken = typeof body?.verificationToken === 'string' && body.verificationToken.length < 1024 ? body.verificationToken : undefined;
  try {
    const orderId = await payItemInPlace({ name: `Tracelings ${pack.title}`, cents: pack.cents, note: `Tracelings ${pack.title} (one time, printable PDF)` }, sourceId, email, verificationToken);
    const token = signPack(pack.id, orderId);
    console.log('pack pay ok', pack.id, orderId);
    await Promise.all([
      emailPackLink(email, pack, token),
      addSignup(email, 'worksheet-pack').catch(() => null),
      recordEvent('checkouts', { plan: pack.title }),
      notify('Worksheet pack sold', `$${(pack.cents / 100).toFixed(2)} ${pack.title}.${placeFrom(request) ? `\nFrom: ${placeFrom(request)}` : ''}`, 'books', { event: 'pack_bought', pack: pack.id, place: placeFrom(request) || null }),
    ]);
    return json(200, { ok: true, token });
  } catch (e) {
    const { code, message } = cardMessage(e);
    console.error('pack pay failed', (e as Error).message, code);
    return json(402, { error: 'payment_failed', code, message });
  }
};
