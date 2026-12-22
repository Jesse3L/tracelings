// Browser check of buying and downloading the worksheet pack, against the mock Square and Resend servers.
//   QA_EXTRA_ENV="$(bash scripts/qa/email-env.sh) SQUARE_APPLICATION_ID=sandbox-qa SQUARE_ENV=sandbox" bash scripts/qa/up.sh
//   node scripts/qa/pack-flow.mjs [outDir]
// Square's browser script is replaced by a stub, so no real card form loads and nothing is charged.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] ?? '/tmp/tracelings-qa/pack';
mkdirSync(out, { recursive: true });
const BASE = `http://127.0.0.1:${process.env.QA_PORT ?? 4421}`, PAGE = '/kindergarten-worksheet-pack/', NAME = 'Zebulonqa';
const SDK = `window.Square={payments:()=>({card:async()=>({attach:async(s)=>{document.querySelector(s).append('test card')},tokenize:async()=>({status:'OK',token:window.__decline?'cnon:declined-000':'cnon:ok-'+Date.now()}),destroy(){}}),paymentRequest:()=>({}),applePay:async()=>{throw 0},googlePay:async()=>{throw 0},verifyBuyer:async()=>({token:'v'})})};`;
let fails = 0;
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) fails++; };
const b = await chromium.launch();
for (const [tag, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 900 }]]) {
  const cx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, acceptDownloads: true });
  await cx.route(/squarecdn\.com/, (r) => r.fulfill({ contentType: 'text/javascript', body: SDK }));
  await cx.route(/googletagmanager|vercel-scripts/, (r) => r.abort());
  const p = await cx.newPage();
  p.setDefaultTimeout(15000);
  const sent = [], errors = [];
  p.on('request', (r) => sent.push(r.url() + ' ' + (r.postData() ?? '')));
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(BASE + PAGE, { waitUntil: 'load' });
  const buy = p.locator('[data-cta=pack-buy]');
  await buy.waitFor();
  const box = await buy.boundingBox();
  ok(box.y + box.height <= vp.height, `${tag}: buy button in the first screen (bottom at ${Math.round(box.y + box.height)} of ${vp.height})`);
  await p.screenshot({ path: `${out}/${tag}-first.png` });
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 80)); } scrollTo(0, 0); });
  await p.screenshot({ path: `${out}/${tag}-full.png`, fullPage: true });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: no sideways scroll`);
  await buy.click();
  ok(await p.getByText('doesn’t look quite right').isVisible(), `${tag}: empty email is refused`);
  await p.fill('input[type=email]', `pack-${tag}@example.com`);
  await buy.click();
  const pay = p.getByRole('button', { name: /^Pay \$/ });
  await pay.waitFor(); await p.waitForTimeout(400);
  console.log('     pay button says:', await pay.innerText());
  await p.evaluate(() => { window.__decline = true; });
  await pay.click();
  await p.waitForTimeout(1500);
  ok(!(await p.locator('[data-cta=pack-download]').count()), `${tag}: a declined card gives no download`);
  await p.screenshot({ path: `${out}/${tag}-declined.png` });
  await p.evaluate(() => { window.__decline = false; });
  await pay.click();
  const dl = p.locator('[data-cta=pack-download]');
  await dl.waitFor({ timeout: 20000 });
  ok(true, `${tag}: paid, download shown`);
  await p.locator('input[type=text]').fill(NAME);
  await p.screenshot({ path: `${out}/${tag}-owned.png` });
  for (const paper of ['US Letter', 'A4']) {
    await p.getByRole('radio', { name: paper }).click();
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), dl.click()]);
    await d.saveAs(`${out}/${tag}-${paper.replace(' ', '')}.pdf`);
    ok(/\.pdf$/.test(d.suggestedFilename()) && !d.suggestedFilename().includes(NAME), `${tag}: ${paper} saved as ${d.suggestedFilename()}`);
  }
  ok(!sent.some((s) => s.includes(NAME)), `${tag}: the child's name is in none of ${sent.length} requests`);
  await p.reload(); await dl.waitFor();
  ok(true, `${tag}: still owned after a reload`);
  const token = await p.evaluate(() => JSON.parse(localStorage.getItem('tl-packs'))[0]);
  const c2 = await b.newContext({ viewport: vp }); const q = await c2.newPage();
  await q.goto(`${BASE}${PAGE}?t=${encodeURIComponent(token)}`); await q.locator('[data-cta=pack-download]').waitFor();
  ok(!q.url().includes('t='), `${tag}: emailed link opens the pack on a new device`);
  const c3 = await b.newContext({ viewport: vp }); const f = await c3.newPage();
  await f.goto(`${BASE}${PAGE}?t=${encodeURIComponent(token.slice(0, -2) + 'xx')}`); await f.getByText('That link didn’t work').waitFor();
  ok(!(await f.locator('[data-cta=pack-download]').count()), `${tag}: a changed link is refused`);
  const c4 = await b.newContext({ viewport: vp }); const m = await c4.newPage();
  await m.route('**/api/member/me/', (r) => r.fulfill({ json: { member: true, available: true } }));
  await m.goto(BASE + PAGE); await m.getByText('Included with your membership').waitFor();
  ok(true, `${tag}: members get it without paying`);
  ok(!errors.length, `${tag}: no page errors ${errors.join(' | ')}`);
  await Promise.all([cx.close(), c2.close(), c3.close(), c4.close()]);
}
const r = await fetch(`${BASE}/api/pack/pay/`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE }, body: JSON.stringify({ packId: 'constructor', email: 'a@example.com', sourceId: 'cnon:ok-123456' }) });
ok(r.status === 400, `unknown pack refused (${r.status})`);
const x = await fetch(`${BASE}/api/pack/pay/`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://other.example' }, body: '{}' });
ok(x.status === 403, `other sites refused (${x.status})`);
await b.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
