// Worksheet pack receipts: a signed token naming the pack and the Square order that paid for it. The buyer's browser
// keeps it, and the emailed link carries it to other devices. No name or child data is in it.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { rs, resendConfigured } from './resend';
import { SITE } from '../../config';
import { PACKS, type WorksheetPack } from '../pack';

const env = (k: string): string | undefined => (import.meta.env as Record<string, string | undefined>)[k] ?? process.env[k];
const secret = () => {
  const s = env('SESSION_SECRET');
  if (!s || s.length < 32) throw new Error('SESSION_SECRET missing');
  return s;
};
const sig = (data: string) => createHmac('sha256', secret()).update('pack:' + data).digest('base64url').slice(0, 32);

export function signPack(packId: string, orderId: string): string {
  const data = Buffer.from(JSON.stringify({ p: packId, o: orderId })).toString('base64url');
  return `${data}.${sig(data)}`;
}

export function readPack(token: unknown): { pack: WorksheetPack; orderId: string } | null {
  if (typeof token !== 'string' || token.length > 400) return null;
  const [data, s] = token.split('.');
  if (!data || !s) return null;
  const good = Buffer.from(sig(data)), given = Buffer.from(s);
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null;
  try {
    const v = JSON.parse(Buffer.from(data, 'base64url').toString());
    const pack = typeof v?.p === 'string' ? PACKS[v.p] : undefined;
    return pack && typeof v?.o === 'string' ? { pack, orderId: v.o } : null;
  } catch { return null; }
}

/** Emails the buyer a link that opens the pack on any phone, tablet or computer. Best effort, never throws. */
export async function emailPackLink(email: string, pack: WorksheetPack, token: string): Promise<boolean> {
  if (!resendConfigured()) return false;
  const url = `${SITE.url}${pack.path}?t=${encodeURIComponent(token)}`;
  try {
    await rs('/emails', {
      timeoutMs: 4000,
      idempotencyKey: `pack-${token.slice(-24)}`,
      body: {
        from: 'Tracelings <hello@tracelings.com>', to: [email], reply_to: SITE.email,
        subject: `Your ${pack.title} is ready`,
        text: `Thank you!\n\nYour ${pack.title} is ready. Open this link on any device to download the PDF, as often as you need, with a different name each time if you like:\n${url}\n\nKeep this email so you can find the link again. Tip: print a few pages at a time. Page 2 of the pack lists what is on each page.\n\nThis was a one-time payment. Nothing renews.\n\nTracelings\n${SITE.domain}`,
        html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#34405a;max-width:520px"><p>Thank you!</p><p>Your <b>${pack.title}</b> is ready. Open this link on any device to download the PDF, as often as you need, with a different name each time if you like.</p><p><a href="${url}" style="display:inline-block;background:#f5c443;color:#1f2a44;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Open my pack</a></p><p>Keep this email so you can find the link again. Tip: print a few pages at a time. Page 2 of the pack lists what is on each page.</p><p>This was a one-time payment. Nothing renews.</p><p>Tracelings<br>${SITE.domain}</p></div>`,
      },
    });
    return true;
  } catch (e) {
    console.error('pack email failed', (e as Error).message);
    return false;
  }
}
