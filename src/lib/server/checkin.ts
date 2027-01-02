// Saves a weekly check-in and adjusts the plan. Used by the dashboard (/api/program/checkin/) and by the check-in page
// the Monday email links to (/api/program/monday-checkin/).
import { applyCheckIn } from '../program/engine';
import { ensureWeekly } from '../program/weekly';
import type { ChildPlan, CheckIn } from '../program/types';
import { chicagoYmd } from '../weekUnlock';
import { updateFamily, cleanCheckIn, cleanPlan, InvalidInput } from './programStore';

/** body: { childId, weekIndex, results }. Throws InvalidInput: unknown_child, future_week, too_late or a bad field. */
export async function saveCheckIn(key: string, body: { childId: string; weekIndex: number; results: unknown }, today = chicagoYmd()): Promise<{ plan: ChildPlan; checkIn: CheckIn }> {
  const { result } = await updateFamily(key, (doc) => {
    const child = doc.children.find((c) => c.id === body.childId);
    const plan = doc.plans[body.childId];
    if (!child || !plan) throw new InvalidInput('unknown_child');
    const checkIn = cleanCheckIn(body, plan);
    // Only this week, or last week (a late check-in), never a week ahead.
    if (checkIn.weekIndex > plan.current) throw new InvalidInput('future_week');
    if (checkIn.weekIndex < plan.current - 1) throw new InvalidInput('too_late');
    // One check-in per child-week: a second one replaces the first.
    doc.checkIns = doc.checkIns.filter((c) => !(c.childId === checkIn.childId && c.weekIndex === checkIn.weekIndex));
    doc.checkIns.push(checkIn);
    const next = cleanPlan(applyCheckIn(plan, checkIn), child);
    doc.plans[child.id] = next;
    if (next.current !== plan.current) ensureWeekly(doc, today).moved[child.id] = { on: today, auto: false };
    return { plan: next, checkIn };
  });
  return result;
}
