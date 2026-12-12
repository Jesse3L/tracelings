// Coloring book receipts: a signed token naming the book and the Square order that paid for it. The buyer's browser
// keeps it, and the emailed link carries it to other devices. No name or child data is in it.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { rs, resendConfigured } from './resend';
import { SITE } from '../../config';
import { COLORING_BOOKS, type ColoringBook } from '../coloringBook';

const env = (k: string): string | undefined => (import.meta.env as Record<string, string | undefined>)[k] ?? process.env[k];
const secret = () => {
  const s = env('SESSION_SECRET');
  if (!s || s.length < 32) throw new Error('SESSION_SECRET missing');
  return s;
};
const sig = (data: string) => createHmac('sha256', secret()).update('coloringbook:' + data).digest('base64url').slice(0, 32);

export function signColoringBook(bookId: string, orderId: string): string {
  const data = Buffer.from(JSON.stringify({ b: bookId, o: orderId })).toString('base64url');
  return `${data}.${sig(data)}`;
}

export function readColoringBook(token: unknown): { book: ColoringBook; orderId: string } | null {
  if (typeof token !== 'string' || token.length > 400) return null;
  const [data, s] = token.split('.');
  if (!data || !s) return null;
  const good = Buffer.from(sig(data)), given = Buffer.from(s);
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null;
  try {
    const v = JSON.parse(Buffer.from(data, 'base64url').toString());
    const book = typeof v?.b === 'string' ? COLORING_BOOKS[v.b] : undefined;
    return book && typeof v?.o === 'string' ? { book, orderId: v.o } : null;
  } catch { return null; }
}

/** Emails the buyer a link that opens the book on any phone, tablet or computer. Best effort, never throws. */
export async function emailColoringBookLink(email: string, book: ColoringBook, token: string): Promise<boolean> {
  if (!resendConfigured()) return false;
  const url = `${SITE.url}${book.path}?t=${encodeURIComponent(token)}`;
  try {
    await rs('/emails', {
      timeoutMs: 4000,
      idempotencyKey: `coloringbook-${token.slice(-24)}`,
      body: {
        from: 'Tracelings <hello@tracelings.com>', to: [email], reply_to: SITE.email,
        subject: `Your ${book.title} is ready`,
        text: `Thank you!\n\nYour ${book.title} is ready. Open this link to download the PDF again, put a new name on the cover, or color the pages on a tablet or phone:\n${url}\n\nOpen the same link on your child's iPad or tablet and the pages work there too.\n\nThis was a one-time payment. Nothing renews.\n\nTracelings\n${SITE.domain}`,
        html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#34405a;max-width:520px"><p>Thank you!</p><p>Your <b>${book.title}</b> is ready. Open this link to download the PDF again, put a new name on the cover, or color the pages on a tablet or phone.</p><p><a href="${url}" style="display:inline-block;background:#f5c443;color:#1f2a44;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Open my coloring book</a></p><p>Open the same link on your child's iPad or tablet and the pages work there too.</p><p>This was a one-time payment. Nothing renews.</p><p>Tracelings<br>${SITE.domain}</p></div>`,
      },
    });
    return true;
  } catch (e) {
    console.error('coloring book email failed', (e as Error).message);
    return false;
  }
}
