// Compares SEO elements of two static builds page by page.
// usage: node scripts/qa/seo-diff.mjs <main-static-dir> <branch-static-dir>
// Fails on any changed title, meta description, H1, canonical or JSON-LD, any missing page, or any removed internal link.
import fs from 'node:fs';
import path from 'node:path';
const [A, B] = process.argv.slice(2);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.html') ? [path.join(d, e.name)] : []));
const dec = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const strip = (s) => dec(s.replace(/<[^>]+>/g, ' '));
const grab = (h) => ({
  title: dec((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ''),
  description: dec((h.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i) || [])[1] || ''),
  canonical: (h.match(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i) || [])[1] || '',
  h1: [...h.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => strip(m[1])).join(' | '),
  jsonld: [...h.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => { try { return JSON.stringify(JSON.parse(m[1])); } catch { return m[1].trim(); } }).sort().join('\n'),
  links: new Set([...h.matchAll(/<a\b[^>]*\bhref="(\/[^"#?]*)/gi)].map((m) => m[1])),
});
let pages = 0, fails = [];
for (const f of walk(A)) {
  const rel = path.relative(A, f);
  if (rel.startsWith('_') || rel === '404.html') continue;
  const g = path.join(B, rel);
  if (!fs.existsSync(g)) { fails.push(`${rel}: page missing`); continue; }
  pages++;
  const a = grab(fs.readFileSync(f, 'utf8')), b = grab(fs.readFileSync(g, 'utf8'));
  for (const k of ['title', 'description', 'canonical', 'h1', 'jsonld']) if (a[k] !== b[k]) fails.push(`${rel}: ${k} changed\n  - ${a[k].slice(0, 160)}\n  + ${b[k].slice(0, 160)}`);
  const gone = [...a.links].filter((l) => !b.links.has(l));
  if (gone.length) fails.push(`${rel}: internal links removed: ${gone.join(', ')}`);
}
console.log(`${pages} pages compared, ${fails.length} problems`);
for (const x of fails) console.log(x);
process.exit(fails.length ? 1 : 0);
