// Renders the sample pages shown on the worksheet pack's sales page, from the real pack (US Letter, sample name Emma).
// Run: npx -y tsx scripts/make-pack-previews.mts   (writes public/previews/kindergarten-pack-*.webp)
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import { pageToSvg } from '../src/lib/render';
import { loadFont } from '../src/lib/fontshape';
import { loadThemeIcons } from '../src/lib/program/themes';
import { PACK_THEMES, buildKinderPack } from '../src/lib/kinderPack';
import { PACK_SAMPLES } from '../src/lib/pack';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (u: string) => path.join(ROOT, 'public', u);
await loadThemeIcons(PACK_THEMES, (u) => readFile(pub(u), 'utf8'));
const bubble = await loadFont('bubble', async (u) => { const b = await readFile(pub(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; });
const { pages } = buildKinderPack({ name: 'Emma', paper: 'letter', bubble });
for (const s of PACK_SAMPLES) {
  const p = pages[s.page - 1];
  const svg = pageToSvg(p).replace('width="100%"', `width="${p.w}" height="${p.h}"`);
  const data = await sharp(Buffer.from(svg), { density: 200 }).resize({ width: 800, height: 1035, fit: 'fill' }).flatten({ background: '#ffffff' }).webp({ quality: 80, effort: 6 }).toBuffer();
  await writeFile(pub(`/previews/kindergarten-pack-${s.file}.webp`), data);
  console.log(s.page, s.file, Math.round(data.length / 1024) + ' KB');
}
