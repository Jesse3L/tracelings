// A small standalone page for links in emails (check-in, stop emails). No analytics on purpose: the address holds a
// signed token, which must not end up in anyone's reports. Colors are the tokens in src/styles/global.css.
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const plainPage = (title: string, body: string, status = 200) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} | Tracelings</title><link rel="icon" type="image/svg+xml" href="/favicon.svg"><style>
*{box-sizing:border-box}body{margin:0;background:#fbf8f2;color:#2c3954;font:400 17px/1.6 Andika,ui-sans-serif,system-ui,sans-serif}
main{max-width:34rem;margin:0 auto;padding:20px 16px 48px}
.home{display:inline-flex;align-items:center;gap:10px;min-height:44px;color:#1e2a44;font-weight:700;font-size:20px;text-decoration:none}
.home img{width:34px;height:34px;border-radius:8px}
h1{margin:20px 0 8px;color:#1e2a44;font-size:1.9rem;line-height:1.25;text-wrap:balance}p{margin:0 0 16px}
fieldset{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;margin:0;padding:14px 0;border:0;border-top:1px solid #dce3ee}
legend{float:left;padding:0;color:#1e2a44;font-weight:700}.opts{display:flex;gap:8px}
.opts label{position:relative;display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid #7f889b;border-radius:10px;background:#fffefb;color:#1e2a44;font-size:16px;cursor:pointer}
.opts input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.opts label:has(:checked){border-color:#5b86d9;background:#eef4ff;box-shadow:inset 0 0 0 1px #5b86d9;font-weight:700}
.opts label:has(:focus-visible),a:focus-visible,button:focus-visible{outline:3px solid #5b86d9;outline-offset:2px}
.btn{display:inline-block;margin:16px 0 0;padding:12px 22px;min-height:48px;border:0;border-radius:10px;background:#f2c14e;box-shadow:inset 0 -3px 0 #d9a52f;color:#1e2a44;font-family:inherit;font-size:18px;font-weight:700;line-height:1.3;text-decoration:none;cursor:pointer}
.quiet{color:#556074;font-size:15px}a{color:#2f5fc4}
</style></head><body><main><a class="home" href="/"><img src="/favicon.svg" alt="">Tracelings</a><h1>${esc(title)}</h1>${body}</main></body></html>`, {
  status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'same-origin' },
});
