// The weekly routine: each Monday a child's plan moves to the next week on its own, so a parent who skips the
// check-in still gets the right week. Pure (no storage, no network); the crons and the API call it.
//
// - Only a week the parent has printed or opened is left behind. A family on a break keeps its place.
// - A week started less than MIN_DAYS ago stays one more week (opened on a Thursday, for example).
// - The parent can still check in for the week just finished, and can move the plan back or ahead any time.
import { unlockedThrough } from '../weekUnlock';
import type { FamilyDoc, FamilyWeekly, ProgramWeek } from './types';

export const MIN_DAYS = 5;
/** Monday emails in a row with nothing opened in between before they pause. */
export const QUIET_MAX = 3;

const DAY = 86_400_000;
const ms = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);
const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY);
const wk = (childId: string, n: number) => `${childId}:${n}`;

/** The Monday of this date's week (YYYY-MM-DD in and out). */
export function mondayOf(ymd: string): string {
  const d = new Date(ms(ymd));
  return new Date(ms(ymd) - ((d.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
}

/** What saved content was made for. A check-in can shift a week's base week, theme or math step, and then it is made again. */
export const weekSig = (w: ProgramWeek): string =>
  `${w.level}:${w.baseWeek}:${w.theme}${w.math ? `:${w.math.addTo ? `a${w.math.addTo}` : `n${w.math.number}`}` : ''}${w.extraReview ? ':r' : ''}`;

/**
 * The family's weekly record, started when missing. Until now a week's content was only ever saved because a parent
 * opened it, so a family from before this record starts with its saved weeks as opened today.
 */
export function ensureWeekly(doc: FamilyDoc, today: string): FamilyWeekly {
  doc.weekly ??= { opened: Object.fromEntries(Object.keys(doc.content).map((k) => [k, today])), moved: {}, checked: mondayOf(today) };
  return doc.weekly;
}

/** Drops a child's weekly record (removed, or the plan started over). */
export function forgetChild(doc: FamilyDoc, childId: string): void {
  if (!doc.weekly) return;
  delete doc.weekly.moved[childId];
  for (const k of Object.keys(doc.weekly.opened)) if (k.startsWith(`${childId}:`)) delete doc.weekly.opened[k];
}

/** True when the plan should move on from the child's current week today. */
export function readyToMove(doc: FamilyDoc, childId: string, today: string, since?: string): boolean {
  const plan = doc.plans[childId];
  const opened = doc.weekly?.opened[wk(childId, plan?.current ?? 0)];
  if (!plan || !opened || plan.current >= plan.weeks.length) return false;
  const moved = doc.weekly?.moved[childId]?.on ?? opened;
  const started = moved > opened ? moved : opened;
  return daysBetween(started, today) >= MIN_DAYS && plan.current + 1 <= unlockedThrough(since, today);
}

/** Once a week per family: moves every child who is ready. Returns how many moved. */
export function advanceFamily(doc: FamilyDoc, today: string, since?: string): number {
  const w = ensureWeekly(doc, today);
  const monday = mondayOf(today);
  if (w.checked >= monday) return 0;
  w.checked = monday;
  let n = 0;
  for (const c of doc.children) {
    if (!readyToMove(doc, c.id, today, since)) continue;
    doc.plans[c.id].current += 1;
    w.moved[c.id] = { on: today, auto: true };
    n++;
  }
  return n;
}

/** Last week's number when the plan moved on by itself and that week still has no check-in. */
export function checkInDue(doc: FamilyDoc, childId: string): number | undefined {
  const plan = doc.plans[childId];
  if (!plan || plan.current < 2 || !doc.weekly?.moved[childId]?.auto) return undefined;
  const last = plan.current - 1;
  return doc.checkIns.some((c) => c.childId === childId && c.weekIndex === last) ? undefined : last;
}

/** A parent did something since this date: opened a week, checked in or moved the plan. */
export const activeSince = (doc: FamilyDoc, ymd: string): boolean =>
  Object.values(doc.weekly?.opened ?? {}).some((d) => d >= ymd)
  || Object.values(doc.weekly?.moved ?? {}).some((m) => !m.auto && m.on >= ymd)
  || doc.checkIns.some((c) => c.at.slice(0, 10) >= ymd);
