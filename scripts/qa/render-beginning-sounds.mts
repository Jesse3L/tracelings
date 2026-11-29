// QA render for /beginning-sounds-worksheets/: every letter x kind x level (Letter), plus A4 for one letter.
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { pageToSvg } from '../../src/lib/render';
import { loadThemeIcons } from '../../src/lib/program/themes';
import { BS_KINDS, BS_LETTERS, BS_THEMES, buildBeginningSoundsPage, picturesByLetter } from '../../src/lib/beginningSounds';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = process.argv[2] ?? '/tmp/bs-render';
await mkdir(out, { recursive: true });
await loadThemeIcons(BS_THEMES(), (u) => readFile(path.join(ROOT, 'public', u), 'utf8'));
for (const l of BS_LETTERS()) console.log(l, picturesByLetter()[l].map((p) => p.word).join(', '));
const letters = process.argv[3] ? process.argv[3].split(',') : BS_LETTERS();
for (const l of letters) for (const k of BS_KINDS) for (const level of ['pre-k', 'kindergarten'] as const) for (const paper of (l === 'b' ? ['letter', 'a4'] : ['letter']) as ('letter' | 'a4')[]) {
  const page = buildBeginningSoundsPage({ kind: k.v, letter: l, level, paper, credit: true, seed: 1 });
  const svg = pageToSvg(page).replace('width="100%"', `width="${page.w}" height="${page.h}"`).replace(/font-family="[^"]*"/g, 'font-family="Helvetica, Arial, Liberation Sans, DejaVu Sans, sans-serif"');
  await sharp(Buffer.from(svg), { density: 110 }).flatten({ background: '#fff' }).png().toFile(path.join(out, `${l}-${k.v}-${level}-${paper}.png`));
}
