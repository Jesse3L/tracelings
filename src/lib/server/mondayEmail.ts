// The Monday email to members: this week's pack for each child, and a check-in for the week just finished.
//
// OFF until Jesse turns it on. MEMBER_MONDAY_EMAIL decides who gets it:
//   unset or anything else   nobody, and nothing is looked up
//   "owner"                  only OWNER_EMAIL, one copy per family that would get it
//   "on"                     members
import { mondayEmail, withUnsubscribe, type EmailContent, type MondayChild } from '../email/templates';
import { activeSince, checkInDue, mondayOf, QUIET_MAX } from '../program/weekly';
import { weekTitle } from '../program/engine';
import { THEMES } from '../program/themes';
import type { FamilyDoc, ProgramWeek } from '../program/types';
import { chicagoYmd } from '../weekUnlock';
import { SITE } from '../../config';
import type { MemberFamily } from './members';
import { loadFamily, updateFamily, weekKey } from './programStore';
import { getContact } from './email';
import { makeScopedToken } from './session';
import { rs } from './resend';

const env = (k: string): string | undefined => ((import.meta.env ?? {}) as Record<string, string | undefined>)[k] ?? process.env[k];
const FROM = 'Tracelings <hello@tracelings.com>';
export type MondayMode = 'off' | 'owner' | 'on';
export const mondayMode = (): MondayMode => { const v = env('MEMBER_MONDAY_EMAIL'); return v === 'on' || v === 'owner' ? v : 'off'; };

/** "Review of S, A, T": weeks are introduced as "Week 5: ...", so the title can't bring its own colon. */
const titleOf = (w: ProgramWeek) => weekTitle(w).replace(/^Review: /, 'Review of ');

/** What this family's email would say today, or null when they get none. */
export function buildMonday(doc: FamilyDoc, key: string, today: string): { email: EmailContent; quiet: number } | null {
  const mail = doc.mail ?? {};
  const monday = mondayOf(today);
  if (mail.off || (mail.last && mail.last >= monday)) return null;
  const quiet = mail.last && !activeSince(doc, mail.last) ? (mail.quiet ?? 0) + 1 : 0;
  // Three in a row with nothing opened: stop until the family comes back.
  if (quiet >= QUIET_MAX) return null;
  const kids: MondayChild[] = doc.children.flatMap((c, i) => {
    const plan = doc.plans[c.id];
    const week = plan?.weeks[plan.current - 1];
    if (!plan || !week) return [];
    const saved = doc.content[weekKey(c.id, week.index)];
    const story = saved?.source === 'ai' ? saved.story : undefined;
    const scene = story?.scenes?.[0];
    const due = checkInDue(doc, c.id);
    const moved = doc.weekly?.moved[c.id];
    return [{
      label: doc.children.length > 1 ? `Child ${i + 1}, age ${c.ageYears}` : undefined,
      childId: c.id, week: week.index, title: titleOf(week), theme: THEMES[week.theme].short.toLowerCase(),
      isNew: Boolean(moved?.auto && moved.on >= monday),
      opened: Boolean(doc.weekly?.opened[weekKey(c.id, week.index)]),
      storyTitle: story && !story.title.includes('{{name}}') ? story.title : undefined,
      picture: scene && /^[a-z0-9-]+$/.test(scene) ? `/program/scenes/${week.theme}/${scene}.png` : undefined,
      checkIn: due ? { week: due, title: titleOf(plan.weeks[due - 1]), token: makeScopedToken('checkin', { key, childId: c.id, weekIndex: due }, 14) } : undefined,
    }];
  });
  if (!kids.length) return null;
  const stop = `${SITE.url}/api/program/monday-stop/?t=${makeScopedToken('emails', { key }, 365)}`;
  return { email: withUnsubscribe(mondayEmail(kids), stop), quiet };
}

export interface MondayResult { mode: MondayMode; sent: number; skipped: number; failed: number }

export async function runMonday(families: () => Promise<MemberFamily[]>, today = chicagoYmd()): Promise<MondayResult> {
  const mode = mondayMode();
  const out: MondayResult = { mode, sent: 0, skipped: 0, failed: 0 };
  if (mode === 'off') return out;
  const owner = env('OWNER_EMAIL')?.trim();
  if (mode === 'owner' && !owner) return out;
  const monday = mondayOf(today);
  for (const f of await families()) {
    try {
      const { doc } = await loadFamily(f.key);
      const m = buildMonday(doc, f.key, today);
      // Someone who unsubscribed from our emails gets none of these either.
      if (!m || (mode === 'on' && (await getContact(f.email))?.unsubscribed)) { out.skipped++; continue; }
      const stop = /\S+\/monday-stop\/\S+/.exec(m.email.text)![0];
      await rs('/emails', { idempotencyKey: `monday-${mode}-${monday}-${f.key.slice(0, 24)}`, body: {
        from: FROM, to: [mode === 'on' ? f.email : owner], reply_to: 'hello@tracelings.com',
        subject: mode === 'on' ? m.email.subject : `[Preview] ${m.email.subject}`, html: m.email.html, text: m.email.text,
        headers: { 'List-Unsubscribe': `<${stop}>` },
      } });
      out.sent++;
      if (mode === 'on') await updateFamily(f.key, (d) => { d.mail = { ...d.mail, last: today, quiet: m.quiet }; });
    } catch (e) { out.failed++; console.error('monday email failed', (e as Error).message); }
  }
  return out;
}
