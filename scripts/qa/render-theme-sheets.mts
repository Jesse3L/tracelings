// QA render for /worksheets/<theme>/ pages: every theme x kind x level, US Letter and A4, with a long name.
// Run: npx tsx scripts/qa/render-theme-sheets.mts [outDir]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { pageToSvg } from '../../src/lib/render';
import { loadThemeIcons } from '../../src/lib/program/themes';
import { THEME_SHEET_KINDS, buildThemeSheet } from '../../src/lib/themeSheets';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = process.argv[2] ?? '/tmp/pseo-render';
await mkdir(out, { recursive: true });
const themes = JSON.parse(await readFile(path.join(ROOT, 'pseo/data/themes.json'), 'utf8')).rows.filter((r: any) => r.publish).map((r: any) => r.theme);
await loadThemeIcons(themes, (u) => readFile(path.join(ROOT, 'public', u), 'utf8'));
let n = 0;
for (const theme of themes) for (const k of THEME_SHEET_KINDS) for (const level of ['pre-k', 'kindergarten'] as const) for (const paper of ['letter', 'a4'] as const) {
  const page = buildThemeSheet({ kind: k.v, theme, level, name: paper === 'a4' ? 'Maximiliana Christabel' : 'Leo', paper, credit: true, seed: 1 });
  const svg = pageToSvg(page).replace('width="100%"', `width="${page.w}" height="${page.h}"`).replace(/font-family="[^"]*"/g, 'font-family="Helvetica, Arial, Liberation Sans, DejaVu Sans, sans-serif"');
  await sharp(Buffer.from(svg), { density: 110 }).flatten({ background: '#fff' }).png().toFile(path.join(out, `${theme}-${k.v}-${level}-${paper}.png`));
  n++;
}
console.log(n, 'pages rendered to', out);
