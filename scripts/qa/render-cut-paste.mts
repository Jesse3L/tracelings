// Renders every cut and paste page type and level (Letter and A4, 12 seeds so every theme shows up) and reports
// text past the margins and pieces drawn off the page. Pass any argument to also write PNGs of the Letter pages for
// seeds 1 and 2 to $QA_OUT/cut-paste (default /tmp/tracelings-qa).
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const sharp = (await import('sharp')).default;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { pageToSvg } = await import(ROOT + '/src/lib/render.ts');
const { loadThemeIcons } = await import(ROOT + '/src/lib/program/themes.ts');
const cut = await import(ROOT + '/src/lib/cutAndPaste.ts');
await loadThemeIcons(cut.CUT_THEMES(), (u: string) => readFile(path.join(ROOT, 'public', u), 'utf8'));
const { PDFDocument, StandardFonts } = await import('@cantoo/pdf-lib');
const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
const out = (process.env.QA_OUT ?? '/tmp/tracelings-qa') + '/cut-paste'; await mkdir(out, { recursive: true });
const png = process.argv.length > 2;
let problems = 0, pages = 0;
for (const kind of cut.CUT_KINDS) for (const level of cut.CUT_LEVELS) for (const paper of ['letter', 'a4']) for (let seed = 1; seed <= 12; seed++) {
  const name = `${kind.v}-${level.v}-${paper}-${seed}`;
  const page = cut.buildCutPage({ kind: kind.v, level: level.v, paper, credit: true, seed });
  pages++;
  for (const it of page.items) if (it.kind === 'text' && it.text) {
    const tw = font.widthOfTextAtSize(it.text.replace(/[^\x20-\x7e]/g, 'x'), it.size);
    const x0 = it.align === 'left' ? it.x : it.align === 'center' ? it.x - tw / 2 : it.x - tw;
    if (x0 < 30 || x0 + tw > page.w - 30 || it.y > page.h - 20) { problems++; console.log('OVER', name, JSON.stringify(it.text).slice(0, 60)); }
  }
  for (const it of page.items) if (it.kind === 'path') {
    const xs: number[] = [], ys: number[] = [];
    for (const [, c, args] of it.d.matchAll(/([MLHVQZ])([^MLHVQZ]*)/g)) {
      const n = (args.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      if (c === 'H') xs.push(...n); else if (c === 'V') ys.push(...n); else n.forEach((v, i) => (i % 2 ? ys : xs).push(v));
    }
    if (it.dash && (Math.max(...ys) > page.h - 40 - 30 || Math.min(...xs) < 39 || Math.max(...xs) > page.w - 39)) { problems++; console.log('EDGE', name); break; }
  }
  if (png && paper === 'letter' && seed <= 2) {
    const svg = pageToSvg(page).replace('width="100%"', `width="${page.w}" height="${page.h}"`).replace(/font-family="[^"]*"/g, 'font-family="Helvetica, Arial, Liberation Sans, DejaVu Sans, sans-serif"');
    await sharp(Buffer.from(svg), { density: 110 }).flatten({ background: '#fff' }).png().toFile(`${out}/${name}.png`);
  }
}
console.log(`${pages} pages, ${problems} problems`);
