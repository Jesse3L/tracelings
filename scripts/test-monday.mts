// The weekly routine and the Monday email, with no network and no key. Run: npx tsx scripts/test-monday.mts
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { ChildProfile, FamilyDoc } from '../src/lib/program/types';
import { setSceneArt, readyPaths } from '../src/lib/program/story';
import { placeChild } from '../src/lib/program/engine';
import { templateContentFor, sceneStoryFor, PLANS } from '../src/lib/program/templates';
import { advanceFamily, checkInDue, ensureWeekly, mondayOf } from '../src/lib/program/weekly';
import { setBackend, memoryBackend, updateFamily, loadFamily, emptyFamily } from '../src/lib/server/programStore';
import { saveCheckIn } from '../src/lib/server/checkin';
import { runNightly } from '../src/lib/server/programWeekly';
import { buildMonday, runMonday } from '../src/lib/server/mondayEmail';
import { makeScopedToken, readScopedToken, readLinkToken } from '../src/lib/server/session';
import type { Caller } from '../src/lib/server/ai';
import { weekFor, markOpened } from '../src/pages/api/program/week';
import { GET as checkGet, POST as checkPost } from '../src/pages/api/program/monday-checkin';
import { GET as stopGet, POST as stopPost } from '../src/pages/api/program/monday-stop';

process.env.SESSION_SECRET = 'test-secret-test-secret-test-secret-1234';
setSceneArt(JSON.parse(await readFile('src/lib/program/sceneArt.json', 'utf8')));
setBackend(memoryBackend());
let passed = 0;
const test = async (name: string, fn: () => unknown) => { try { await fn(); passed++; console.log(`ok   ${name}`); } catch (e) { console.error(`FAIL ${name}\n     ${(e as Error).message}`); process.exitCode = 1; } };

const child: ChildProfile = { id: 'c_monday1', ageYears: 5, skills: {}, interests: ['dinosaurs'], daysPerWeek: 5, minutesPerDay: 15, faith: false, createdAt: '2026-10-16T00:00:00.000Z' };
const since = '2026-11-02';
const MON = '2027-01-04', NEXT = '2027-01-11';
const doc = (current: number, opened: Record<string, string>, moved: NonNullable<FamilyDoc['weekly']>['moved'] = {}, checked = '2026-12-28'): FamilyDoc => {
  const d = emptyFamily();
  d.children = [child]; d.plans = { [child.id]: { ...placeChild(child), current } };
  d.weekly = { opened: Object.fromEntries(Object.entries(opened).map(([n, v]) => [`${child.id}:${n}`, v])), moved, checked };
  return d;
};
const cur = (d: FamilyDoc) => d.plans[child.id].current;
const key = 'f'.repeat(64);
const put = (d: FamilyDoc) => updateFamily(key, (x) => { for (const k of Object.keys(x)) delete (x as any)[k]; Object.assign(x, structuredClone(d)); });
const load = async () => (await loadFamily(key)).doc;
const fam = [{ email: 'parent@example.com', key, since }];

const reply = (o: unknown) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(o) }] });
let calls = 0, weekAsked = 0;
const plan0 = placeChild(child);
/** Writes the template's own words for the next week in line (the night job goes in order). */
const good = (first: number): Caller => {
  weekAsked = first - 1;
  return async (req) => {
    calls++;
    if (req.mode === 'check') return reply({ pages: Array.from({ length: 10 }, (_, i) => ({ page: i + 1, matches: true, missing: '' })) });
    const wk = plan0.weeks[weekAsked++];
    const id = /pathId "([a-z-]+)"/.exec(req.user)![1];
    const st = sceneStoryFor(wk.theme, wk.level, PLANS[wk.level].weeks[wk.baseWeek - 1], wk, readyPaths(wk.theme, wk.level).findIndex((p) => p.id === id))!;
    return reply({ ...templateContentFor(child, wk), story: { title: st.title, pathId: id, scenes: st.scenes, pages: st.pages } });
  };
};

await test('mondayOf', () => { assert.equal(mondayOf('2027-01-04'), MON); assert.equal(mondayOf('2027-01-10'), MON); assert.equal(mondayOf('2027-01-03'), '2026-12-28'); });
await test('a printed week moves on by itself on Monday, and only once that week', () => {
  const d = doc(2, { 2: '2026-12-28' });
  assert.equal(advanceFamily(d, MON, since), 1); assert.equal(cur(d), 3);
  assert.equal(advanceFamily(d, '2027-01-05', since), 0); assert.equal(cur(d), 3);
  assert.equal(checkInDue(d, child.id), 2);
});
await test('a week nobody opened stays', () => { const d = doc(2, { 1: '2026-12-20' }); advanceFamily(d, MON, since); assert.equal(cur(d), 2); });
await test('opened on Thursday: stays one more week', () => { const d = doc(2, { 2: '2026-12-31' }); advanceFamily(d, MON, since); assert.equal(cur(d), 2); advanceFamily(d, NEXT, since); assert.equal(cur(d), 3); });
await test('three weeks printed in one day move one week at a time, then hold', () => {
  const d = doc(2, { 2: '2026-12-07', 3: '2026-12-07', 4: '2026-12-07' }, {}, '2026-12-07');
  const seen = ['2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04'].map((m) => { advanceFamily(d, m, '2026-12-01'); return cur(d); });
  assert.deepEqual(seen, [3, 4, 5, 5]);
});
await test('a check-in or a manual move on Friday is not followed by another move on Monday', () => { const d = doc(3, { 3: '2026-12-20' }, { [child.id]: { on: '2027-01-01', auto: false } }); advanceFamily(d, MON, since); assert.equal(cur(d), 3); });
await test('never past the weeks that are open, or past the last week', () => {
  const d = doc(3, { 3: '2026-12-28' }); advanceFamily(d, MON, MON); assert.equal(cur(d), 3);
  const n = placeChild(child).weeks.length; const e = doc(n, { [n]: '2026-12-28' }); advanceFamily(e, MON, '2025-01-01'); assert.equal(cur(e), n);
});
await test('a family from before this starts with its saved weeks as opened, and nothing moves that week', () => {
  const d = doc(2, {}); delete d.weekly; d.content = { [`${child.id}:2`]: {} as any };
  ensureWeekly(d, MON); assert.equal(advanceFamily(d, MON, since), 0);
  advanceFamily(d, NEXT, since); assert.equal(cur(d), 3);
});

await test('the night job moves the plan, then writes this week and the 2 after it; the next night costs nothing', async () => {
  await put(doc(2, { 2: '2026-12-28' }));
  const r = await runNightly(fam, { today: MON, caller: good(3) });
  assert.deepEqual([r.moved, r.written, r.failed], [1, 3, 0], JSON.stringify(r));
  const d = await load();
  assert.deepEqual(Object.keys(d.content).sort(), [3, 4, 5].map((n) => `${child.id}:${n}`));
  assert.equal(d.weekly!.opened[`${child.id}:3`], undefined, 'writing ahead is not opening');
  const before = calls;
  const again = await runNightly(fam, { today: '2027-01-05', caller: good(3) });
  assert.equal(again.written, 0); assert.equal(calls, before);
  const open: any = await (await weekFor(key, child.id, 3, false, { since })).json();
  assert.equal(open.cached, true); assert.equal(open.content.source, 'ai');
});
await test('weeks written ahead but never opened do not move the plan', async () => { await runNightly(fam, { today: NEXT, caller: good(6) }); assert.equal(cur(await load()), 3); });
await test('opening a week is remembered once', async () => {
  await markOpened(key, child.id, 3, NEXT); await markOpened(key, child.id, 3, '2027-01-14');
  assert.equal((await load()).weekly!.opened[`${child.id}:3`], NEXT);
});
await test('a bad night leaves the plan moved and stops after one try per child', async () => {
  await put(doc(2, { 2: '2026-12-28' }));
  const r = await runNightly(fam, { today: MON, caller: async () => reply('nope') });
  assert.deepEqual([r.moved, r.written, r.notReady], [1, 0, 1]);
});
await test('out of time: no new story is started', async () => { await put(doc(2, { 2: '2026-12-28' })); const r = await runNightly(fam, { today: MON, caller: good(3), budgetMs: -1 }); assert.equal(r.outOfTime, true); assert.equal(r.written, 0); assert.equal(r.moved, 1); });

const moved = () => doc(3, { 2: '2026-12-28' }, { [child.id]: { on: MON, auto: true } }, MON);
await test('email: this week, the check-in for last week, no name placeholder, no dashes', () => {
  const m = buildMonday(moved(), key, MON)!;
  assert.match(m.email.subject, /^Week 3 is ready/); assert.match(m.email.text, /HOW DID WEEK 2 GO/);
  const all = m.email.html + m.email.text + m.email.subject + m.email.preview;
  assert.ok(!/\{\{|[—–]|undefined|example\.com/.test(all));
  assert.match(m.email.text, /17350 State Hwy/); assert.match(m.email.html, /monday-stop/);
});
await test('email: stays quiet when stopped, already sent this week, or 3 in a row went unopened', () => {
  const d = moved(); d.mail = { off: true }; assert.equal(buildMonday(d, key, MON), null);
  d.mail = { last: MON }; assert.equal(buildMonday(d, key, MON), null);
  d.weekly!.opened = {}; d.mail = { last: '2026-12-28', quiet: 2 }; assert.equal(buildMonday(d, key, MON), null);
  d.weekly!.opened = { [`${child.id}:3`]: '2026-12-29' }; assert.equal(buildMonday(d, key, MON)!.quiet, 0);
});

const sent: any[] = [];
let unsubscribed = false;
globalThis.fetch = (async (u: any, init: any) => {
  if (String(u).includes('/contacts/')) return new Response(JSON.stringify({ id: 'x', email: 'parent@example.com', unsubscribed }));
  sent.push(JSON.parse(init.body)); return new Response('{"id":"e1"}');
}) as typeof fetch;
process.env.RESEND_API_KEY = 'test'; process.env.OWNER_EMAIL = 'owner@example.com';
await test('sending is off by default: no lookup, no email', async () => {
  for (const v of [undefined, '', 'true', 'ON']) {
    if (v === undefined) delete process.env.MEMBER_MONDAY_EMAIL; else process.env.MEMBER_MONDAY_EMAIL = v;
    const r = await runMonday(async () => { throw new Error('looked up members'); }, MON);
    assert.deepEqual(r, { mode: 'off', sent: 0, skipped: 0, failed: 0 });
  }
  assert.equal(sent.length, 0);
});
await test('"owner" sends only to the owner and leaves the family record alone', async () => {
  await put(moved()); process.env.MEMBER_MONDAY_EMAIL = 'owner';
  assert.equal((await runMonday(async () => fam, MON)).sent, 1);
  assert.deepEqual(sent.pop().to, ['owner@example.com']); assert.equal((await load()).mail, undefined);
});
await test('"on" sends one email a week, and none to someone who unsubscribed', async () => {
  process.env.MEMBER_MONDAY_EMAIL = 'on'; unsubscribed = true;
  assert.equal((await runMonday(async () => fam, MON)).skipped, 1); unsubscribed = false;
  assert.equal((await runMonday(async () => fam, MON)).sent, 1); assert.deepEqual(sent.pop().to, ['parent@example.com']);
  assert.equal((await runMonday(async () => fam, MON)).sent, 0);
});

const t = makeScopedToken('checkin', { key, childId: child.id, weekIndex: 2 }, 14);
const ctx = (path: string, form?: Record<string, string>) => { const url = new URL(path, 'https://tracelings.com'); return { url, request: new Request(url, form ? { method: 'POST', body: new URLSearchParams(form) } : {}) } as any; };
await test('links only do their own job', () => {
  assert.ok(readScopedToken('checkin', t)); assert.equal(readScopedToken('emails', t), null); assert.equal(readLinkToken(t), null);
  assert.equal(readScopedToken('checkin', t.slice(0, -2) + 'xx'), null);
  assert.equal(readScopedToken('checkin', makeScopedToken('checkin', { key }, -1)), null);
});
await test('opening the check-in link changes nothing; Save records it and keeps the current week', async () => {
  await put(moved()); const before = JSON.stringify(await load());
  const page = await (await checkGet(ctx(`/x/?t=${t}&a=more`)) as Response).text();
  assert.match(page, /How did week 2 go/); assert.match(page, /value="still-working" checked/);
  assert.equal(JSON.stringify(await load()), before);
  const res = await checkPost(ctx('/x/', { t, 'letter-sounds': 'still-working' })) as Response;
  assert.equal(res.status, 200);
  const d = await load(); assert.equal(d.checkIns.length, 1); assert.equal(cur(d), 3); assert.equal(checkInDue(d, child.id), undefined);
});
await test('a check-in with nothing picked, a made-up answer or an old week saves nothing', async () => {
  await put(moved());
  assert.equal((await checkPost(ctx('/x/', { t })) as Response).status, 400);
  assert.equal((await checkPost(ctx('/x/', { t, 'letter-sounds': 'maybe' })) as Response).status, 410);
  await updateFamily(key, (d) => { d.plans[child.id].current = 6; });
  assert.match(await (await checkPost(ctx('/x/', { t, 'letter-sounds': 'got-it' })) as Response).text(), /already behind/);
  assert.equal((await load()).checkIns.length, 0);
});
await test('a check-in for the current week still moves the plan on', async () => {
  await put(doc(2, { 2: MON })); await saveCheckIn(key, { childId: child.id, weekIndex: 2, results: { 'letter-sounds': 'got-it' } }, MON);
  const d = await load(); assert.equal(cur(d), 3); assert.deepEqual(d.weekly!.moved[child.id], { on: MON, auto: false });
});
await test('stop link: opening it changes nothing, the button turns the email off', async () => {
  const s = makeScopedToken('emails', { key }, 30);
  await stopGet(ctx(`/x/?t=${s}`)); assert.equal((await load()).mail?.off, undefined);
  await stopPost(ctx('/x/', { t: s })); assert.equal((await load()).mail?.off, true);
});
console.log(`${passed} passed`);
