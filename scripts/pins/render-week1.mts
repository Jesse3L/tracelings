// Renders the week 1 pages (the free weeks) used on the homeschool pins, to PNG in scripts/pins/img/.
//   Pre-K and Kindergarten 36-week plans: week 1 from the pack maker.
//   Personalized program: week 1 for a dinosaur-loving Pre-K child and a truck-loving kindergartner.
// "Emma" and "Leo" are sample names typed here, the same way the site's previews use "Emma".
// Run: npx -y tsx scripts/pins/render-week1.mts   (then make-pins.py picks the files up from pins.json)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import { pageToSvg, imagesIn, setSvgImageHref } from '../../src/lib/render';
import { loadFont } from '../../src/lib/fontshape';
import { PLANS, buildWeekPack } from '../../src/lib/homeschool';
import { setSceneArt } from '../../src/lib/program/story';
import { loadThemeIcons, THEME_IDS } from '../../src/lib/program/themes';
import { placeChild } from '../../src/lib/program/engine';
import { buildProgramWeek } from '../../src/lib/program/pages';
import { templateContentFor } from '../../src/lib/program/templates';
import type { ChildProfile } from '../../src/lib/program/types';
import type { Page } from '../../src/lib/sheet';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'scripts/pins/img');
const fetcher = async (url: string) => {
  const buf = await readFile(path.join(ROOT, 'public', url));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
};
const bubble = await loadFont('bubble', fetcher);
await loadThemeIcons(THEME_IDS, (u) => readFile(path.join(ROOT, 'public', u), 'utf8'));
setSceneArt(JSON.parse(await readFile(path.join(ROOT, 'src/lib/program/sceneArt.json'), 'utf8')));
const dataUri = new Map<string, string>();
setSvgImageHref((src) => dataUri.get(src) ?? src);
await mkdir(OUT, { recursive: true });

// The pages each pin shows (1-based page numbers in that week's PDF). Only these are written.
const PICK: Record<string, number[]> = {
  'pre-k': [1, 2, 3, 4], // plan, name tracing, find the letters, bubble name
  kindergarten: [1, 2, 4, 6], // plan, name tracing, bubble name, sight words
  'program-dinosaurs': [2, 7, 9, 11], // picture book cover sheet, bubble name, ten frames, word problems
  'program-trucks': [2, 8, 11, 12], // picture book cover sheet, bubble name, sight words, word problems
};

async function png(page: Page, name: string) {
  for (const src of imagesIn([page])) {
    if (!dataUri.has(src)) dataUri.set(src, `data:image/png;base64,${(await readFile(path.join(ROOT, 'public', src))).toString('base64')}`);
  }
  const svg = pageToSvg(page)
    .replace('width="100%"', `width="${page.w}" height="${page.h}"`)
    .replace(/font-family="[^"]*"/g, 'font-family="Helvetica, Arial, Liberation Sans, DejaVu Sans, sans-serif"');
  const file = path.join(OUT, `${name}.png`);
  await writeFile(file, await sharp(Buffer.from(svg), { density: 200 }).resize({ width: 800 }).flatten({ background: '#ffffff' }).png().toBuffer());
  console.log(path.relative(ROOT, file));
}

for (const [level, name] of [['pre-k', 'Emma'], ['kindergarten', 'Leo']] as const) {
  const pages = buildWeekPack({ level, week: PLANS[level].weeks[0], name, paper: 'letter', credit: true, bubble });
  for (const n of PICK[level]) await png(pages[n - 1], `${level}-week-1-p${n}`);
}

const kids: { tag: string; name: string; p: Partial<ChildProfile> }[] = [
  { tag: 'program-dinosaurs', name: 'Emma', p: { ageYears: 4, interests: ['dinosaurs'] } },
  { tag: 'program-trucks', name: 'Leo', p: { ageYears: 5, interests: ['trucks'], skills: { 'letter-names': 'got-it' } } },
];
for (const k of kids) {
  const profile = { id: `c_${k.tag}`, skills: {}, daysPerWeek: 5, minutesPerDay: 15, faith: false, createdAt: '2026-11-29', ...k.p } as ChildProfile;
  const plan = placeChild(profile);
  const week = plan.weeks[0];
  const pages = buildProgramWeek({ name: k.name, profile, week, content: templateContentFor(profile, week), paper: 'letter', credit: true, bubble, planLength: plan.weeks.length });
  if (pages.length < Math.max(...PICK[k.tag])) throw new Error(`${k.tag}: week 1 has ${pages.length} pages, the pick list needs more`);
  for (const n of PICK[k.tag]) await png(pages[n - 1], `${k.tag}-week-1-p${n}`);
}
