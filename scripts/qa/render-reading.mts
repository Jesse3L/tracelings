import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const sharp = (await import('sharp').catch(()=>import('sharp'))).default;
// Renders every reading comprehension page (3 levels x 3 kinds x 12 stories x 2 papers) and reports text that runs
// past the margins. Pass any argument to also write PNGs of a sample to $QA_OUT (default /tmp/tracelings-qa/reading).
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { pageToSvg } = await import(ROOT + '/src/lib/render.ts');
const { loadThemeIcons } = await import(ROOT + '/src/lib/program/themes.ts');
const rc = await import(ROOT + '/src/lib/readingComprehension.ts');
await loadThemeIcons(rc.RC_THEMES(), (u: string) => readFile(path.join(ROOT, 'public', u), 'utf8'));
const { PDFDocument, StandardFonts } = await import('@cantoo/pdf-lib'); const doc = await PDFDocument.create(); const font = await doc.embedFont(StandardFonts.Helvetica);
const out = (process.env.QA_OUT ?? '/tmp/tracelings-qa') + '/reading'; await mkdir(out, { recursive: true });
const which = process.argv.slice(2);
for (const level of ['pre-k','kindergarten','first-grade'] as const)
 for (const kind of ['questions','sequence','draw'] as const)
  for (let s = 0; s < 12; s++) for (const paper of ['letter','a4'] as const) {
   const page = rc.buildReadingPage({ kind, level, story: s, paper, credit: true });
   // overflow check: any text beyond margins
   for (const it of page.items) if (it.kind==='text') {
     const tw = font.widthOfTextAtSize(it.text, it.size);
     const x0 = it.align==='left'? it.x : it.align==='center'? it.x-tw/2 : it.x-tw;
     if (x0 < 30 || x0+tw > page.w-38 || it.y > page.h-20) console.log('OVER', level, kind, s, paper, JSON.stringify(it.text).slice(0,60), Math.round(x0+tw));
   }
   if (which.length && !((s===8||s===9||s===4) && paper==='a4') && !(s===0 && paper==='letter')) continue;
   if (!which.length) continue;
   const svg = pageToSvg(page).replace('width="100%"', `width="${page.w}" height="${page.h}"`).replace(/font-family="[^"]*"/g,'font-family="Helvetica, Arial, Liberation Sans, DejaVu Sans, sans-serif"');
   await sharp(Buffer.from(svg), { density: 110 }).flatten({background:'#fff'}).png().toFile(`${out}/rc-${level}-${kind}-${s}-${paper}.png`);
 }
