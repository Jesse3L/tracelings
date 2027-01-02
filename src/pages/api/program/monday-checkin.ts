import type { APIRoute } from 'astro';
import { readScopedToken, type ScopedToken } from '../../../lib/server/session';
import { rateLimited } from '../../../lib/server/programApi';
import { loadFamily, childIdOk, InvalidInput } from '../../../lib/server/programStore';
import { saveCheckIn } from '../../../lib/server/checkin';
import { plainPage, esc } from '../../../lib/server/plainPage';
import { SKILL_LABELS, weekTitle } from '../../../lib/program/engine';
import type { ProgramWeek, SkillId } from '../../../lib/program/types';

export const prerender = false;

// The check-in from the Monday email, without signing in. GET shows last week's skills with the answer they tapped
// already picked; only Save (POST) changes anything, because mail scanners open every link in an email.
const MATH: readonly SkillId[] = ['count-10', 'count-20', 'numerals', 'compare', 'add-5', 'add-10'];
const accountUrl = (childId: string) => `/account/?child=${encodeURIComponent(childId)}`;
const badLink = () => plainPage('This link has run out', '<p>You can still check in from your account page.</p><a class="btn" href="/account/">Go to my account</a>', 410);
const tooLate = (childId: string) => plainPage('That week is already behind you', `<p>The plan has moved on since this email, so there is nothing to save.</p><a class="btn" href="${accountUrl(childId)}">See this week</a>`);

function read(raw: unknown): (ScopedToken & { childId: string; weekIndex: number }) | null {
  let t: ScopedToken | null = null;
  try { t = readScopedToken('checkin', raw); } catch { return null; }
  return t && childIdOk(t.childId) && Number.isInteger(t.weekIndex) ? (t as ScopedToken & { childId: string; weekIndex: number }) : null;
}

/** The form. "Went well" picks Got it for reading and writing only: a parent should say so themselves before math skips ahead. */
export function checkInForm(week: ProgramWeek, token: string, answer: string | null): string {
  const rows = week.focus.map((s) => {
    const pick = answer === 'more' ? 'still-working' : answer === 'well' && !MATH.includes(s) ? 'got-it' : '';
    const opt = (v: string, l: string) => `<label><input type="radio" name="${s}" value="${v}"${pick === v ? ' checked' : ''}>${l}</label>`;
    return `<fieldset><legend>${esc(SKILL_LABELS[s].label)}</legend><span class="opts">${opt('got-it', 'Got it')}${opt('still-working', 'Still working')}</span></fieldset>`;
  }).join('');
  return `<p>${esc(weekTitle(week))}. Pick one for each skill, or leave out any you’re not sure about. “Still working” adds a little more practice.</p>
<form method="post" action="/api/program/monday-checkin/"><input type="hidden" name="t" value="${esc(token)}">${rows}<button class="btn">Save check-in</button></form>`;
}

export const GET: APIRoute = async ({ url }) => {
  const raw = url.searchParams.get('t');
  const t = read(raw);
  if (!t) return badLink();
  try {
    const plan = (await loadFamily(t.key)).doc.plans[t.childId];
    const week = plan?.weeks[t.weekIndex - 1];
    if (!plan || !week) return badLink();
    if (t.weekIndex < plan.current - 1) return tooLate(t.childId);
    return plainPage(`How did week ${week.index} go?`, checkInForm(week, raw!, url.searchParams.get('a')));
  } catch (e) {
    console.error('monday check-in load failed', (e as Error).message);
    return plainPage('That didn’t load', '<p>Please try the link again in a minute.</p>', 503);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData().catch(() => undefined);
  const t = read(form?.get('t'));
  if (!form || !t) return badLink();
  if (rateLimited('checkin', t.key, 12, 60_000)) return plainPage('One moment', '<p>Please wait a minute, then try again.</p>', 429);
  const results = Object.fromEntries((Object.keys(SKILL_LABELS) as SkillId[]).flatMap((s) => { const v = form.get(s); return typeof v === 'string' ? [[s, v]] : []; }));
  try {
    const { plan } = await saveCheckIn(t.key, { childId: t.childId, weekIndex: t.weekIndex, results });
    console.log('program checkin saved', JSON.stringify({ from: 'monday-email' }));
    return plainPage('Saved, thank you', `<p>The weeks ahead now follow your answers. Week ${plan.current} is ready on your account page.</p><a class="btn" href="${accountUrl(t.childId)}">Open week ${plan.current}</a>`);
  } catch (e) {
    if (e instanceof InvalidInput) {
      if (e.code === 'too_late' || e.code === 'future_week') return tooLate(t.childId);
      if (e.code === 'empty_results') return plainPage('Nothing was picked', '<p>Go back and choose “Got it” or “Still working” for at least one skill.</p>', 400);
      return badLink();
    }
    console.error('monday check-in failed', (e as Error).message);
    return plainPage('That didn’t save', '<p>Please go back and try again in a minute.</p>', 503);
  }
};
