// Render check for the paid Kindergarten Reading and Math Pack: builds it at US Letter and A4, with a long name and
// with no name, flags anything drawn off the page or text running past the margin, recomputes the answers printed in
// the number sentences, and writes the PDFs plus contact sheets to look at.
// Run: npx -y tsx scripts/render-kinder-pack.mts <outDir>
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import { pageToSvg, pagesToPdf } from '../src/lib/render';
import { loadFont } from '../src/lib/fontshape';
import { loadThemeIcons } from '../src/lib/program/themes';
import { textW } from '../src/lib/homeschool';
import { PACK_THEMES, buildKinderPack } from '../src/lib/kinderPack';
import { PACKS } from '../src/lib/pack';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] ?? 'render-kinder-pack';
await mkdir(out, { recursive: true });
const pub = (u: string) => path.join(ROOT, 'public', u);
await loadThemeIcons(PACK_THEMES, (u) => readFile(pub(u), 'utf8'));
const bubble = await loadFont('bubble', async (u) => { const b = await readFile(pub(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; });

let bad = 0;
const flag = (...a: unknown[]) => { bad++; console.log(...a); };
for (const [tag, name, paper] of [['long', 'Maximiliano Alexander', 'letter'], ['plain', '', 'letter'], ['emma', 'Emma', 'letter'], ['a4', 'Emma', 'a4']] as const) {
  const { pages, sections } = buildKinderPack({ name, paper, bubble });
  if (sections.at(-1)!.to !== pages.length) flag('SECTIONS', tag, sections.at(-1), pages.length);
  if (pages.length !== PACKS.kindergarten.pages[paper]) flag('PAGE COUNT', tag, pages.length, 'lib/pack.ts says', PACKS.kindergarten.pages[paper]);
  const seen = new Map<string, number>();
  pages.forEach((p, i) => {
    for (const it of p.items) {
      const xs = it.kind === 'line' ? [it.x1, it.x2] : it.kind === 'dot' ? [it.cx] : [];
      const ys = it.kind === 'line' ? [it.y1, it.y2] : it.kind === 'dot' ? [it.cy] : it.kind === 'text' ? [it.y] : [];
      if (it.kind === 'path' && !/[HVQ]/.test(it.d)) (it.d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number).forEach((v, k) => (k % 2 ? ys : xs).push(v));
      if (it.kind === 'text') { const tw = textW(it.text, it.size); const x0 = it.align === 'left' ? it.x : it.align === 'right' ? it.x - tw : it.x - tw / 2; xs.push(x0, x0 + tw); }
      if (xs.some((x) => x < 24 || x > p.w - 24) || ys.some((y) => y < 24 || y > p.h - 20)) flag('OUTSIDE', tag, i + 1, JSON.stringify(it).slice(0, 110));
      if (it.kind === 'text' && /Free printable/.test(it.text)) flag('CREDIT', tag, i + 1);
    }
    // Number sentences on the page ("7  -  2  =") against the printed answers.
    const sums = p.items.flatMap((it) => (it.kind === 'text' ? [/^(\d+)\s+([+-])\s+(\d+)\s+=$/.exec(it.text)] : [])).filter(Boolean) as RegExpExecArray[];
    if (sums.length && p.answers) {
      const want = sums.map((m) => String(m[2] === '+' ? +m[1] + +m[3] : +m[1] - +m[3]));
      if (want.join() !== p.answers.join()) flag('ANSWERS', tag, i + 1, want, p.answers);
      if (want.some((v) => +v < 0)) flag('NEGATIVE', tag, i + 1);
    }
    const key = JSON.stringify(p.items.filter((it) => !(it.kind === 'text' && /^Page \d+$/.test(it.text))));
    if (seen.has(key)) flag('SAME PAGE', tag, seen.get(key), i + 1); else seen.set(key, i + 1);
  });
  const pdf = await pagesToPdf(pages, 'Kindergarten Reading and Math Pack');
  await writeFile(path.join(out, `pack-${tag}.pdf`), pdf);
  console.log(tag, pages.length, 'pages', Math.round(pdf.length / 1024), 'KB');
  if (tag === 'emma') console.log(sections.map((s) => `${s.title}: ${s.from}-${s.to}`).join('\n'));
  if (tag === 'plain') continue;
  const W = 340, H = 440, COLS = 5, PER = 15;
  for (let s = 0; s < pages.length; s += PER) {
    const tiles = await Promise.all(pages.slice(s, s + PER).map(async (p, i) => ({
      input: await sharp(Buffer.from(pageToSvg(p).replace('width="100%"', `width="${p.w}" height="${p.h}"`)), { density: 90 }).resize(W - 8, H - 8, { fit: 'contain', background: '#fff' }).flatten({ background: '#fff' }).png().toBuffer(),
      left: (i % COLS) * W + 4, top: Math.floor(i / COLS) * H + 4 })));
    await sharp({ create: { width: W * COLS, height: H * 3, channels: 3, background: '#99a' } }).composite(tiles).png().toFile(path.join(out, `${tag}-${String(s + 1).padStart(3, '0')}.png`));
  }
}
console.log(bad ? `${bad} problems` : 'no problems');
