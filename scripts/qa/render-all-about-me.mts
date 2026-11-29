// QA render for /all-about-me-worksheet/: every kind, a few decorations, short and long names, Letter and A4.
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { pageToSvg } from '../../src/lib/render';
import { loadThemeIcons } from '../../src/lib/program/themes';
import { AAM_KINDS, buildAllAboutMePage } from '../../src/lib/allAboutMe';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = process.argv[2] ?? '/tmp/aam-render';
await mkdir(out, { recursive: true });
await loadThemeIcons(['dinosaurs', 'unicorns'], (u) => readFile(path.join(ROOT, 'public', u), 'utf8'));
const cases = [['letter', 'Leo', 'stars'], ['a4', 'Maximiliana Christabel', 'dinosaurs'], ['letter', '', 'unicorns'], ['letter', 'Ana', 'hearts']] as const;
for (const k of AAM_KINDS) for (const [paper, name, decor] of cases) {
  const page = buildAllAboutMePage({ kind: k.v, name, decor, paper, credit: true });
  const svg = pageToSvg(page).replace('width="100%"', `width="${page.w}" height="${page.h}"`).replace(/font-family="[^"]*"/g, 'font-family="Helvetica, Arial, Liberation Sans, DejaVu Sans, sans-serif"');
  await sharp(Buffer.from(svg), { density: 110 }).flatten({ background: '#fff' }).png().toFile(path.join(out, `${k.v}-${paper}-${decor}-${name ? name.length : 0}.png`));
}
