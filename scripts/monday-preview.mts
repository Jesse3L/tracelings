// Renders the Monday email to members with made-up children, plus the check-in page, at 390px and 700px.
//   npx tsx scripts/monday-preview.mts <outDir>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { SITE_URL } from '../src/lib/email/templates';
import { buildMonday } from '../src/lib/server/mondayEmail';
import { emptyFamily } from '../src/lib/server/programStore';
import { placeChild } from '../src/lib/program/engine';
import { templateContentFor } from '../src/lib/program/templates';
import { setSceneArt } from '../src/lib/program/story';
import { checkInForm } from '../src/pages/api/program/monday-checkin';
import { plainPage } from '../src/lib/server/plainPage';
import type { ChildProfile, FamilyDoc } from '../src/lib/program/types';

process.env.SESSION_SECRET ??= 'preview-only-preview-only-preview-only';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] ?? 'monday-preview');
fs.mkdirSync(out, { recursive: true });
setSceneArt(JSON.parse(fs.readFileSync(path.join(root, 'src/lib/program/sceneArt.json'), 'utf8')));

const kid = (id: string, ageYears: 4 | 5, interests: ChildProfile['interests']): ChildProfile => ({ id, ageYears, skills: {}, interests, daysPerWeek: 5, minutesPerDay: 15, faith: false, createdAt: '2026-11-02T00:00:00.000Z' });
const family = (kids: ChildProfile[], auto: boolean): FamilyDoc => {
  const d = emptyFamily();
  d.children = kids;
  d.weekly = { opened: {}, moved: {}, checked: '2027-01-04' };
  for (const k of kids) {
    const plan = { ...placeChild(k), current: 5 };
    d.plans[k.id] = plan;
    d.content[`${k.id}:5`] = { ...templateContentFor(k, plan.weeks[4]), source: 'ai' };
    if (auto) { d.weekly.opened[`${k.id}:4`] = '2026-12-28'; d.weekly.moved[k.id] = { on: '2027-01-04', auto: true }; }
  }
  return d;
};
const one = family([kid('c_preview1', 5, ['trains', 'space'])], true);
const pages: Record<string, string> = {
  'monday-one-child': buildMonday(one, 'a'.repeat(64), '2027-01-04')!.email.html,
  'monday-two-children': buildMonday(family([kid('c_preview1', 5, ['trains']), kid('c_preview2', 4, ['ocean'])], true), 'a'.repeat(64), '2027-01-04')!.email.html,
  'monday-on-a-break': buildMonday(family([kid('c_preview1', 5, ['trains'])], false), 'a'.repeat(64), '2027-01-04')!.email.html,
  'check-in-page': await plainPage('How did week 4 go?', checkInForm(one.plans.c_preview1.weeks[3], 'x', 'well')).text(),
};
fs.writeFileSync(path.join(out, 'monday-one-child.txt'), buildMonday(one, 'a'.repeat(64), '2027-01-04')!.email.text);
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
for (const [name, html] of Object.entries(pages)) {
  const f = path.join(out, `${name}.html`);
  fs.writeFileSync(f, html.split(`${SITE_URL}/`).join(`file://${root}/public/`).split('src="/').join(`src="file://${root}/public/`));
  for (const w of [390, 700]) {
    const p = await b.newPage({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2 });
    await p.goto(`file://${f}`);
    const sw = await p.evaluate('document.documentElement.scrollWidth');
    if (sw > w) console.log('SIDEWAYS SCROLL', name, w, sw);
    await p.screenshot({ path: path.join(out, `${name}-${w}.png`), fullPage: true });
    await p.close();
  }
}
await b.close();
console.log('written to', out);
