// Small JPEG pictures for the weekly email's "New this week" strip and cards (mail apps like Outlook don't show webp).
//   node scripts/email-thumbs.mjs <collection>/<page> [...]   ->  public/email/thumbs/<page>.jpg (300px wide)
// Colored versions (as in the holiday email) are made separately; these are the plain line art.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
await mkdir('public/email/thumbs', { recursive: true });
for (const arg of process.argv.slice(2)) {
  const [c, p] = arg.split('/');
  const src = [`public/coloring/${c}/${p}-880.png`, `public/coloring/${c}/${p}.png`].find((f) => existsSync(f));
  if (!src) { console.error('missing', arg); process.exitCode = 1; continue; }
  await sharp(src).flatten({ background: '#ffffff' }).resize(300).jpeg({ quality: 82, mozjpeg: true }).toFile(`public/email/thumbs/${p}.jpg`);
  console.log('ok', `/email/thumbs/${p}.jpg`);
}
