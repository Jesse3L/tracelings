// Renders every telling time and money page type and level (Letter and A4, 4 seeds) and reports text past the
// margins. Pass any argument to also write PNGs of seed 1 to $QA_OUT/time-money (default /tmp/tracelings-qa).
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const sharp = (await import('sharp')).default;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { pageToSvg } = await import(ROOT + '/src/lib/render.ts');
const clocks = await import(ROOT + '/src/lib/clocks.ts');
const money = await import(ROOT + '/src/lib/money.ts');
const { PDFDocument, StandardFonts } = await import('@cantoo/pdf-lib');
const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
const out = (process.env.QA_OUT ?? '/tmp/tracelings-qa') + '/time-money'; await mkdir(out, { recursive: true });
const png = process.argv.length > 2;
let problems = 0;
const jobs: [string, any][] = [];
for (const kind of clocks.CLOCK_KINDS) for (const level of clocks.CLOCK_LEVELS) for (const paper of ['letter', 'a4']) for (let seed = 1; seed <= 4; seed++)
  jobs.push([`time-${kind.v}-${level.v}-${paper}-${seed}`, clocks.buildClockPage({ kind: kind.v, level: level.v, paper, credit: true, seed })]);
for (const kind of money.MONEY_KINDS) for (const level of money.MONEY_LEVELS) for (const paper of ['letter', 'a4']) for (let seed = 1; seed <= 4; seed++)
  jobs.push([`money-${kind.v}-${level.v}-${paper}-${seed}`, money.buildMoneyPage({ kind: kind.v, level: level.v, paper, credit: true, seed })]);
for (const [name, page] of jobs) {
  for (const it of page.items) if (it.kind === 'text' && it.text) {
    const tw = font.widthOfTextAtSize(it.text.replace(/[^\x20-\x7e¢]/g, 'x'), it.size);
    const x0 = it.align === 'left' ? it.x : it.align === 'center' ? it.x - tw / 2 : it.x - tw;
    if (x0 < 30 || x0 + tw > page.w - 30 || it.y > page.h - 20) { problems++; console.log('OVER', name, JSON.stringify(it.text).slice(0, 60)); }
  }
  for (const it of page.items) if ((it.kind === 'dot') && (it.cy > page.h - 50)) { problems++; console.log('LOW', name); }
  if (png && name.endsWith('letter-1')) {
    const svg = pageToSvg(page).replace('width="100%"', `width="${page.w}" height="${page.h}"`).replace(/font-family="[^"]*"/g, 'font-family="Helvetica, Arial, Liberation Sans, DejaVu Sans, sans-serif"');
    await sharp(Buffer.from(svg), { density: 110 }).flatten({ background: '#fff' }).png().toFile(`${out}/${name}.png`);
  }
}
console.log(`${jobs.length} pages, ${problems} problems`);
