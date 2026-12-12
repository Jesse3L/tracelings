import type { APIRoute } from 'astro';
import { payConfig, payItemInPlace, cardMessage } from '../../../lib/server/square';
import { json, cleanEmail, sameOrigin } from '../../../lib/server/session';
import { notify, placeFrom } from '../../../lib/server/notify';
import { recordEvent } from '../../../lib/server/events';
import { addSignup } from '../../../lib/server/email';
import { signColoringBook, emailColoringBookLink } from '../../../lib/server/coloringBook';
import { COLORING_BOOKS } from '../../../lib/coloringBook';

export const prerender = false;

// POST /api/coloring-book/pay/ {bookId, email, sourceId, verificationToken?}: buys one coloring book ($5, one time)
// with the in-page Square card form. The child's name for the cover never comes here; the browser builds the PDF.
export const POST: APIRoute = async ({ request, url }) => {
  if (!sameOrigin(request, url)) return json(403, { error: 'bad_origin' });
  if (!(await payConfig().catch(() => null))) return json(503, { error: 'not_configured' });
  const body = await request.json().catch(() => ({}));
  const book = typeof body?.bookId === 'string' ? COLORING_BOOKS[body.bookId] : undefined;
  if (!book) return json(400, { error: 'invalid_book' });
  const email = cleanEmail(body?.email);
  if (!email) return json(400, { error: 'invalid_email', message: 'Check the email address; your download link goes there.' });
  const sourceId = typeof body?.sourceId === 'string' && /^[A-Za-z0-9:_\-]{8,256}$/.test(body.sourceId) ? body.sourceId : '';
  if (!sourceId) return json(400, { error: 'invalid_source', message: 'The card form expired. Re-enter the card and try again.' });
  const verificationToken = typeof body?.verificationToken === 'string' && body.verificationToken.length < 1024 ? body.verificationToken : undefined;
  try {
    const orderId = await payItemInPlace({ name: `Tracelings ${book.title}`, cents: book.cents, note: `Tracelings ${book.title} (one time, printable PDF and on-screen coloring)` }, sourceId, email, verificationToken);
    const token = signColoringBook(book.id, orderId);
    console.log('coloring book pay ok', book.id, orderId);
    await Promise.all([
      emailColoringBookLink(email, book, token),
      addSignup(email, 'coloring-book').catch(() => null),
      recordEvent('checkouts', { plan: book.title }),
      notify('Coloring book sold', `$${(book.cents / 100).toFixed(2)} ${book.title}.${placeFrom(request) ? `\nFrom: ${placeFrom(request)}` : ''}`, 'books', { event: 'coloring_book_paid', book: book.id, place: placeFrom(request) || null }),
    ]);
    return json(200, { ok: true, token });
  } catch (e) {
    const { code, message } = cardMessage(e);
    console.error('coloring book pay failed', (e as Error).message, code);
    return json(402, { error: 'payment_failed', code, message });
  }
};
