// Members get the homeschool weeks on a rolling schedule, not the whole year on day one. Decided by Jesse on
// Dec 18, 2026, so a family can't join, download every week in the first few days and cancel.
//
//  - Membership week 1 (the first 7 days from the day they joined) opens plan weeks 1 to 1 + AHEAD_WEEKS.
//  - Every 7 days after that, one more week opens.
//  - The day they joined is the earliest program subscription on their account (Square created_at, Chicago date),
//    so a member who cancels and comes back keeps the weeks they already had.
//
// Used by the 36-week plans (WeekPack, browser side) and by the personalized program (/api/program/week, server side).
// To switch to month by month, change UNLOCK_EVERY_DAYS to 28 and AHEAD_WEEKS to 4.

/** Weeks a member can print ahead of the week they are in. */
export const AHEAD_WEEKS = 2;
/** How often one more week opens. */
export const UNLOCK_EVERY_DAYS = 7;
/** Weeks that open each time. */
const WEEKS_PER_UNLOCK = UNLOCK_EVERY_DAYS / 7;

const DAY = 86_400_000;
const ymdMs = (ymd: string) => Date.parse(`${ymd}T00:00:00Z`);
const isYmd = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(ymdMs(s));

/** Today's date (YYYY-MM-DD) in the business time zone. */
export function chicagoYmd(at = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

/**
 * The last plan week a member who joined on `since` can print on `today` (both YYYY-MM-DD).
 * No join date known: Infinity, so a member is never locked out by a missing date.
 */
export function unlockedThrough(since: string | null | undefined, today: string = chicagoYmd()): number {
  if (!isYmd(since)) return Infinity;
  const days = Math.max(0, Math.round((ymdMs(today) - ymdMs(since)) / DAY));
  return (Math.floor(days / UNLOCK_EVERY_DAYS) + 1) * WEEKS_PER_UNLOCK + AHEAD_WEEKS;
}

/** The date (YYYY-MM-DD) plan week n opens for a member who joined on `since`. */
export function unlockDate(n: number, since: string): string {
  const step = Math.max(0, Math.ceil((n - AHEAD_WEEKS) / WEEKS_PER_UNLOCK) - 1);
  return new Date(ymdMs(since) + step * UNLOCK_EVERY_DAYS * DAY).toISOString().slice(0, 10);
}

/** "Jan 5" for a YYYY-MM-DD date. */
export function shortDate(ymd: string): string {
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
