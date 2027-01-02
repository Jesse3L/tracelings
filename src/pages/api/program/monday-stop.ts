import type { APIRoute } from 'astro';
import { readScopedToken } from '../../../lib/server/session';
import { updateFamily } from '../../../lib/server/programStore';
import { plainPage, esc } from '../../../lib/server/plainPage';

export const prerender = false;

// "Stop these emails" in the Monday email. GET shows a button and POST turns the email off, so a mail scanner that
// opens the link changes nothing.
const read = (raw: unknown) => { try { return readScopedToken('emails', raw); } catch { return null; } };
const badLink = () => plainPage('This link didn’t work', '<p>Reply to any of our emails and we’ll take you off.</p>', 410);

export const GET: APIRoute = ({ url }) => {
  const raw = url.searchParams.get('t');
  if (!read(raw)) return badLink();
  return plainPage('Stop the Monday email?', `<p>Your membership, plans and weekly packs stay just as they are.</p><form method="post" action="/api/program/monday-stop/"><input type="hidden" name="t" value="${esc(raw!)}"><button class="btn">Stop the Monday email</button></form>`);
};

export const POST: APIRoute = async ({ request }) => {
  const t = read((await request.formData().catch(() => undefined))?.get('t'));
  if (!t) return badLink();
  try {
    await updateFamily(t.key, (d) => { d.mail = { ...d.mail, off: true }; });
    return plainPage('Done', '<p>You won’t get the Monday email anymore. Changed your mind? Reply to any of our emails.</p>');
  } catch (e) {
    console.error('monday stop failed', (e as Error).message);
    return plainPage('That didn’t save', '<p>Please go back and try again in a minute, or reply to the email.</p>', 503);
  }
};
