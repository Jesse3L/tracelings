// Every family with the personalized program right now, for the weekly crons. Read only. Same rules as signing in:
// activeMembership() decides who has access (first paid month, canceled but prepaid, unpaid past the grace period).
import { sq, locationId, customerEmail, customersByEmail, activeMembership, memberSince, chicagoToday, type Sub } from './square';
import { familyKey } from './programStore';

export interface MemberFamily { email: string; key: string; since?: string }

export async function programFamilies(): Promise<MemberFamily[]> {
  const today = chicagoToday();
  const customers = new Set<string>();
  let cursor: string | undefined;
  do {
    const r = await sq<any>('/v2/subscriptions/search', { body: { cursor, limit: 200, query: { filter: { location_ids: [await locationId()] } } } });
    for (const s of (r.subscriptions ?? []) as Sub[]) {
      if (s.status === 'ACTIVE' || s.status === 'PENDING' || (s.status === 'CANCELED' && !!s.start_date && s.start_date > today)) customers.add(s.customer_id);
    }
    cursor = r.cursor;
  } while (cursor);

  const out = new Map<string, MemberFamily>();
  for (const id of customers) {
    try {
      const email = await customerEmail(id);
      if (!email || out.has(email)) continue;
      const cids = [...new Set([id, ...(await customersByEmail(email)).map((c) => c.id)])];
      if (!(await activeMembership(cids))) continue;
      out.set(email, { email, key: familyKey(email), since: await memberSince(cids).catch(() => undefined) });
    } catch (e) {
      console.error('members: lookup failed', (e as Error).message);
    }
  }
  return [...out.values()];
}
