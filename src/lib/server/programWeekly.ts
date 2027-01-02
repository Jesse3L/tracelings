// The nightly job behind the weekly routine: moves plans on (Mondays) and writes the stories for each child's current
// week and the weeks they can print ahead, so they are ready when the parent opens them. A story that is already
// saved costs nothing, so in a normal week this makes one new story per child.
import type { Caller } from './ai';
import type { MemberFamily } from './members';
import { loadFamily, updateFamily } from './programStore';
import { weekFor } from '../../pages/api/program/week';
import { advanceFamily, ensureWeekly, mondayOf } from '../program/weekly';
import { AHEAD_WEEKS, chicagoYmd, unlockedThrough } from '../weekUnlock';

/** No new story starts after this long, so the last one still finishes inside the function's time limit. The next night goes on from there. */
const BUDGET_MS = 100_000;

export interface NightlyResult { families: number; moved: number; written: number; notReady: number; failed: number; outOfTime: boolean }

export async function runNightly(families: MemberFamily[], opts: { today?: string; caller?: Caller; budgetMs?: number } = {}): Promise<NightlyResult> {
  const today = opts.today ?? chicagoYmd();
  const started = Date.now();
  const late = () => Date.now() - started > (opts.budgetMs ?? BUDGET_MS);
  const out: NightlyResult = { families: families.length, moved: 0, written: 0, notReady: 0, failed: 0, outOfTime: false };

  // Plans first, for everyone, so a slow night of stories never leaves a family on last week.
  const withKids: MemberFamily[] = [];
  for (const f of families) {
    try {
      const { doc } = await loadFamily(f.key);
      if (!doc.children.length) continue;
      // A family only gets stories after this step worked: its weekly record must exist before we save weeks nobody opened.
      if (doc.weekly && doc.weekly.checked >= mondayOf(today)) { withKids.push(f); continue; }
      out.moved += (await updateFamily(f.key, (d) => { ensureWeekly(d, today); return advanceFamily(d, today, f.since); })).result;
      withKids.push(f);
    } catch (e) { out.failed++; console.error('program nightly: plan step failed', (e as Error).message); }
  }

  for (const f of withKids) {
    try {
      const { doc } = await loadFamily(f.key);
      for (const c of doc.children) {
        const plan = doc.plans[c.id];
        if (!plan) continue;
        const last = Math.min(plan.current + AHEAD_WEEKS, plan.weeks.length, unlockedThrough(f.since, today));
        for (let n = plan.current; n <= last; n++) {
          if (late()) { out.outOfTime = true; return out; }
          const res = await weekFor(f.key, c.id, n, false, { caller: opts.caller, since: f.since });
          const r: any = await res.json();
          if (res.ok && r.content?.source === 'ai') { if (!r.cached) out.written++; continue; }
          out.notReady++; // tried again tomorrow night
          break;
        }
      }
    } catch (e) { out.failed++; console.error('program nightly: story step failed', (e as Error).message); }
  }
  return out;
}
