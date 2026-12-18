import { useEffect, useState } from 'preact/hooks';

export interface MemberState {
  member: boolean;
  available: boolean; // membership checkout is switched on
  email?: string;
  plan?: string | null;
  planLabel?: string;
  maxNames?: number;
  maxChildren?: number; // child profiles in the personalized program
  program?: boolean; // the plan includes the personalized program (every active plan does)
  /** The day (YYYY-MM-DD) they first joined; homeschool weeks open on a rolling schedule from it (lib/weekUnlock.ts). */
  since?: string | null;
  status?: string;
  paidThrough?: string | null;
  cancelsOn?: string | null;
  lapsed?: boolean;
  /** The latest renewal charge didn't go through. Access stays on until lockOn; payUrl is Square's invoice page. */
  pastDue?: { payUrl: string | null; lockOn: string; locked: boolean } | null;
  /** Storybook Club subscription, separate from the program. */
  club?: { status: string; paidThrough: string | null; cancelsOn: string | null } | null;
}

let cached: Promise<MemberState> | null = null;

export function fetchMember(force = false): Promise<MemberState> {
  if (!cached || force) {
    cached = fetch('/api/member/me/', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : { member: false, available: false }))
      .then((m) => { try { (window as any).__tlMember = m.member === true; (window as any).__tlUnlimited = m.member === true || Boolean(m.club); } catch { /* ignore */ } return m; })
      .catch(() => ({ member: false, available: false }));
  }
  return cached;
}

/** Member status for this visitor; starts as "not a member" until the check returns. */
export function useMember(): MemberState & { loaded: boolean } {
  const [s, setS] = useState<MemberState & { loaded: boolean }>({ member: false, available: false, loaded: false });
  useEffect(() => { fetchMember().then((m) => setS({ ...m, loaded: true })); }, []);
  return s;
}
