import type { APIRoute } from 'astro';
import type { WeekContent, WeekResponse } from '../../../lib/program/types';
import { templateContentFor } from '../../../lib/program/templates';
import { generateWeekContent, type Caller } from '../../../lib/server/ai';
import { requireMember, sameOrigin, readJson, rateLimited, json } from '../../../lib/server/programApi';
import {
  loadFamily, updateFamily, reserveGlobalAi, globalAiCount, childIdOk, weekKey, InvalidInput,
  REDOS_PER_WEEK, FAMILY_MONTHLY_CAP, GLOBAL_MONTHLY_CAP,
} from '../../../lib/server/programStore';
import type { FamilyDoc } from '../../../lib/program/types';
import { unlockedThrough, unlockDate, AHEAD_WEEKS, chicagoYmd } from '../../../lib/weekUnlock';
import { weekSig, ensureWeekly } from '../../../lib/program/weekly';

export const prerender = false;

// AI is made for weeks up to this many past the child's current week. Later weeks print from templates until
// the plan gets there, so one family can't spend a year of generations in an afternoon. Same number as the weeks a
// member can print ahead, so a week they are allowed to print also gets its own story.
const AHEAD = AHEAD_WEEKS;
const inFlight = new Set<string>();
/** Generations that came back but failed every check (or the call failed), per family per day. They don't use up
 *  the monthly count, so this small separate cap stops anyone from running up the bill with failing requests. */
export const FAILED_PER_DAY = Number(process.env.PROGRAM_FAILED_PER_DAY ?? '') || 10;
const today = () => new Date().toISOString().slice(0, 10);
/** The failed-attempt counter lives next to the monthly usage in the family doc (an extra field the store keeps). */
type Failed = { day: string; n: number };
const failedToday = (d: FamilyDoc): number => {
  const f = (d.usage as unknown as { failed?: Failed }).failed;
  return f && f.day === today() ? f.n : 0;
};
const addFailed = (d: FamilyDoc) => {
  (d.usage as unknown as { failed?: Failed }).failed = { day: today(), n: failedToday(d) + 1 };
};
/** Child-weeks with a model call running right now (any server instance), with the time it started. Stored next to
 *  the monthly usage, so parallel requests across instances can't all pass the cap check before any of them counts. */
const PENDING_MS = 3 * 60_000;
const pendingOf = (d: FamilyDoc): Record<string, number> => {
  const u = d.usage as unknown as { pending?: Record<string, number> };
  u.pending ??= {};
  const now = Date.now();
  for (const [k, t] of Object.entries(u.pending)) if (!(now - t < PENDING_MS)) delete u.pending[k];
  return u.pending;
};
/** Story paths this child had in the 3 weeks before this one, from saved content, so a week doesn't repeat them. */
const recentPaths = (d: FamilyDoc, childId: string, weekIndex: number): string[] =>
  [1, 2, 3].map((k) => d.content[weekKey(childId, weekIndex - k)]?.story?.pathId).filter((x): x is string => Boolean(x));

/**
 * Body: { childId, weekIndex, redo?: boolean }. POST only, same origin, members only.
 * Returns the saved content for that child-week, or makes it (once), or a fresh story when redo is set (2 per week).
 */
export const POST: APIRoute = async ({ request, url, cookies }) => {
  if (!sameOrigin(request, url)) return json(403, { error: 'bad_origin' });
  const m = await requireMember(cookies);
  if (!m.ok) return m.res;
  const key = m.ctx.key;
  if (rateLimited('week', key, 15, 60_000)) return json(429, { error: 'slow_down' });
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.res;
  const body = parsed.body ?? {};
  const allowed = new Set(['childId', 'weekIndex', 'redo']);
  if (typeof body !== 'object' || Object.keys(body).some((k) => !allowed.has(k))) return json(400, { error: 'unknown_field' });
  if (!childIdOk(body.childId)) return json(400, { error: 'bad_child_id' });
  if (!Number.isInteger(body.weekIndex) || body.weekIndex < 1 || body.weekIndex > 60) return json(400, { error: 'bad_week' });
  if (body.redo !== undefined && typeof body.redo !== 'boolean') return json(400, { error: 'bad_redo' });
  const res = await weekFor(key, body.childId, body.weekIndex, body.redo === true, { since: m.ctx.since });
  // The plan only moves on by itself from a week the parent has opened (lib/program/weekly.ts).
  if (res.ok) await markOpened(key, body.childId, body.weekIndex).catch((e) => console.error('program week: open not saved', (e as Error).message));
  return res;
};

/** Notes the day a parent first opened this child-week. */
export async function markOpened(key: string, childId: string, weekIndex: number, today = chicagoYmd()): Promise<void> {
  const wk = weekKey(childId, weekIndex);
  if ((await loadFamily(key)).doc.weekly?.opened[wk]) return;
  await updateFamily(key, (d) => { ensureWeekly(d, today).opened[wk] ??= today; });
}

/** The week request after the checks above: returns the saved week or makes it. Exported for tests (caller). */
export async function weekFor(key: string, childId: string, weekIndex: number, redo: boolean, opts: { caller?: Caller; since?: string } = {}): Promise<Response> {
  const wk = weekKey(childId, weekIndex);
  try {
    const { doc } = await loadFamily(key);
    const child = doc.children.find((c) => c.id === childId);
    const plan = doc.plans[childId];
    if (!child || !plan) return json(404, { error: 'unknown_child' });
    const week = plan.weeks[weekIndex - 1];
    if (!week) return json(404, { error: 'unknown_week' });
    // What the content was made for. A check-in can shift a week's base week, theme or math step, and then it is made again.
    const sig = weekSig(week);
    const used = doc.usage.redos[wk] ?? 0;
    const cached = doc.content[wk] && (doc.contentFor?.[wk] ?? sig) === sig ? doc.content[wk] : undefined;
    const reply = (content: WeekContent, isCached: boolean, redosUsed: number, note?: WeekResponse['note']) =>
      json(200, { content, cached: isCached, redosLeft: Math.max(0, REDOS_PER_WEEK - redosUsed), ...(note ? { note } : {}) } satisfies WeekResponse);
    const template = (): WeekContent => ({ ...templateContentFor(child, week), source: 'template' });

    if (cached && !redo) return reply(cached, true, used);
    // Weeks open on a rolling schedule from the day the member joined (lib/weekUnlock.ts). A week they already have
    // (saved above) still opens; anything new past the open weeks waits for its date.
    if (weekIndex > unlockedThrough(opts.since)) return json(403, { error: 'week_locked', opensOn: unlockDate(weekIndex, opts.since!) });
    if (redo && used >= REDOS_PER_WEEK) return reply(cached ?? template(), Boolean(cached), used, 'redo-limit');
    if (weekIndex > plan.current + AHEAD) return reply(template(), false, used, 'not-yet');
    if (doc.usage.generations >= FAMILY_MONTHLY_CAP || failedToday(doc) >= FAILED_PER_DAY) return reply(cached ?? template(), Boolean(cached), used, 'limit');

    if (inFlight.has(`${key}:${wk}`)) return json(409, { error: 'busy' });
    inFlight.add(`${key}:${wk}`);
    let capped = false;
    let held = false; // this request holds a counted slot that must be settled (kept on success, refunded otherwise)
    try {
      // Take one of the family's monthly generations BEFORE any model call, in the same etag-checked write that marks
      // this child-week as running. Parallel requests (even on other instances) then can't all slip under the cap.
      // A request that doesn't end with saved AI content gives the slot back, so bad model output never uses up the month.
      const { result: slot } = await updateFamily(key, (d) => {
        const pending = pendingOf(d);
        if (pending[wk]) return 'busy' as const;
        if (d.usage.generations >= FAMILY_MONTHLY_CAP || failedToday(d) >= FAILED_PER_DAY) return 'capped' as const;
        d.usage.generations += 1;
        pending[wk] = Date.now();
        return 'ok' as const;
      });
      if (slot === 'busy') return json(409, { error: 'busy' });
      if (slot === 'capped') return reply(cached ?? template(), Boolean(cached), used, 'limit');
      held = true;
      const release = (failed: boolean) => updateFamily(key, (d) => {
        delete pendingOf(d)[wk];
        d.usage.generations = Math.max(0, d.usage.generations - 1);
        if (failed) addFailed(d);
      });
      // Before each model call: the failed-today cap and the global guard (the family slot is already taken).
      const reserve = async () => {
        const { doc: d } = await loadFamily(key);
        if (d.usage.generations > FAMILY_MONTHLY_CAP || failedToday(d) >= FAILED_PER_DAY) { capped = true; return false; }
        if ((await globalAiCount()) >= GLOBAL_MONTHLY_CAP) { capped = true; return false; }
        return true;
      };
      const path = { avoid: recentPaths(doc, childId, weekIndex), shift: redo ? used + 1 : 0 };
      const gen = await generateWeekContent(child, week, { reserve, path, caller: opts.caller });
      console.log('program week', JSON.stringify({ source: gen.content.source, calls: gen.calls, failed: gen.failed, reason: gen.reason ?? null, redo }));
      if (gen.content.source !== 'ai') {
        // One failed request counts once, however many tries it made inside. Not saved, so the next try can still
        // get an AI story (when the key is back or the month resets).
        await release(gen.reason === 'invalid' || gen.reason === 'call-failed');
        held = false;
        return reply(cached ?? gen.content, Boolean(cached), used, capped || gen.reason === 'capped' ? 'limit' : 'fallback');
      }
      const { result } = await updateFamily(key, (d) => {
        delete pendingOf(d)[wk]; // the generation was already counted when the slot was taken
        const r = d.usage.redos[wk] ?? 0;
        // Someone else saved this week while we were generating: keep theirs unless this was a redo.
        if (!redo && d.content[wk] && (d.contentFor?.[wk] ?? sig) === sig) return { content: d.content[wk], used: r, saved: false };
        d.content[wk] = gen.content;
        d.contentFor = { ...(d.contentFor ?? {}), [wk]: sig };
        if (redo) d.usage.redos[wk] = r + 1;
        return { content: gen.content, used: redo ? r + 1 : r, saved: true };
      });
      // The global spend guard counts saved generations too (it can overshoot by a few under races; the Anthropic
      // console spend limit is the hard stop).
      held = false;
      if (result.saved) await reserveGlobalAi().catch((e) => console.error('program week: global count failed', (e as Error).message));
      return reply(result.content, false, result.used);
    } finally {
      inFlight.delete(`${key}:${wk}`);
      // Something threw mid-generation: free the child-week (the slot stays counted, since the model may have run).
      if (held) await updateFamily(key, (d) => { delete pendingOf(d)[wk]; }).catch(() => {});
    }
  } catch (e) {
    if (e instanceof InvalidInput) return json(400, { error: e.code });
    console.error('program week failed', (e as Error).message);
    return json(502, { error: 'storage' });
  }
}
