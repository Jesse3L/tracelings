// Who a sign-up is, from the only things we know: the email address, the tool slug it came from, and an optional role.
// Never anything about a child.

/** Welcome-series variant. Each has its own Resend automation (see email/setup.ts). */
export type Interest = 'letters' | 'coloring' | 'math' | 'homeschool' | 'program' | 'general';
export const INTERESTS: readonly Interest[] = ['letters', 'coloring', 'math', 'homeschool', 'program', 'general'];

export function interestFor(source: string): Interest {
  const s = (source || '').toLowerCase();
  if (/^program/.test(s)) return 'program';
  if (/^(homeschool|letter-of-the-week)/.test(s)) return 'homeschool';
  if (/coloring/.test(s)) return 'coloring';
  if (/(math|ten-frame|more-or-less|addition|subtraction|word-problem|number-tracing)/.test(s)) return 'math';
  if (/(name-tracing|letter-tracing|cursive|word-tracing|bubble-letters|alphabet|sight-word|word-famil|flash)/.test(s)) return 'letters';
  return 'general';
}

/** School-looking address: k12, .edu, Texas-style ISDs, school districts. */
export function schoolDomain(email: string): boolean {
  const d = (email.split('@')[1] ?? '').toLowerCase();
  if (!d) return false;
  return /(^|\.)k12\./.test(d) || /\.edu(\.[a-z]{2})?$/.test(d) || /\.k12\.[a-z]{2}\.us$/.test(d)
    || /(^|\.)[a-z0-9-]*isd\.(org|net|us|com|edu)$/.test(d) || /(^|\.)[a-z0-9-]*usd[0-9]*\.(org|net|us|com)$/.test(d)
    || /school|district|\.sd[0-9]+\./.test(d);
}

export function isTeacher(email: string, source: string, role?: string): boolean {
  if (role === 'classroom') return true;
  if (/^class-pack/.test(source)) return true;
  return schoolDomain(email);
}

export function isHomeschool(source: string, role?: string): boolean {
  return role === 'homeschool' || /^(homeschool|program)/.test(source);
}

/** Segment names, created by the admin `setup` action. Resend segments are plain lists, so code adds contacts. */
export const SEGMENTS = {
  teachers: 'teachers',
  /** The main list: everyone who signed up (families and teachers), minus paying members. Every broadcast goes here. */
  prospects: 'prospects',
} as const;
export type SegmentKey = keyof typeof SEGMENTS;

/**
 * Every name a Tracelings segment may have in Resend. The account is shared with other sites, and on Nov 2026 the
 * segments were renamed in the dashboard ("prospects" became "Tracelings – Families", "teachers" became
 * "Tracelings – Teachers"), which broke exact-name lookups. Matching is case-insensitive and trimmed; the first name
 * in each list is the one `setup` creates when none exists.
 */
export const SEGMENT_ALIASES: Record<SegmentKey, readonly string[]> = {
  prospects: ['prospects', 'Tracelings – Everyone', 'Tracelings - Everyone', 'Tracelings – Families', 'Tracelings - Families'],
  teachers: ['teachers', 'Tracelings – Teachers', 'Tracelings - Teachers'],
};
const norm = (s: string) => s.trim().toLowerCase();
/** True when a Resend segment name is one of the names for this Tracelings segment. */
export function segmentMatches(key: SegmentKey, name: unknown): boolean {
  if (typeof name !== 'string') return false;
  const n = norm(name);
  return SEGMENT_ALIASES[key].some((a) => norm(a) === n);
}
/** Picks this segment from a Resend segment list. An exact current name wins over the old one if both exist. */
export function findSegment<T extends { name: string }>(key: SegmentKey, list: T[]): T | undefined {
  const hits = list.filter((s) => segmentMatches(key, s.name));
  return hits.find((s) => norm(s.name) !== norm(SEGMENTS[key])) ?? hits[0];
}

export function segmentsFor(email: string, source: string, role?: string): SegmentKey[] {
  // The free Resend plan allows 3 segments and Resend's own 'General' takes one, so we use prospects and teachers; members are marked with the member property. Interest lives in the contact properties.
  const out: SegmentKey[] = [];
  // Since Dec 2026 everyone gets the same emails: every sign-up joins the main list (prospects, "Tracelings – Everyone").
  // Teachers are also tagged in the teachers segment so they can be counted or reached on their own later.
  out.push('prospects');
  if (isTeacher(email, source, role)) out.push('teachers');
  return out;
}

/** Resend custom contact properties (Resend allows only string and number). */
export const PROPERTIES = [
  { key: 'source', type: 'string', fallback_value: 'unknown' },
  { key: 'signup_date', type: 'string', fallback_value: 'unknown' },
  { key: 'member', type: 'string', fallback_value: 'false' },
  { key: 'interest', type: 'string', fallback_value: 'general' },
  { key: 'audience', type: 'string', fallback_value: 'family' },
  /** Set by the welcome automation when it ends: 'done' or 'stopped-member'. */
  { key: 'welcome_status', type: 'string', fallback_value: 'none' },
] as const;

export const TOPIC_NAME = 'Tracelings emails';
export const TOPIC_DESCRIPTION = 'New printables, homeschool tips and news about Tracelings at Home.';

/** Event that starts the welcome automation for each variant (teachers have their own). */
export const welcomeEvent = (v: Interest | 'teacher') => `tracelings.welcome.${v}`;

export const today = () => new Date().toISOString().slice(0, 10);
