// Segment lookup after the Resend segments were renamed (Nov 2026), with no network: alias matching, segmentIds(),
// setup never making a duplicate, broadcasts finding the renamed list, and the segment repair (counts only).
//   npx tsx scripts/test-segment-names.mts
import { createServer } from 'node:http';
import { segmentMatches, findSegment, SEGMENT_ALIASES } from '../src/lib/email/audience';

let pass = 0, fail = 0;
const ok = (c: unknown, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// ---------- matching ----------
ok(segmentMatches('prospects', 'prospects') && segmentMatches('teachers', 'teachers'), 'old names');
ok(segmentMatches('prospects', 'Tracelings – Families') && segmentMatches('teachers', 'Tracelings – Teachers'), 'renamed (en dash)');
ok(segmentMatches('prospects', 'Tracelings - Families') && segmentMatches('teachers', 'Tracelings - Teachers'), 'renamed (hyphen)');
ok(segmentMatches('prospects', '  tracelings – FAMILIES ') && segmentMatches('teachers', 'TEACHERS'), 'case-insensitive and trimmed');
ok(!segmentMatches('prospects', 'Tracelings – Teachers') && !segmentMatches('teachers', 'Tracelings – Families'), 'no cross match');
ok(!segmentMatches('prospects', 'Swing Spot – Customers') && !segmentMatches('prospects', 'Saleslip – Customers') && !segmentMatches('prospects', 'General'), 'other sites never match');
ok(!segmentMatches('prospects', undefined) && !segmentMatches('prospects', ''), 'empty never matches');
ok(SEGMENT_ALIASES.prospects[0] === 'prospects' && SEGMENT_ALIASES.teachers[0] === 'teachers', 'first alias is the setup name');
ok(findSegment('prospects', [{ id: 'old', name: 'prospects' }, { id: 'new', name: 'Tracelings – Families' }])?.id === 'new', 'renamed name wins over a stray old one');

// ---------- mock Resend ----------
const segments = [
  { id: 'seg-ss', name: 'Swing Spot – Customers' },
  { id: 'seg-fam', name: 'Tracelings – Families' },
  { id: 'seg-tch', name: 'Tracelings – Teachers' },
  { id: 'seg-sl', name: 'Saleslip – Customers' },
];
const P = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v, type: 'string' }]));
const tl = (audience: string, extra: Record<string, string> = {}) => P({ audience, source: 'name-tracing', signup_date: '2026-11-25', interest: 'letters', member: 'false', ...extra });
const contacts: any[] = [
  { id: 'in-fam', unsubscribed: false, properties: tl('family') },
  { id: 'in-tch', unsubscribed: false, properties: tl('teacher') },
  { id: 'orph-fam1', unsubscribed: false, properties: tl('family') },
  { id: 'orph-fam2', unsubscribed: false }, // list leaves properties out: fetched one by one
  { id: 'orph-tch', unsubscribed: false, properties: tl('teacher') },
  { id: 'orph-unsub', unsubscribed: true, properties: tl('family') },
  { id: 'orph-member', unsubscribed: false, properties: tl('family', { member: 'true' }) },
  { id: 'orph-tch-member', unsubscribed: false, properties: tl('teacher', { member: 'true' }) },
  // Other sites' contacts: only fallbacks, or another site's own source with no Tracelings signup_date or interest.
  { id: 'swing', unsubscribed: false, properties: P({ audience: 'family', source: 'unknown', signup_date: 'unknown', interest: 'general', member: 'false' }) },
  { id: 'saleslip', unsubscribed: false, properties: P({ audience: 'family', source: 'checkout', member: 'false' }) },
  { id: 'bare', unsubscribed: false, properties: {} },
];
const full: Record<string, any> = { 'orph-fam2': { id: 'orph-fam2', unsubscribed: false, properties: tl('family', { source: 'import-oct-2026', interest: 'general' }) } };
const members: Record<string, string[]> = { 'seg-fam': ['in-fam'], 'seg-tch': ['in-tch'], 'seg-ss': ['swing'], 'seg-sl': ['saleslip'] };
const created: string[] = [];
const added: [string, string][] = [];
const broadcasts: any[] = [];
const newContacts: any[] = [];
const srv = createServer((req, res) => {
  let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
    res.setHeader('content-type', 'application/json');
    const u = new URL(req.url!, 'http://x');
    const page = (data: unknown[]) => res.end(JSON.stringify({ data, has_more: false }));
    const p = u.pathname;
    let m: RegExpMatchArray | null;
    if (p === '/segments' && req.method === 'GET') return page(segments);
    if (p === '/segments' && req.method === 'POST') { const name = JSON.parse(b).name; created.push(name); segments.push({ id: `seg-${name}`, name }); return res.end(JSON.stringify({ id: `seg-${name}` })); }
    if ((m = p.match(/^\/segments\/([^/]+)\/contacts$/))) return page((members[m[1]] ?? []).map((id) => ({ id })));
    if ((m = p.match(/^\/contacts\/([^/]+)\/segments\/([^/]+)$/)) && req.method === 'POST') { added.push([m[1], m[2]]); return res.end('{}'); }
    if (p === '/contacts' && req.method === 'POST') { newContacts.push(JSON.parse(b)); return res.end(JSON.stringify({ id: `new${newContacts.length}` })); }
    if (p === '/contacts') return page(contacts);
    if ((m = p.match(/^\/contacts\/([^/]+)$/))) { const c = full[m[1]] ?? contacts.find((x) => x.id === m![1]); if (c) return res.end(JSON.stringify(c)); res.statusCode = 404; return res.end('{"name":"not_found"}'); }
    if (p === '/broadcasts' && req.method === 'GET') return page(broadcasts);
    if (p === '/broadcasts' && req.method === 'POST') { const x = JSON.parse(b); broadcasts.push({ ...x, id: `bc${broadcasts.length}`, status: 'draft' }); return res.end(JSON.stringify({ id: `bc${broadcasts.length - 1}` })); }
    if (['/contact-properties', '/topics', '/events', '/templates', '/automations'].includes(p) && req.method === 'GET') return page([]);
    if (req.method === 'POST' || req.method === 'PATCH') return res.end(JSON.stringify({ id: `x${Math.random().toString(36).slice(2, 8)}` }));
    res.statusCode = 404; res.end('{"name":"not_found"}');
  });
}).listen(4198);
process.env.RESEND_API_KEY = 're_test';
process.env.RESEND_BASE_URL = 'http://127.0.0.1:4198';

const email = await import('../src/lib/server/email.ts');
const admin = await import('../src/lib/server/emailAdmin.ts');

// segmentIds resolves the renamed lists, never another site's.
const ids = await email.segmentIds(true);
ok(ids.prospects === 'seg-fam' && ids.teachers === 'seg-tch', `segmentIds: ${JSON.stringify(ids)}`);
const look: any = await admin.segmentLookup();
ok(look.ok && look.resolved.prospects.name === 'Tracelings – Families' && look.resolved.teachers.name === 'Tracelings – Teachers', 'segments action shows the resolved names');

// Setup with renamed segments: reports them as existing and creates nothing.
const rep: any = await admin.setup();
ok(created.length === 0, `setup created no duplicate segment (${created.join(', ')})`);
ok(rep.segments.prospects?.id === 'seg-fam' && rep.segments.prospects.status === 'exists' && rep.segments.teachers?.id === 'seg-tch', 'setup reports renamed segments as existing');

// The weekly email and the Christmas broadcast now find Families instead of failing with setup_needed.
const w = await admin.broadcastCreateFrom({ subject: 's', preview: 'p', html: '<p>h</p>', text: 't' }, 'Weekly 2026-11-29', 'prospects');
ok(w.id && broadcasts.at(-1).segment_id === 'seg-fam', 'weekly draft goes to Families');
const x: any = await admin.broadcastCreate('xmas-book-a');
ok(x.id && broadcasts.at(-1).segment_id === 'seg-fam', 'xmas-book-a draft goes to Families');

// New sign-ups land in the renamed segment.
email._resetEmailCache();
const r = await email.addSignup('new@example.com', 'name-tracing');
ok(r.created && JSON.stringify(newContacts.at(-1)?.segments) === '[{"id":"seg-fam"}]', `new family sign-up joins Families: ${JSON.stringify(newContacts.at(-1)?.segments)}`);
await email.addSignup('t@austinisd.org', 'name-tracing');
ok(JSON.stringify(newContacts.at(-1)?.segments) === '[{"id":"seg-tch"}]', 'new teacher sign-up joins Teachers');

// Tracelings contact rule.
ok(email.tracelingsByProps(contacts.find((c) => c.id === 'orph-fam1')) === 'family', 'own properties: family');
ok(email.tracelingsByProps(contacts.find((c) => c.id === 'orph-tch')) === 'teacher', 'own properties: teacher');
ok(email.tracelingsByProps(contacts.find((c) => c.id === 'swing')) === null, 'fallback values alone are not Tracelings');
ok(email.tracelingsByProps(contacts.find((c) => c.id === 'saleslip')) === null, "another site's source is not Tracelings");
ok(email.tracelingsByProps(contacts.find((c) => c.id === 'bare')) === null, 'no properties is not Tracelings');

// Repair: dry run counts, apply adds, never touches other sites, unsubscribed or family members.
const dry = await email.repairSegments(false, 0);
ok(dry.dry_run && dry.added === 0 && added.length === 0, 'dry run adds nothing');
ok(dry.to_families === 2 && dry.to_teachers === 2 && dry.skipped_unsubscribed === 1 && dry.skipped_member === 1, `dry run counts ${JSON.stringify(dry)}`);
const done = await email.repairSegments(true, 0);
ok(done.added === 4 && done.failed === 0, `apply added ${done.added}`);
const to = (id: string) => added.filter(([c]) => c === id).map(([, s]) => s);
ok(to('orph-fam1')[0] === 'seg-fam' && to('orph-fam2')[0] === 'seg-fam', 'families to Families (incl. one fetched one by one)');
ok(to('orph-tch')[0] === 'seg-tch' && to('orph-tch-member')[0] === 'seg-tch', 'teachers to Teachers (teacher members stay teachers)');
ok(!to('orph-unsub').length && !to('orph-member').length, 'unsubscribed and family members skipped');
ok(!to('swing').length && !to('saleslip').length && !to('bare').length && !to('in-fam').length, 'other sites and already-listed contacts untouched');
ok(added.every(([, s]) => s === 'seg-fam' || s === 'seg-tch'), 'only Tracelings segments written');
ok(!JSON.stringify(done).includes('@'), 'result has no addresses');

srv.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
