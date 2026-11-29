// QA render for /shapes-worksheets/: every kind x level (Letter), every shape for the shape pages, plus A4 samples.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { pageToSvg } from '../../src/lib/render';
import { SHAPES, SHAPE_KINDS, buildShapePage } from '../../src/lib/shapes';
const out = process.argv[2] ?? '/tmp/shape-render';
await mkdir(out, { recursive: true });
for (const k of SHAPE_KINDS) for (const level of ['pre-k', 'kindergarten'] as const) for (const shape of (k.usesShape ? SHAPES.map((s) => s.v) : ['circle' as const])) for (const paper of ['letter', 'a4'] as const) {
  if (paper === 'a4' && shape !== 'circle' && shape !== 'heart') continue;
  const page = buildShapePage({ kind: k.v, shape, level, paper, credit: true, seed: 1 });
  const svg = pageToSvg(page).replace('width="100%"', `width="${page.w}" height="${page.h}"`).replace(/font-family="[^"]*"/g, 'font-family="Helvetica, Arial, Liberation Sans, DejaVu Sans, sans-serif"');
  await sharp(Buffer.from(svg), { density: 100 }).flatten({ background: '#fff' }).png().toFile(path.join(out, `${k.v}-${level}-${shape}-${paper}.png`));
}
