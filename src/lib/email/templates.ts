// Every marketing email Tracelings sends, as code. Each template returns { subject, preview, html, text }.
// Copy follows docs/content-guide.md: no em or en dashes, none of the banned words, no invented numbers or quotes,
// talk to the grown-up (never the child), and never a child's name. The only personal detail we use is which free
// tool someone signed up from (their `interest` group).
//
// The unsubscribe link is Resend's {{{RESEND_UNSUBSCRIBE_URL}}} placeholder, which Resend fills per contact in
// automations and broadcasts. Previews and test sends swap it for a harmless link (see withUnsubscribe()).
import type { Interest } from './audience';

export interface EmailContent { subject: string; preview: string; html: string; text: string }

export const SITE_URL = 'https://tracelings.com';
export const FROM = 'Tracelings <hello@tracelings.com>';
export const MAILING_ADDRESS = 'Tracelings, 17350 State Hwy 249, Ste 220 #35878, Houston, TX 77064, US';
export const UNSUB = '{{{RESEND_UNSUBSCRIBE_URL}}}';

// ---------- links ----------

/** Absolute tracelings.com link with UTM tags (utm_source=email, utm_medium, utm_campaign). */
export function link(path: string, medium: string, campaign: string): string {
  const u = new URL(path, SITE_URL);
  u.searchParams.set('utm_source', 'email');
  u.searchParams.set('utm_medium', medium);
  u.searchParams.set('utm_campaign', campaign);
  return u.toString();
}
const img = (path: string) => new URL(path, SITE_URL).toString();

// ---------- blocks ----------
// Body copy is a list of blocks. Inline links use [label](/path/), which become UTM-tagged links in HTML and
// "label: url" in the text version. **bold** is allowed for short labels.

type Block =
  | { p: string }
  | { h: string }
  | { list: string[] }
  | { button: { label: string; path: string } }
  | { pictures: { src: string; alt: string; caption: string }[] }
  | { small: string }
  | { sign: true };

interface Email { subject: string; preview: string; blocks: Block[]; medium: string; campaign: string; why: string }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const C = {
  bg: '#f6f8fb', card: '#ffffff', ink: '#1e2a44', body: '#2c3954', muted: '#5f6b82', hair: '#dce3ee',
  pencil: '#f2c14e', pencilDark: '#d9a52f', rule: '#5b86d9', link: '#2f5fb8',
};
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

function inlineHtml(s: string, medium: string, campaign: string): string {
  let out = esc(s);
  out = out.replace(/\*\*(.+?)\*\*/g, `<strong style="color:${C.ink};">$1</strong>`);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, path: string) =>
    `<a href="${esc(link(path, medium, campaign))}" style="color:${C.link};text-decoration:underline;">${label}</a>`);
  return out;
}
function inlineText(s: string, medium: string, campaign: string): string {
  return s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, path: string) => `${label} (${link(path, medium, campaign)})`);
}

function blockHtml(b: Block, e: Email): string {
  const P = `margin:0 0 16px;font-family:${FONT};font-size:17px;line-height:1.6;color:${C.body};`;
  if ('p' in b) return `<p style="${P}">${inlineHtml(b.p, e.medium, e.campaign)}</p>`;
  if ('h' in b) return `<h2 style="margin:24px 0 10px;font-family:${FONT};font-size:20px;line-height:1.3;color:${C.ink};font-weight:700;">${inlineHtml(b.h, e.medium, e.campaign)}</h2>`;
  if ('small' in b) return `<p style="margin:0 0 16px;font-family:${FONT};font-size:15px;line-height:1.55;color:${C.muted};">${inlineHtml(b.small, e.medium, e.campaign)}</p>`;
  if ('list' in b) {
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px;">${b.list.map((li) =>
      `<tr><td valign="top" width="22" style="font-family:${FONT};font-size:17px;line-height:1.6;color:${C.rule};padding:0 0 8px;">&#8226;</td><td valign="top" style="font-family:${FONT};font-size:17px;line-height:1.6;color:${C.body};padding:0 0 8px;">${inlineHtml(li, e.medium, e.campaign)}</td></tr>`).join('')}</table>`;
  }
  if ('button' in b) {
    const href = esc(link(b.button.path, e.medium, e.campaign));
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;"><tr><td align="center" bgcolor="${C.pencil}" style="border-radius:10px;border-bottom:3px solid ${C.pencilDark};">`
      + `<a href="${href}" style="display:inline-block;padding:14px 24px;font-family:${FONT};font-size:17px;line-height:1.3;font-weight:700;color:${C.ink};text-decoration:none;border-radius:10px;">${esc(b.button.label)}</a>`
      + `</td></tr></table>`;
  }
  if ('pictures' in b) {
    const cells = b.pictures.map((pic) =>
      `<td class="pic" valign="top" width="${Math.floor(100 / b.pictures.length)}%" style="padding:0 6px;">`
      + `<img src="${esc(img(pic.src))}" width="260" alt="${esc(pic.alt)}" style="display:block;width:100%;max-width:260px;height:auto;border:1px solid ${C.hair};border-radius:8px;background:#ffffff;">`
      + `<p style="margin:8px 0 0;font-family:${FONT};font-size:14px;line-height:1.45;color:${C.muted};">${esc(pic.caption)}</p></td>`).join('');
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:4px -6px 20px;"><tr>${cells}</tr></table>`;
  }
  return `<p style="${P}margin-top:8px;">The Tracelings team</p>`;
}

function blockText(b: Block, e: Email): string {
  if ('p' in b) return inlineText(b.p, e.medium, e.campaign);
  if ('h' in b) return inlineText(b.h, e.medium, e.campaign).toUpperCase();
  if ('small' in b) return inlineText(b.small, e.medium, e.campaign);
  if ('list' in b) return b.list.map((li) => `- ${inlineText(li, e.medium, e.campaign)}`).join('\n');
  if ('button' in b) return `${b.button.label}: ${link(b.button.path, e.medium, e.campaign)}`;
  if ('pictures' in b) return b.pictures.map((p) => `[Picture: ${p.alt}]`).join('\n');
  return 'The Tracelings team';
}

function render(e: Email): EmailContent {
  const body = e.blocks.map((b) => blockHtml(b, e)).join('\n');
  const home = esc(link('/', e.medium, e.campaign));
  // Hidden preheader, padded so mail apps don't pull body text into the preview line.
  const pre = `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.bg};opacity:0;">${esc(e.preview)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>`;
  const html = `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${esc(e.subject)}</title>
<style>
  body { margin:0; padding:0; background:${C.bg}; }
  a { color:${C.link}; }
  @media (max-width: 620px) {
    .card { padding:24px 20px !important; border-radius:0 !important; border-left:0 !important; border-right:0 !important; }
    .outer { padding:0 !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.bg};">
${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg};">
<tr><td class="outer" align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
    <tr><td style="padding:4px 4px 16px;">
      <a href="${home}" style="text-decoration:none;color:${C.ink};"><img src="${esc(img('/email/logo-96.png'))}" width="40" height="40" alt="Tracelings" style="display:inline-block;vertical-align:middle;border:0;border-radius:9px;"><span style="display:inline-block;vertical-align:middle;margin-left:10px;font-family:${FONT};font-size:20px;font-weight:700;color:${C.ink};">Tracelings</span></a>
    </td></tr>
    <tr><td class="card" bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.hair};border-radius:14px;padding:32px 36px;">
${body}
    </td></tr>
    <tr><td style="padding:20px 8px 8px;font-family:${FONT};font-size:13px;line-height:1.55;color:${C.muted};">
      <p style="margin:0 0 8px;">${esc(e.why)} We never ask for your child's name or details.</p>
      <p style="margin:0 0 8px;"><a href="${UNSUB}" style="color:${C.muted};text-decoration:underline;">Unsubscribe</a> anytime with one click. Questions? Just reply to this email.</p>
      <p style="margin:0;">${esc(MAILING_ADDRESS)}</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
  const text = [
    ...e.blocks.map((b) => blockText(b, e)),
    '',
    '---',
    `${e.why} We never ask for your child's name or details.`,
    `Unsubscribe anytime: ${UNSUB}`,
    MAILING_ADDRESS,
  ].join('\n\n').replace(/\n{3,}/g, '\n\n');
  return { subject: e.subject, preview: e.preview, html, text };
}

// ---------- playful layout (weekly and holiday emails, from Dec 2026) ----------
// A brighter look for the emails that sell: a picture banner, colored panels, picture cards in a grid and a sticky
// note tip. Same rules as render(): table layout for mail apps, every picture has alt text, every link is UTM-tagged,
// a full plain-text version, the unsubscribe link and the mailing address. Headings use Fredoka where the mail app
// loads web fonts (Apple Mail, iOS) and fall back to Trebuchet MS / Arial elsewhere.

export type Tint = 'sky' | 'mint' | 'peach' | 'butter' | 'lilac' | 'rose';
const TINT: Record<Tint, { bg: string; edge: string; ink: string }> = {
  sky: { bg: '#e3f1ff', edge: '#b9dafc', ink: '#1f3a8a' },
  mint: { bg: '#dff7ef', edge: '#a9e6d2', ink: '#14604a' },
  peach: { bg: '#ffe9df', edge: '#ffc7b0', ink: '#9a3412' },
  butter: { bg: '#fff4d6', edge: '#f2d78a', ink: '#7a5a00' },
  lilac: { bg: '#efe7ff', edge: '#d3c2fb', ink: '#5b21b6' },
  rose: { bg: '#ffe4ef', edge: '#f9bcd4', ink: '#9d174d' },
};
const TINT_ORDER: Tint[] = ['sky', 'peach', 'mint', 'lilac', 'butter', 'rose'];
const PLAY = { page: '#fdf7ec', navy: '#1f3a8a', ink: '#1e2a44', body: '#2c3954', muted: '#5f6b82', pencil: '#f2c14e', pencilDark: '#d9a52f' };
const HEAD = "'Fredoka', 'Trebuchet MS', 'Segoe UI', Arial, sans-serif";
const CONFETTI = ['#e23b3b', '#f28c28', '#f7d23e', '#8fd14f', '#5bc0eb', '#8a55d6', '#ef7fb0'];

export type PlaySection =
  | { kind: 'hero'; kicker: string; title: string; image?: { src: string; alt: string } }
  | { kind: 'text'; paras: string[] }
  | { kind: 'cards'; title: string; items: { title: string; path: string; blurb: string; image?: string; alt?: string; cta?: string; badge?: string }[] }
  | { kind: 'spotlight'; tint: Tint; kicker: string; title: string; paras: string[]; image?: { src: string; alt: string; width: number; gap?: number }; button?: { label: string; path: string }; small?: string }
  | { kind: 'offer'; kicker: string; title: string; paras: string[]; image?: { src: string; alt: string }; button: { label: string; path: string }; small?: string }
  | { kind: 'tip'; title: string; body: string }
  | { kind: 'strip'; title: string; items: { src: string; alt: string; path: string; label: string }[] }
  | { kind: 'chips'; title: string; items: { label: string; path: string }[] }
  | { kind: 'members'; kicker: string; title: string; image?: { src: string; alt: string; width: number }; perks: { icon: string; title: string; body: string }[]; button: { label: string; path: string }; small?: string }
  | { kind: 'forward' }
  | { kind: 'blank'; title: string; blank: { src: string; alt: string; caption: string }; phone: { src: string; alt: string; caption: string }; steps: { icon: string; title: string; body: string }[] }
  | { kind: 'note'; body: string }
  | { kind: 'checkin'; title: string; body: string; choices: { label: string; path: string }[] }
  | { kind: 'sign'; line?: string };
interface PlayEmail { subject: string; preview: string; sections: PlaySection[]; medium: string; campaign: string; why: string; stop?: string }

function playButton(label: string, path: string, e: PlayEmail, color = PLAY.pencil, edge = PLAY.pencilDark, ink = PLAY.ink): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 4px;"><tr><td align="center" bgcolor="${color}" style="border-radius:999px;border-bottom:4px solid ${edge};">`
    + `<a href="${esc(link(path, e.medium, e.campaign))}" style="display:inline-block;padding:14px 26px;font-family:${HEAD};font-size:18px;line-height:1.2;font-weight:700;color:${ink};text-decoration:none;border-radius:999px;">${esc(label)}</a></td></tr></table>`;
}
const confetti = () => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;"><tr>${CONFETTI.map((c) =>
  `<td style="padding:0 5px;"><div style="width:12px;height:12px;border-radius:6px;background:${c};font-size:0;line-height:0;">&nbsp;</div></td>`).join('')}</tr></table>`;
const PB = (size = 17) => `margin:0 0 14px;font-family:${FONT};font-size:${size}px;line-height:1.6;color:${PLAY.body};`;
const kick = (t: string, color: string, bg: string) => `<span style="display:inline-block;padding:5px 12px;border-radius:999px;background:${bg};font-family:${HEAD};font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${color};">${esc(t)}</span>`;
const h2 = (t: string, color = PLAY.ink, size = 26) => `<h2 style="margin:12px 0 10px;font-family:${HEAD};font-size:${size}px;line-height:1.2;font-weight:700;color:${color};">${esc(t)}</h2>`;

function sectionHtml(s: PlaySection, e: PlayEmail): string {
  const row = (inner: string, pad = '28px 32px', bg = '#ffffff', extra = '') => `<tr><td class="sec" bgcolor="${bg}" style="background:${bg};padding:${pad};${extra}">${inner}</td></tr>`;
  switch (s.kind) {
    case 'hero':
      return row(
        `<div style="text-align:center;">${kick(s.kicker, PLAY.navy, '#f7d23e')}`
        + `<h1 style="margin:16px 0 6px;font-family:${HEAD};font-size:34px;line-height:1.15;font-weight:700;color:#ffffff;text-wrap:balance;">${esc(s.title)}</h1></div>`
        + (s.image ? `<img src="${esc(img(s.image.src))}" width="536" alt="${esc(s.image.alt)}" style="display:block;width:100%;max-width:536px;height:auto;margin:18px auto 0;border:0;border-radius:18px;">` : ''),
        '30px 32px 30px', PLAY.navy, 'border-radius:24px 24px 0 0;');
    case 'text':
      return row(s.paras.map((p) => `<p style="${PB(18)}">${inlineHtml(p, e.medium, e.campaign)}</p>`).join(''), '28px 32px 12px');
    case 'cards': {
      const cell = (it: (typeof s.items)[number], i: number) => {
        const t = TINT[TINT_ORDER[i % TINT_ORDER.length]];
        const href = esc(link(it.path, e.medium, e.campaign));
        return `<td class="cardcol" valign="top" width="50%" style="padding:6px;">`
          + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${t.bg}" style="background:${t.bg};border:2px solid ${t.edge};border-radius:20px;"><tr><td style="padding:14px 14px 16px;">`
          + (it.image ? `<a href="${href}"><img src="${esc(img(it.image))}" width="232" alt="${esc(it.alt ?? it.title)}" class="cardimg" style="display:block;width:100%;max-width:232px;height:auto;border:0;border-radius:14px;margin:0 0 12px;"></a>` : '')
          + (it.badge ? `<span style="display:inline-block;margin:0 0 6px;padding:3px 9px;border-radius:999px;background:${t.ink};font-family:${HEAD};font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#ffffff;">${esc(it.badge)}</span><br>` : '')
          + `<a href="${href}" class="cardtitle" style="font-family:${HEAD};font-size:19px;line-height:1.25;font-weight:700;color:${t.ink};text-decoration:none;">${esc(it.title)}</a>`
          + `<p class="cardblurb" style="margin:6px 0 12px;font-family:${FONT};font-size:15px;line-height:1.5;color:${PLAY.body};">${inlineHtml(it.blurb, e.medium, e.campaign)}</p>`
          + `<a href="${href}" style="display:inline-block;padding:8px 14px;border-radius:999px;background:#ffffff;border:2px solid ${t.edge};font-family:${HEAD};font-size:15px;font-weight:700;color:${t.ink};text-decoration:none;">${esc(it.cta ?? 'Print it free')} &rarr;</a>`
          + `</td></tr></table></td>`;
      };
      const rows: string[] = [];
      for (let i = 0; i < s.items.length; i += 2) {
        rows.push(`<tr>${cell(s.items[i], i)}${s.items[i + 1] ? cell(s.items[i + 1], i + 1) : '<td class="cardcol" width="50%" style="padding:6px;"></td>'}</tr>`);
      }
      return row(`<div style="text-align:center;padding:0 0 6px;">${h2(s.title)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows.join('')}</table>`, '18px 24px 12px');
    }
    case 'spotlight': {
      const t = TINT[s.tint];
      const text = `${kick(s.kicker, '#ffffff', t.ink)}${h2(s.title, t.ink)}${s.paras.map((p) => `<p style="${PB(16)}">${inlineHtml(p, e.medium, e.campaign)}</p>`).join('')}`
        + (s.button ? playButton(s.button.label, s.button.path, e) : '')
        + (s.small ? `<p style="margin:10px 0 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${PLAY.muted};">${inlineHtml(s.small, e.medium, e.campaign)}</p>` : '');
      const inner = s.image
        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>`
          + `<td class="col" valign="middle" width="${s.image.width + 16}" style="padding:0 16px 0 0;" align="center"><img src="${esc(img(s.image.src))}" width="${s.image.width}" alt="${esc(s.image.alt)}" style="display:block;width:${s.image.width}px;max-width:100%;height:auto;border:0;${s.image.gap ? `margin-bottom:${s.image.gap}px;` : ''}"></td>`
          + `<td class="col" valign="middle">${text}</td></tr></table>`
        : text;
      return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${t.bg}" style="background:${t.bg};border:2px solid ${t.edge};border-radius:24px;"><tr><td style="padding:24px;">${inner}</td></tr></table>`, '12px 24px');
    }
    case 'offer':
      return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#fffaf0" style="background:#fffaf0;border:3px dashed #f28c28;border-radius:24px;"><tr><td style="padding:24px;text-align:center;">`
        + `${kick(s.kicker, '#ffffff', '#e23b3b')}${h2(s.title)}`
        + (s.image ? `<img src="${esc(img(s.image.src))}" width="440" alt="${esc(s.image.alt)}" style="display:block;width:100%;max-width:440px;height:auto;margin:6px auto 16px;border:0;border-radius:16px;">` : '')
        + s.paras.map((p) => `<p style="${PB(16)}">${inlineHtml(p, e.medium, e.campaign)}</p>`).join('')
        + `<div align="center">${playButton(s.button.label, s.button.path, e, '#e23b3b', '#b42323', '#ffffff')}</div>`
        + (s.small ? `<p style="margin:12px 0 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${PLAY.muted};">${inlineHtml(s.small, e.medium, e.campaign)}</p>` : '')
        + `</td></tr></table>`, '12px 24px');
    case 'tip':
      return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#fff4a8" style="background:#fff4a8;border-radius:6px 6px 22px 6px;border-bottom:4px solid #eed85f;"><tr><td style="padding:22px 24px;">`
        + `<p style="margin:0 0 6px;font-family:${HEAD};font-size:14px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#7a5a00;">&#9733; Try this week</p>`
        + `<p style="margin:0 0 8px;font-family:${HEAD};font-size:21px;line-height:1.25;font-weight:700;color:${PLAY.ink};">${esc(s.title)}</p>`
        + `<p style="margin:0;font-family:${FONT};font-size:16px;line-height:1.6;color:${PLAY.body};">${inlineHtml(s.body, e.medium, e.campaign)}</p></td></tr></table>`, '12px 24px');
    case 'strip': {
      const cells = s.items.map((it) => `<td class="stripcell" valign="top" width="33%" style="padding:6px;text-align:center;">`
        + `<a href="${esc(link(it.path, e.medium, e.campaign))}" style="text-decoration:none;"><img src="${esc(img(it.src))}" width="160" alt="${esc(it.alt)}" style="display:block;width:100%;max-width:160px;height:auto;margin:0 auto;border:2px solid #efe3cc;border-radius:14px;background:#ffffff;">`
        + `<span style="display:block;margin:6px 0 0;font-family:${HEAD};font-size:14px;line-height:1.25;font-weight:700;color:${PLAY.ink};">${esc(it.label)}</span></a></td>`);
      const rows: string[] = [];
      for (let i = 0; i < cells.length; i += 3) rows.push(`<tr>${cells.slice(i, i + 3).join('')}${'<td width="33%"></td>'.repeat(Math.max(0, 3 - cells.slice(i, i + 3).length))}</tr>`);
      return row(`<div style="text-align:center;">${kick(s.title, '#ffffff', '#8a55d6')}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;">${rows.join('')}</table>`, '18px 22px 8px');
    }
    case 'chips':
      return row(`<p style="margin:0 0 10px;font-family:${HEAD};font-size:16px;font-weight:700;color:${PLAY.ink};text-align:center;">${esc(s.title)}</p><div style="text-align:center;line-height:2.6;">`
        + s.items.map((c, i) => { const t = TINT[TINT_ORDER[i % TINT_ORDER.length]]; return `<a href="${esc(link(c.path, e.medium, e.campaign))}" style="display:inline-block;margin:0 4px;padding:7px 14px;border-radius:999px;background:${t.bg};border:2px solid ${t.edge};font-family:${HEAD};font-size:15px;font-weight:700;color:${t.ink};text-decoration:none;white-space:nowrap;">${esc(c.label)}</a>`; }).join(' ')
        + `</div>`, '10px 24px 14px');
    case 'members': {
      const t = TINT.mint;
      const perks = s.perks.map((pk) => `<tr><td valign="top" width="40" style="padding:0 10px 12px 0;font-size:24px;line-height:1.2;">${pk.icon}</td><td valign="top" style="padding:0 0 12px;">`
        + `<p style="margin:0;font-family:${HEAD};font-size:17px;line-height:1.25;font-weight:700;color:${t.ink};">${esc(pk.title)}</p>`
        + `<p style="margin:2px 0 0;font-family:${FONT};font-size:15px;line-height:1.5;color:${PLAY.body};">${inlineHtml(pk.body, e.medium, e.campaign)}</p></td></tr>`).join('');
      const text = `${kick(s.kicker, '#ffffff', t.ink)}${h2(s.title, t.ink)}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${perks}</table>`
        + playButton(s.button.label, s.button.path, e)
        + (s.small ? `<p style="margin:10px 0 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${PLAY.muted};">${inlineHtml(s.small, e.medium, e.campaign)}</p>` : '');
      const inner = s.image
        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>`
          + `<td class="col" valign="middle" width="${s.image.width + 16}" style="padding:0 16px 0 0;" align="center"><img src="${esc(img(s.image.src))}" width="${s.image.width}" alt="${esc(s.image.alt)}" style="display:block;width:${s.image.width}px;max-width:100%;height:auto;border:0;margin:0 auto;"></td>`
          + `<td class="col" valign="middle">${text}</td></tr></table>`
        : text;
      return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${t.bg}" style="background:${t.bg};border:2px solid ${t.edge};border-radius:24px;"><tr><td style="padding:24px;">${inner}</td></tr></table>`, '12px 24px');
    }
    case 'blank': {
      const pic = (x: { src: string; alt: string; caption: string }, w: number) => `<td class="blankcell" valign="bottom" width="50%" style="padding:6px;text-align:center;"><img src="${esc(img(x.src))}" width="${w}" alt="${esc(x.alt)}" style="display:block;width:100%;max-width:${w}px;height:auto;margin:0 auto;border:0;"><p style="margin:8px 0 0;font-family:${HEAD};font-size:15px;line-height:1.3;font-weight:700;color:${PLAY.ink};">${esc(x.caption)}</p></td>`;
      const steps = s.steps.map((st, i) => { const t = TINT[TINT_ORDER[i % TINT_ORDER.length]]; return `<td class="col" valign="top" width="${Math.floor(100 / s.steps.length)}%" style="padding:6px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${t.bg}" style="background:${t.bg};border:2px solid ${t.edge};border-radius:18px;"><tr><td style="padding:14px;text-align:center;">`
        + `<div style="font-size:26px;line-height:1.1;">${st.icon}</div><p style="margin:6px 0 4px;font-family:${HEAD};font-size:16px;line-height:1.25;font-weight:700;color:${t.ink};">${esc(st.title)}</p>`
        + `<p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.45;color:${PLAY.body};">${inlineHtml(st.body, e.medium, e.campaign)}</p></td></tr></table></td>`; }).join('');
      return row(`<div style="text-align:center;">${h2(s.title)}</div>`
        + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${pic(s.blank, 220)}${pic(s.phone, 150)}</tr></table>`
        + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;"><tr>${steps}</tr></table>`, '18px 24px 12px');
    }
    case 'forward':
      return row(`<p style="margin:0;font-family:${FONT};font-size:15px;line-height:1.55;color:${PLAY.body};text-align:center;">&#128140; Know a family who would like these? <strong>Forward this email</strong> or send them to <a href="${esc(link('/coloring-pages/', e.medium, e.campaign))}" style="color:#2f5fb8;">tracelings.com</a>. Every page is free to print.</p>`, '8px 32px 4px');
    case 'note':
      return row(`<p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.55;color:${PLAY.muted};text-align:center;">${inlineHtml(s.body, e.medium, e.campaign)}</p>`, '14px 32px');
    case 'checkin': {
      const t = TINT.butter;
      return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${t.bg}" style="background:${t.bg};border:2px solid ${t.edge};border-radius:24px;"><tr><td style="padding:22px 24px;">`
        + `${h2(s.title, t.ink, 22)}<p style="${PB(16)}">${inlineHtml(s.body, e.medium, e.campaign)}</p>`
        + s.choices.map((c) => `<a href="${esc(link(c.path, e.medium, e.campaign))}" style="display:inline-block;margin:0 8px 8px 0;padding:13px 20px;border-radius:999px;background:#ffffff;border:2px solid ${t.ink};font-family:${HEAD};font-size:17px;line-height:1.2;font-weight:700;color:${t.ink};text-decoration:none;">${esc(c.label)}</a>`).join('')
        + `</td></tr></table>`, '12px 24px');
    }
    case 'sign':
      return row(`<div style="text-align:center;">${confetti()}<p style="margin:14px 0 0;font-family:${HEAD};font-size:20px;font-weight:700;color:${PLAY.ink};">${esc(s.line ?? 'Happy coloring!')}</p><p style="margin:4px 0 0;font-family:${FONT};font-size:16px;color:${PLAY.body};">The Tracelings team</p></div>`, '18px 32px 30px', '#ffffff', 'border-radius:0 0 24px 24px;');
  }
}

function sectionText(s: PlaySection, e: PlayEmail): string {
  const t = (x: string) => inlineText(x, e.medium, e.campaign);
  switch (s.kind) {
    case 'hero': return `${s.kicker.toUpperCase()}\n${s.title}`;
    case 'text': return s.paras.map(t).join('\n\n');
    case 'cards': return `${s.title.toUpperCase()}\n\n${s.items.map((it) => `- ${it.title}: ${t(it.blurb)}\n  ${link(it.path, e.medium, e.campaign)}`).join('\n')}`;
    case 'spotlight': case 'offer':
      return [`${s.kicker.toUpperCase()}: ${s.title}`, ...s.paras.map(t), ...(s.button ? [`${s.button.label}: ${link(s.button.path, e.medium, e.campaign)}`] : []), ...(s.small ? [t(s.small)] : [])].join('\n\n');
    case 'tip': return `TRY THIS WEEK: ${s.title}\n${t(s.body)}`;
    case 'strip': return `${s.title.toUpperCase()}\n${s.items.map((it) => `- ${it.label}: ${link(it.path, e.medium, e.campaign)}`).join('\n')}`;
    case 'chips': return `${s.title}\n${s.items.map((c) => `- ${c.label}: ${link(c.path, e.medium, e.campaign)}`).join('\n')}`;
    case 'members': return [`${s.kicker.toUpperCase()}: ${s.title}`, ...s.perks.map((pk) => `- ${pk.title}: ${t(pk.body)}`), `${s.button.label}: ${link(s.button.path, e.medium, e.campaign)}`, ...(s.small ? [t(s.small)] : [])].join('\n');
    case 'blank': return [s.title.toUpperCase(), ...s.steps.map((st) => `- ${st.title}: ${t(st.body)}`)].join('\n');
    case 'forward': return `Know a family who would like these? Forward this email or send them to ${link('/coloring-pages/', e.medium, e.campaign)}. Every page is free to print.`;
    case 'note': return t(s.body);
    case 'checkin': return [s.title.toUpperCase(), t(s.body), ...s.choices.map((c) => `${c.label}: ${link(c.path, e.medium, e.campaign)}`)].join('\n');
    case 'sign': return `${s.line ?? 'Happy coloring!'}\nThe Tracelings team`;
  }
}

function renderPlay(e: PlayEmail): EmailContent {
  const body = e.sections.map((s) => sectionHtml(s, e)).join('\n');
  const home = esc(link('/', e.medium, e.campaign));
  const pre = `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${PLAY.page};opacity:0;">${esc(e.preview)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>`;
  const html = `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>${esc(e.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&display=swap" rel="stylesheet">
<style>
  body { margin:0; padding:0; background:${PLAY.page}; }
  a { color:#2f5fb8; }
  @media (max-width: 620px) {
    .outer { padding:0 !important; }
    .sec { padding-left:16px !important; padding-right:16px !important; }
    .col { display:block !important; width:100% !important; padding-left:0 !important; padding-right:0 !important; }
    h1 { font-size:28px !important; }
    .cardimg { max-width:100% !important; }
    .cardcol { padding:4px !important; }
    .cardtitle { font-size:16px !important; }
    .cardblurb { font-size:13px !important; }
    .stripcell { padding:4px !important; }
    .blankcell { padding:4px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${PLAY.page};">
${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PLAY.page}" style="background:${PLAY.page};">
<tr><td class="outer" align="center" style="padding:20px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
    <tr><td align="center" style="padding:4px 4px 14px;">
      <a href="${home}" style="text-decoration:none;color:${PLAY.ink};"><img src="${esc(img('/email/logo-96.png'))}" width="36" height="36" alt="Tracelings" style="display:inline-block;vertical-align:middle;border:0;border-radius:9px;"><span style="display:inline-block;vertical-align:middle;margin-left:10px;font-family:${HEAD};font-size:22px;font-weight:700;color:${PLAY.ink};">Tracelings</span></a>
    </td></tr>
    <tr><td>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background:#ffffff;border-radius:24px;box-shadow:0 6px 0 #efe3cc;">
${body}
      </table>
    </td></tr>
    <tr><td style="padding:22px 12px 8px;font-family:${FONT};font-size:13px;line-height:1.55;color:${PLAY.muted};text-align:center;">
      <p style="margin:0 0 8px;">${esc(e.why)} We never ask for your child's name or details.</p>
      <p style="margin:0 0 8px;"><a href="${UNSUB}" style="color:${PLAY.muted};text-decoration:underline;">${esc(e.stop ?? 'Unsubscribe')}</a>${e.stop ? '.' : ' anytime with one click.'} Questions? Just reply to this email.</p>
      <p style="margin:0;">${esc(MAILING_ADDRESS)}</p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
  const text = [
    ...e.sections.map((s) => sectionText(s, e)),
    '',
    '---',
    `${e.why} We never ask for your child's name or details.`,
    `Unsubscribe anytime: ${UNSUB}`,
    MAILING_ADDRESS,
  ].join('\n\n').replace(/\n{3,}/g, '\n\n');
  return { subject: e.subject, preview: e.preview, html, text };
}

// ---------- shared copy ----------

const WHY_SIGNUP = 'You are getting this because you gave your email to download a free printable on tracelings.com.';
const FREE_LINE = 'Every one-page printable on Tracelings stays free. The full homeschool plans now live inside the membership, and week 1 is always free to try.';
const PROGRAM_PITCH_SHORT = 'We also make Tracelings at Home, Personalized: a homeschool plan built around one child, at their level and pace, themed on what they love. The first week is free to print.';

const DINO_PICTURES: { src: string; alt: string; caption: string }[] = [
  { src: '/email/dinosaurs-find-egg.png', alt: 'Black and white line drawing of a small friendly T-rex smiling at a big spotted egg in a nest of sticks', caption: 'Stomp the little T-rex finds a big spotted egg.' },
  { src: '/email/dinosaurs-solve-egg-home.png', alt: 'Line drawing of the little T-rex setting the spotted egg back in its nest while a tall long-neck dinosaur smiles', caption: 'Later in the book, the egg is safe back in its nest.' },
];

// ---------- welcome series (new sign-ups) ----------
// Days after sign-up: 0, 2, 5, 9, 14. One clear button per email.

const D0_INTRO: Record<Interest, { subject: string; preview: string; thanks: string; links: string }> = {
  letters: {
    subject: 'Your tracing pages, and a few more to try',
    preview: 'Every free tool on Tracelings stays free. Here are a few more worth bookmarking.',
    thanks: 'Thanks for printing a tracing page from Tracelings. Every free tool on the site stays free, so come back whenever you need another page.',
    links: 'A few that go well together: [name tracing worksheets](/name-tracing/), [letter tracing pages for A to Z](/letter-tracing/) and [sight word practice by grade](/sight-words/).',
  },
  coloring: {
    subject: 'Your coloring pages, and a few more to try',
    preview: 'Every free tool on Tracelings stays free. Here are a few more worth bookmarking.',
    thanks: 'Thanks for grabbing coloring pages from Tracelings. Every free page on the site stays free, so come back whenever you need a quiet half hour.',
    links: 'A few more to try: [free coloring pages by theme](/coloring-pages/), [name coloring pages](/name-coloring-pages/) with your child\'s name in big letters, and [Thanksgiving coloring pages](/coloring-pages/thanksgiving-coloring-pages/) for the weeks ahead.',
  },
  math: {
    subject: 'Your math worksheet, and a few more to try',
    preview: 'Every free tool on Tracelings stays free. Here are a few more worth bookmarking.',
    thanks: 'Thanks for printing a math worksheet from Tracelings. Every free worksheet on the site stays free, so come back whenever you need another one.',
    links: 'A few that go well together: [Pre-K math worksheets](/math-worksheets/pre-k/), [ten frame printables](/math-worksheets/ten-frames/) and [kindergarten math worksheets](/math-worksheets/kindergarten/).',
  },
  homeschool: {
    subject: 'Your homeschool week, and what comes next',
    preview: 'Week 1 is yours to print. Here is what the rest of the year looks like.',
    thanks: `Thanks for downloading a homeschool week from Tracelings. ${FREE_LINE}`,
    links: 'You can read the whole year on the [Pre-K homeschool plan](/homeschool/preschool/) and [kindergarten homeschool plan](/homeschool/kindergarten/) pages. For extra practice between weeks, the free [letter tracing pages](/letter-tracing/) and [word family worksheets](/word-families/) work with either plan.',
  },
  program: {
    subject: 'Your free week is ready whenever you are',
    preview: 'A few tips for week 1, and where to find your child\'s plan again.',
    thanks: 'Thanks for trying Tracelings at Home, Personalized. Week 1 of your child\'s plan is yours to print, themed on what they love, with their name on the pages.',
    links: 'Your child\'s name stays on your device. It is never sent to us, so if you switch devices you\'ll type it again on the [program page](/program/).',
  },
  general: {
    subject: 'Welcome to Tracelings',
    preview: 'Every free tool on Tracelings stays free. Here are a few worth bookmarking.',
    thanks: 'Thanks for joining Tracelings. Every free tool on the site stays free, so come back whenever you need another page.',
    links: 'A few favorites: [name tracing worksheets](/name-tracing/), [free coloring pages](/coloring-pages/) and the [free kindergarten math worksheets](/math-worksheets/kindergarten/).',
  },
};

export function welcomeDay0(v: Interest): EmailContent {
  const d = D0_INTRO[v];
  const blocks: Block[] = v === 'program'
    ? [
        { p: 'Hi there,' },
        { p: d.thanks },
        { p: 'A few things that help week 1 go smoothly:' },
        { list: [
          'Print the whole week at once, so each day is ready to go.',
          'Cut and fold the picture book together. Kids often like helping put it together.',
          'Keep each day short. A page or two is plenty, and stopping while it\'s still fun makes the next day easier.',
        ] },
        { p: d.links },
        { button: { label: 'Open the program page', path: '/program/' } },
        { sign: true },
      ]
    : v === 'homeschool'
    ? [
        { p: 'Hi there,' },
        { p: d.thanks },
        { p: d.links },
        { h: 'Want a week built around your child?' },
        { p: 'We also make a personalized homeschool program for ages 3 to 7. You answer a few questions in about 5 minutes: what your child can do today, how much time you have, and what they love (dinosaurs, trucks, unicorns, space and more). We build their plan at their level.' },
        { p: 'Week 1 is free to print, themed on their favorite things, with their name on the pages. No card needed.' },
        { button: { label: 'Get a free week built around your child', path: '/program/' } },
        { sign: true },
      ]
    : [
        // Free-tool sign-ups (mostly name and letter tracing from ChatGPT) get a $5 first purchase, not a
        // $14.99/month ask. The program pitch starts on day 2 and runs through day 14.
        { p: 'Hi there,' },
        { p: d.thanks },
        { p: d.links },
        ...storybookOfferBlocks(),
        { sign: true },
      ];
  return render({ subject: d.subject, preview: d.preview, blocks, medium: 'welcome', campaign: 'day0', why: WHY_SIGNUP });
}

/** Christmas book through Dec 25, then the year-round storybook (12 themes). */
function storybookOfferBlocks(now: Date = new Date()): Block[] {
  const christmas = now.getMonth() === 10 || (now.getMonth() === 11 && now.getDate() <= 25);
  return christmas
    ? [
        { h: 'Their name in a Christmas story' },
        { p: 'We also make a **printable Christmas picture book starring your child.** Pip the reindeer, Flake the snowman and Snug the polar bear cub talk to your child by name, and your child has the idea that saves the day.' },
        { p: 'It is **$5** and downloads right away, and the pictures are line art, so it doubles as a coloring book. Type their name to see the cover and first page free.' },
        { button: { label: 'See your child\'s Christmas book', path: '/personalized-christmas-book/' } },
        { small: 'The name stays on your device. We never see it.' },
      ]
    : [
        { h: 'A storybook starring your child' },
        { p: 'We also make a **printable picture book with your child in the story,** in 12 themes: dinosaurs, trucks, unicorns, space, ocean animals and more. The pictures are line art, so it doubles as a coloring book.' },
        { p: 'It is **$5** and downloads right away. Type their name to see the cover and first page free.' },
        { button: { label: 'Make their storybook', path: '/personalized-storybook/' } },
        { small: 'The name stays on your device. We never see it.' },
      ];
}

const D2_TIP: Record<Interest, { subject: string; preview: string; intro: string; tips: string[]; next: { label: string; path: string; line: string } }> = {
  letters: {
    subject: 'A 5-minute way to use tracing pages',
    preview: 'Short, fun and done before anyone gets tired.',
    intro: 'Tracing works best in short bursts. Here is a simple routine many families use:',
    tips: [
      '**Finger first.** Have your child trace the letter with a finger, then with a crayon.',
      '**Short crayons.** A broken crayon or a short pencil often nudges little fingers toward a fingertip grip.',
      '**Say it out loud.** Say the letter\'s name and sound together while they trace.',
      '**Reuse the page.** Slip it into a sheet protector and use a dry-erase marker.',
      '**Stop at 5 minutes,** even if the page isn\'t finished. Tomorrow is another page.',
    ],
    next: { label: 'Pick a letter of the week', path: '/letter-of-the-week/', line: 'For a next step, [letter of the week](/letter-of-the-week/) gives you one letter at a time: tracing, a letter hunt, a bubble letter to color and counting, in one pack.' },
  },
  coloring: {
    subject: 'Coloring pages that do a little more',
    preview: 'Three easy ways to add counting and talking to coloring time.',
    intro: 'Coloring is great on its own. If you want to sneak in a little learning, try one of these:',
    tips: [
      '**Tape the page to the wall** so they color standing up. It\'s a different workout for the arm and shoulder.',
      '**Count as you go.** Ask how many leaves, pumpkins or stars are on the page before they start.',
      '**Name the colors** together, then ask for "something red" or "two blue things."',
      '**Talk about the picture.** Ask what is happening and what might happen next.',
    ],
    next: { label: 'Make a name coloring page', path: '/name-coloring-pages/', line: 'Next, try a [name coloring page](/name-coloring-pages/). Your child\'s name comes out in big letters ready to color, and the name never leaves your device.' },
  },
  math: {
    subject: 'Count real things first',
    preview: 'A simple trick that makes math worksheets click.',
    intro: 'Math worksheets go further when the numbers mean something real. A few ideas:',
    tips: [
      '**Count objects before the page.** Spoons, blocks or snack crackers all work.',
      '**Put small things on the ten frame,** one per box, then count the boxes together.',
      '**Say the number out loud** before writing it.',
      '**One page is enough** for a day. Stop while it\'s still fun.',
    ],
    next: { label: 'Print a ten frame page', path: '/math-worksheets/ten-frames/', line: 'Next, try [ten frame printables](/math-worksheets/ten-frames/). They pair nicely with a handful of buttons or cereal.' },
  },
  homeschool: {
    subject: 'A simple rhythm for your homeschool week',
    preview: 'Short days, the same time each day, and a Sunday print.',
    intro: 'A little routine makes homeschool at this age much easier. Here is one that works for a lot of families:',
    tips: [
      '**Print on Sunday.** Have the whole week ready before Monday.',
      '**Same time each day.** Right after breakfast is a common choice.',
      '**Keep it short.** Short sessions often work better than long ones for 3 to 5 year olds.',
      '**Repeat when you need to.** Doing a week twice is completely fine.',
    ],
    next: { label: 'See letter of the week', path: '/letter-of-the-week/', line: 'If you want a lighter add-on, [letter of the week](/letter-of-the-week/) has a page for every letter, with free one-page tracing and bubble letter printables.' },
  },
  program: {
    subject: 'Getting the most out of week 1',
    preview: 'Read the picture book more than once. Here\'s why it helps.',
    intro: 'A few ideas for the free week:',
    tips: [
      '**Read the picture book more than once.** Kids often notice new things in the pictures each time.',
      '**Let them color the pictures.** Every page of the book is ready to color.',
      '**Talk about the theme off the paper.** If they love dinosaurs, count dinosaur toys or look for dinosaur books at the library.',
      '**Follow their lead.** If a page is too easy or too hard, that is useful to know for the weeks ahead.',
    ],
    next: { label: 'Back to your child\'s plan', path: '/program/', line: 'You can see the whole year as a timeline on the [program page](/program/).' },
  },
  general: {
    subject: 'A 5-minute way to use printables',
    preview: 'Short, fun and done before anyone gets tired.',
    intro: 'Printables work best in short bursts. A few ideas:',
    tips: [
      '**Pick one page a day.** That is plenty for most little kids.',
      '**Finger first.** Trace with a finger before a crayon.',
      '**Reuse pages.** A sheet protector and a dry-erase marker turn one page into many.',
      '**Stop while it\'s fun.** Tomorrow is another page.',
    ],
    next: { label: 'Make a name tracing page', path: '/name-tracing/', line: 'A good next page: [name tracing worksheets](/name-tracing/) with your child\'s name.' },
  },
};

export function welcomeDay2(v: Interest): EmailContent {
  const d = D2_TIP[v];
  const blocks: Block[] = [
    { p: 'Hi there,' },
    { p: d.intro },
    { list: d.tips },
    ...(v === 'letters' || v === 'general' ? [{ small: 'Kids develop grip and letter skills at different speeds, and that is normal. If you have concerns, ask your child\'s teacher or pediatrician.' } as Block] : []),
    { p: d.next.line },
    { button: { label: d.next.label, path: d.next.path } },
    ...(v === 'program' ? [] : [{ small: `${PROGRAM_PITCH_SHORT} [Take the placement check](/program/).` } as Block]),
    { sign: true },
  ];
  return render({ subject: d.subject, preview: d.preview, blocks, medium: 'welcome', campaign: 'day2', why: WHY_SIGNUP });
}

function dinosaurWeekBlocks(): Block[] {
  return [
    { p: 'Say your child loves dinosaurs. Here is what their first week of Tracelings at Home, Personalized looks like.' },
    { pictures: DINO_PICTURES },
    { p: 'The heart of the week is a picture book. The same dinosaur friends come back every week (Stomp the little T-rex, Dot the long-neck and Tops the triceratops), and your child is in the story, helping solve the problem. Every page has a big picture that shows what the words say, ready to color.' },
    { p: 'Around the book, the week has:' },
    { list: [
      'Counting pages, ten frames and adding with dinosaur pictures',
      'Word problems about dinosaurs, at their math level',
      'Letters, word families and sight words for their level, with their name on the pages',
      'A short note for you with 2 ideas to try away from the paper',
    ] },
    { p: 'It\'s built around your child, not an age chart. A 5-minute placement check puts them on the Pre-K or kindergarten track, skips what they already know and adds review where a skill is still settling in. Not a dinosaur kid? There are 12 themes, from trucks and unicorns to space, trains and ocean animals.' },
  ];
}

export function welcomeDay5(): EmailContent {
  const blocks: Block[] = [
    { p: 'Hi there,' },
    ...dinosaurWeekBlocks(),
    { p: 'Week 1 is free to print, with no card needed.' },
    { button: { label: 'Build a free week for your child', path: '/program/' } },
    { sign: true },
  ];
  return render({ subject: 'What week 1 looks like for a kid who loves dinosaurs', preview: 'A picture book, counting pages and word problems, all about the thing they love.', blocks, medium: 'welcome', campaign: 'day5', why: WHY_SIGNUP });
}

export function welcomeDay9(): EmailContent {
  const blocks: Block[] = [
    { p: 'Hi there,' },
    { p: 'Did you get a chance to try the free week of Tracelings at Home, Personalized? If not, here are answers to the questions parents ask most.' },
    { h: 'How much time does it take?' },
    { p: 'Most days take about 10 to 30 minutes. You choose how many days a week and how many minutes a day in the placement check, and the plan fits that.' },
    { h: 'What ages is it for?' },
    { p: 'Kids ages 3 to 7, on a Pre-K or kindergarten track. The placement check looks at what your child can do today, not just their age.' },
    { h: 'What if it isn\'t for us?' },
    { p: 'Week 1 is free, so you can see the real thing first. If you join later, you can cancel anytime from your account page in a couple of clicks, with no phone call.' },
    { h: 'Is my child\'s name private?' },
    { p: 'Yes. Your child\'s name stays on your device. It is never sent to our servers or to the tool that writes the stories. Your browser adds it when it makes the PDF.' },
    { button: { label: 'Try the free week', path: '/program/' } },
    { sign: true },
  ];
  return render({ subject: 'Did you try the free week?', preview: 'Time per day, ages, cancelling and privacy: quick answers.', blocks, medium: 'welcome', campaign: 'day9', why: WHY_SIGNUP });
}

function offerBlocks(): Block[] {
  return [
    { p: 'Tracelings at Home, Personalized is **$14.99 a month**, or **$99 a year** (about $8.25 a month). One price covers every kid in your family, up to 4.' },
    { p: 'Each week, for each child:' },
    { list: [
      'A plan at their level and pace, from a short placement check',
      'Printable packs themed on what they love',
      'A new picture book starring your child, with that week\'s letters, word family and sight words',
      'Word problems, a tracing sentence and a note for you',
      'A 1-minute check-in that adjusts the weeks ahead, and a progress report to print',
    ] },
    { p: 'You can cancel anytime from your account page. Not happy in the first 14 days? Email us for a full refund.' },
    { p: FREE_LINE },
  ];
}

export function welcomeDay14(): EmailContent {
  const blocks: Block[] = [
    { p: 'Hi there,' },
    { p: 'It\'s been a couple of weeks since you joined Tracelings, so here is the plain version of what the paid program costs and what you get.' },
    ...offerBlocks(),
    { button: { label: 'See plans and join', path: '/membership/' } },
    { small: 'Haven\'t tried it yet? [Print week 1 free](/program/) first.' },
    { sign: true },
  ];
  return render({ subject: 'A homeschool plan built for your child, for $14.99 a month', preview: 'Or $99 a year. Covers up to 4 kids, cancel anytime.', blocks, medium: 'welcome', campaign: 'day14', why: WHY_SIGNUP });
}

/** Teachers get one welcome email. The program is for families, so we don't pitch it to a classroom. */
export function welcomeTeacher(): EmailContent {
  const blocks: Block[] = [
    { p: 'Hi there,' },
    { p: 'Thanks for using Tracelings. Every free tool on the site stays free, including for your classroom.' },
    { p: 'A few that teachers use most: [name tracing worksheets](/name-tracing/), [sight words by grade](/sight-words/), [kindergarten math worksheets](/math-worksheets/kindergarten/) and [word family worksheets](/word-families/).' },
    { p: 'You may see us mention Tracelings at Home, Personalized. It\'s a homeschool program built for one family, with a plan for each child, so it isn\'t a classroom product. If you have kids of your own at home, week 1 is free on the [program page](/program/).' },
    { button: { label: 'Browse the free printables', path: '/' } },
    { sign: true },
  ];
  return render({ subject: 'Free printables for your classroom', preview: 'Every free tool on Tracelings stays free. Here are the ones teachers use most.', blocks, medium: 'welcome', campaign: 'day0-teacher', why: WHY_SIGNUP });
}

/** Welcome step by index (0 to 4 = days 0, 2, 5, 9, 14). */
export const WELCOME_DAYS = [0, 2, 5, 9, 14] as const;
export function welcomeStep(step: number, v: Interest): EmailContent {
  switch (step) {
    case 0: return welcomeDay0(v);
    case 1: return welcomeDay2(v);
    case 2: return welcomeDay5();
    case 3: return welcomeDay9();
    case 4: return welcomeDay14();
    default: throw new Error('no such welcome step');
  }
}

// ---------- launch broadcasts (existing list) ----------
// Created as drafts only. (a) program intro, (b) 4 days later the picture book plus seasonal pages,
// (c) 4 days after that the direct offer. Families get a, b, c; teachers get only teacher-a.

const WHY_LIST = 'You are getting this because you signed up for emails when you downloaded a free printable on tracelings.com.';

export function launchA(): EmailContent {
  const blocks: Block[] = [
    { p: 'Hi there,' },
    { p: 'You downloaded free printables from Tracelings, so I wanted you to hear this first. We\'ve built something new: **Tracelings at Home, Personalized**, a homeschool program made for one child.' },
    { p: 'Their level, their pace, their interests. If your child loves dinosaurs, they count dinosaurs, read a picture book about dinosaurs and solve dinosaur word problems, while the plan still teaches the letters, word families, sight words and math for their level.' },
    { h: 'How it works' },
    { list: [
      '**A 5-minute placement check.** Tell us what your child can do today, how much time you have and what they love.',
      '**Their plan.** We place them on the Pre-K or kindergarten track, skip what they already know and add review where they need it.',
      '**Week 1 free.** Print the whole first week, themed and with their name. No card needed.',
    ] },
    { p: FREE_LINE },
    { p: 'If you\'ve been printing our free Pre-K or kindergarten weeks, you can keep printing them free through November 30. That works on the device you\'ve been printing from. If your device doesn\'t let you print, just reply to this email and I\'ll sort it out.' },
    { button: { label: 'Get a free week built around your child', path: '/program/' } },
    { sign: true },
  ];
  return render({ subject: 'New from Tracelings: a homeschool week built around your child', preview: 'Week 1 is free, themed on what your child loves.', blocks, medium: 'broadcast', campaign: 'launch-a', why: WHY_LIST });
}

export function launchATeacher(): EmailContent {
  const blocks: Block[] = [
    { p: 'Hi there,' },
    { p: 'A quick note about what\'s new at Tracelings, and what it means for your classroom.' },
    { p: '**The free tools stay free.** Name tracing, letter and number tracing, sight words, word families, the math worksheets and the coloring pages all keep working exactly as they do today.' },
    { p: '**Fresh for this time of year:** [Thanksgiving coloring pages](/coloring-pages/thanksgiving-coloring-pages/) and [Christmas coloring pages](/coloring-pages/christmas-coloring-pages/), plus [kindergarten word problems](/math-worksheets/kindergarten-word-problems/) you can read aloud to the class.' },
    { p: 'We\'ve also launched Tracelings at Home, Personalized. It\'s a homeschool program built for one family, with a plan for each child, so it isn\'t made for a classroom and we won\'t keep emailing you about it. If you have kids of your own at home, week 1 is free on the [program page](/program/).' },
    { button: { label: 'See the Thanksgiving pages', path: '/coloring-pages/thanksgiving-coloring-pages/' } },
    { sign: true },
  ];
  return render({ subject: 'What\'s new at Tracelings for teachers', preview: 'The free tools stay free, plus new seasonal pages for your class.', blocks, medium: 'broadcast', campaign: 'launch-a-teacher', why: WHY_LIST });
}

export function launchB(): EmailContent {
  const blocks: Block[] = [
    { p: 'Hi there,' },
    ...dinosaurWeekBlocks(),
    { p: 'Week 1 is free to print, with no card needed.' },
    { button: { label: 'Build a free week for your child', path: '/program/' } },
    { h: 'Free for the holidays' },
    { p: 'Seasonal pages for the weeks ahead, free as always: [Thanksgiving coloring pages](/coloring-pages/thanksgiving-coloring-pages/) and [Christmas coloring pages](/coloring-pages/christmas-coloring-pages/).' },
    { sign: true },
  ];
  return render({ subject: 'A picture book starring your child (plus free Thanksgiving pages)', preview: 'Here is what week 1 looks like for a kid who loves dinosaurs.', blocks, medium: 'broadcast', campaign: 'launch-b', why: WHY_LIST });
}

export function launchC(): EmailContent {
  const blocks: Block[] = [
    { p: 'Hi there,' },
    { p: 'Over the last week I\'ve told you about Tracelings at Home, Personalized. Here is the plain version of what it costs and what you get.' },
    ...offerBlocks(),
    { button: { label: 'See plans and join', path: '/membership/' } },
    { small: 'Want to see it first? [Print week 1 free](/program/).' },
    { sign: true },
  ];
  return render({ subject: 'Tracelings at Home: $14.99 a month or $99 a year', preview: 'A homeschool plan built for your child. Covers up to 4 kids, cancel anytime.', blocks, medium: 'broadcast', campaign: 'launch-c', why: WHY_LIST });
}

// ---------- Christmas storybook broadcasts (Nov 2026) ----------
// (a) introduce the $5 personalized Christmas book (planned for Thanksgiving week, sent in early December after the
// Nov 2026 segment rename held it up). (b) about 9 days later and before Dec 22: reminder with the other themes. Families only. Drafts until Jesse approves; sent with broadcast-send.

const XMAS_BOOK_IMG = { src: '/email/christmas-friends-colored.jpg', alt: 'A little reindeer, a snowman and a polar bear cub smiling in the snow, colored in bright crayon colors' };
const HOLIDAY_PAGES_NOTE = 'Celebrating Hanukkah too? Our new [Hanukkah and Christmas coloring pages](/coloring-pages/holiday-coloring-pages/) have a tree beside a menorah, a snowman spinning a dreidel and more, free to print.';

export function xmasBookA(): EmailContent {
  return renderPlay({
    subject: 'A Christmas story starring your child', preview: 'A printable picture book with their name in it. See the cover free.',
    medium: 'broadcast', campaign: 'xmas-book-a', why: WHY_LIST,
    sections: [
      { kind: 'hero', kicker: 'New for Christmas', title: 'A Christmas story starring your child', image: { src: '/email/christmas-friends-colored.jpg', alt: XMAS_BOOK_IMG.alt } },
      { kind: 'text', paras: [
        'Hi there,',
        'We made a **printable Christmas picture book with your child in the story.** Pip the reindeer, Flake the snowman and Snug the polar bear cub talk to your child by name, and your child has the idea that saves the day.',
      ] },
      { kind: 'cards', title: 'What is inside', items: [
        { title: 'Two stories', path: '/personalized-christmas-book/', blurb: 'The Star in the Snow (ages 3 to 5) and The Hat in the Tree (ages 5 to 7).', image: '/email/christmas-hat-colored.jpg', alt: 'The little reindeer lifting a knit hat off a pine branch with her antlers, colored in', cta: 'See the stories' },
        { title: 'A coloring book too', path: '/personalized-christmas-book/', blurb: 'Every picture is line art, so after the story your child gets to color every page.', image: '/email/christmas-open-friends.png', alt: 'Page 1 of the book as black and white line art: the reindeer, snowman and polar bear cub, ready to color', cta: 'Take a look' },
      ] },
      { kind: 'offer', kicker: '$5 printable', title: 'Their name on the cover and in the story', paras: [
        'Type their name and see the cover and first page free before you buy. Add who it is from if it is a gift. Download it right away and print it as many times as you like.',
      ], button: { label: "See your child's Christmas book", path: '/personalized-christmas-book/' }, small: 'The name stays on your device. We never see it.' },
      { kind: 'note', body: HOLIDAY_PAGES_NOTE },
      { kind: 'sign' },
    ],
  });
}

export function xmasBookB(): EmailContent {
  return renderPlay({
    subject: 'Their name in a Christmas story (ready to print tonight)', preview: 'A $5 printable picture book starring your child. No shipping.',
    medium: 'broadcast', campaign: 'xmas-book-b', why: WHY_LIST,
    sections: [
      { kind: 'hero', kicker: 'Ready to print tonight', title: 'Their name in a Christmas story', image: { src: '/email/christmas-friends-colored.jpg', alt: XMAS_BOOK_IMG.alt } },
      { kind: 'text', paras: [
        'Hi there,',
        'A quick reminder with Christmas coming up: you can still make a **Christmas storybook starring your child** for $5. It downloads straight away, so there is no shipping to wait on. It makes a sweet Christmas Eve read-aloud or stocking stuffer, and the pictures are line art to color in afterward.',
      ] },
      { kind: 'offer', kicker: 'No shipping', title: 'Make the Christmas book', paras: ['See the cover and first page free, then download the whole book for $5.'], button: { label: 'Make the Christmas book', path: '/personalized-christmas-book/' } },
      { kind: 'spotlight', tint: 'mint', kicker: '12 more themes', title: 'Not into Christmas stories?', paras: [
        'The same personalized storybook comes in dinosaurs, trucks, unicorns, ocean animals, space, farm animals, bugs, castles, trains, sports, pets and jungle animals.',
      ], button: { label: 'See all the storybooks', path: '/personalized-storybook/' } },
      { kind: 'note', body: `${HOLIDAY_PAGES_NOTE} Every one-page printable on Tracelings stays free, including the [Christmas coloring pages](/coloring-pages/christmas-coloring-pages/).` },
      { kind: 'sign' },
    ],
  });
}

// ---------- Christmas coloring book broadcast (Dec 2026) ----------
// The $5 Christmas coloring book (/christmas-coloring-book/): 28 Christmas and winter pages plus a cover with the
// child's name, colorable on a tablet. Families only. Sent once, after Jesse approves the test copy.

export function xmasColoringBook(): EmailContent {
  return renderPlay({
    subject: "A Christmas coloring book with your child's name on the cover", preview: '28 pages for $5, and they can color it on the iPad too.',
    medium: 'broadcast', campaign: 'xmas-coloring-book', why: WHY_LIST,
    sections: [
      { kind: 'hero', kicker: 'New for Christmas', title: 'A Christmas coloring book with their name on the cover', image: { src: '/email/christmas-coloring-book-hero.jpg', alt: 'Three pages from the Christmas coloring book: a reindeer, a Christmas tree and Santa, ready to color' } },
      { kind: 'text', paras: [
        'Hi there,',
        'Lots of you have been printing our Christmas coloring pages, so we put them together into one book.',
        'The **Tracelings Christmas Coloring Book** has 28 pages of Santa, reindeer, gingerbread, stockings and snowmen, plus a cover with your child\'s name in big bubble letters. It\'s one PDF, ready to print for the kids\' table or a quiet afternoon at home.',
      ] },
      { kind: 'spotlight', tint: 'mint', kicker: 'No printer?', title: 'Color it on the iPad', paras: [
        'Kids can color every page on an iPad, tablet or phone with a finger or a stylus. Open the link in your receipt on the tablet and the pages are ready there too.',
      ], image: { src: '/email/color-on-screen-phone.png', alt: 'A coloring page being colored in on a phone screen', width: 140 } },
      { kind: 'offer', kicker: '$5, one time', title: 'Get the Christmas coloring book', paras: [
        'Print it as many times as you like, and make a cover for each child. It downloads right away, so there is no shipping to wait on.',
      ], button: { label: 'Get the Christmas coloring book', path: '/christmas-coloring-book/' }, small: 'The name stays on your device. Nothing renews.' },
      { kind: 'note', body: 'Want a story too? Our [personalized Christmas storybook](/personalized-christmas-book/) puts your child in a story with Pip the reindeer and Flake the snowman. It\'s also $5.' },
      { kind: 'sign' },
    ],
  });
}

// ---------- weekly email (from Nov 2026) ----------
// One email a week to families (`prospects`), built from a content file in src/data/weekly/<Sunday>.json that a
// scheduled task writes each week: a short note, the free printables worth printing this week, one paid offer
// (rotating) and a tip. Sent Sunday evening by /api/cron/weekly-email/ (see src/lib/server/weekly.ts).

export type WeeklyFeature = 'storybook' | 'club' | 'program';
export interface WeeklyContent {
  date: string;              // the Sunday it goes out (YYYY-MM-DD, America/Chicago)
  subject: string;
  preview: string;
  /** Optional banner: a short kicker, a big headline and an optional wide picture (under public/email/). */
  hero?: { kicker: string; title: string; image?: { src: string; alt: string } };
  intro: string;             // 1 to 3 short sentences; [label](/path/) links and **bold** allowed
  /** 2 to 5 free printables. `image` is an optional square-ish card picture under public/. */
  free: { title: string; path: string; blurb: string; image?: string; alt?: string; badge?: string }[];
  /** Optional "New this week" strip: 3 or 6 small pictures (JPEG under public/email/, see scripts/email-thumbs.mjs), each linking to its page. */
  strip?: { title?: string; items: { src: string; alt: string; path: string; label: string }[] };
  /** Optional row of quick links to collections or tools (2 to 6). */
  chips?: { title?: string; items: { label: string; path: string }[] };
  picture?: { src: string; alt: string; caption: string };  // optional, a free page to show (PNG under public/)
  /** Optional: the members panel (Color on screen, Download all, unlimited downloads, the homeschool weeks). `path` is the
   *  page the phone picture is from. With feature 'program' the panel replaces the separate program offer. */
  colorOnScreen?: { path: string; note?: string; focus?: 'coloring' | 'homeschool' | 'unlimited' };
  /** Optional "Every page comes blank" panel: a blank page beside the same page colored on a tablet, then how to use it
   *  (print free, color on a tablet as a member, download the whole set). `page` is <collection>/<page> of a coloring page
   *  whose plain line-art JPEG is at public/email/thumbs/<page>.jpg (scripts/email-thumbs.mjs). */
  blank?: { page: string };
  /** Optional extra panels, 0 to 2: a classroom note, a request for feedback, homeschool news. */
  panels?: { tint: 'sky' | 'mint' | 'peach' | 'butter' | 'lilac' | 'rose'; kicker: string; title: string; body: string; button?: { label: string; path: string } }[];
  feature: WeeklyFeature;
  featureNote?: string;      // optional extra line for the offer, written for this week
  tip?: { title: string; body: string };
}

const inXmasWindow = (date: string) => date.slice(5, 7) === '11' || (date.slice(5, 7) === '12' && Number(date.slice(8)) <= 22);
const FEATURE: Record<WeeklyFeature, (c: WeeklyContent) => PlaySection> = {
  storybook: (c) => inXmasWindow(c.date)
    ? { kind: 'offer', kicker: '$5 printable book', title: 'A Christmas story starring your child', image: { src: '/email/christmas-friends-colored.jpg', alt: 'A little reindeer, a snowman and a polar bear cub smiling in the snow, colored in bright crayon colors' },
      paras: ['Type your child\'s name and see the cover and first page free. Pip the reindeer, Flake the snowman and Snug the bear talk to them by name, and the pictures are line art to color in.', ...(c.featureNote ? [c.featureNote] : [])],
      button: { label: 'See your child\'s Christmas book', path: '/personalized-christmas-book/' } }
    : { kind: 'offer', kicker: '$5 printable book', title: 'A storybook starring your child',
      paras: ['Pick dinosaurs, trucks, unicorns, space or 9 more themes, type their name, and see the cover and first page free. The friends in the story talk to your child by name.', ...(c.featureNote ? [c.featureNote] : [])],
      button: { label: 'Make their storybook', path: '/personalized-storybook/' } },
  club: (c) => ({ kind: 'offer', kicker: '$9.99 a month', title: 'The Storybook Club',
    paras: ['Print every storybook on Tracelings with your child\'s name in it: 13 themes, new stories added every month, and a book for each of your kids. Every picture is line art, so each book is a coloring book too. Cancel anytime.', ...(c.featureNote ? [c.featureNote] : [])],
    button: { label: 'Join the Storybook Club', path: '/personalized-storybook/' } }),
  program: (c) => ({ kind: 'offer', kicker: 'Week 1 free', title: 'A homeschool week built around your child',
    paras: ['Tell us what your child can do and what they love. We build a week at their level, themed on their favorite things, with a picture book starring them. Print it, or teach it on a tablet. **Week 1 is free, no card needed.**', ...(c.featureNote ? [c.featureNote] : [])],
    button: { label: 'Build a free week', path: '/program/' }, small: 'After week 1, Tracelings at Home is $14.99 a month or $99 a year for up to 4 kids.' }),
};

/** The members panel: what Tracelings at Home members get, with one button (week 1 free). */
function membersSection(c: NonNullable<WeeklyContent['colorOnScreen']>): PlaySection {
  const P = {
    color: { icon: '&#127912;', title: 'Color on screen', body: `Every page comes blank. Members can also tap to fill or draw with a finger on a tablet or phone, then save the picture. [Try it on a page](${c.path}).` },
    unlimited: { icon: '&#8734;', title: 'Unlimited downloads', body: 'Free visitors can print 7 pages a day. Members print as many as they like, and get every page of a collection in one PDF.' },
    homeschool: { icon: '&#127891;', title: 'A homeschool week built for your child', body: 'At their level, themed on what they love, printed or taught on a tablet. Pre-K and kindergarten now, and we are building first grade next.' },
  };
  const order = c.focus === 'homeschool' ? [P.homeschool, P.unlimited, P.color] : c.focus === 'unlimited' ? [P.unlimited, P.color, P.homeschool] : [P.color, P.unlimited, P.homeschool];
  const titles = { coloring: 'No printer? No problem.', unlimited: 'Print as much as you like', homeschool: 'Homeschool, made for your child' };
  return {
    kind: 'members', kicker: 'For members', title: titles[c.focus ?? 'coloring'],
    image: { src: '/email/color-on-screen-phone.png', alt: 'A phone showing the snowman and dreidel page being colored on screen, with crayon colors and Fill and Crayon buttons', width: 160 },
    perks: [...order, ...(c.note ? [{ icon: '&#11088;', title: 'This week', body: c.note }] : [])],
    button: { label: 'Try week 1 free', path: '/program/' },
    small: 'Then $14.99 a month or $99 a year for up to 4 kids, through the [Tracelings at Home membership](/membership/). Every page stays free to print, up to 7 a day.',
  };
}

function blankSection(page: string): PlaySection {
  const slug = page.split('/')[1];
  return {
    kind: 'blank', title: 'Every page comes blank',
    blank: { src: `/email/thumbs/${slug}.jpg`, alt: 'A blank black and white coloring page, ready to print', caption: 'Print it free' },
    phone: { src: '/email/color-on-screen-phone.png', alt: 'The same kind of page being colored on a phone with a finger', caption: 'Or color it on a tablet' },
    steps: [
      { icon: '&#128424;', title: 'Print it', body: 'Black and white line art on US Letter or A4, free for everyone, up to 7 pages a day.' },
      { icon: '&#128241;', title: 'Color on screen', body: 'Members tap to fill or draw with a finger on an iPad, tablet or phone. No printer needed.' },
      { icon: '&#128218;', title: 'Get the whole set', body: 'Members download every page of a collection in one PDF, as many as they like.' },
    ],
  };
}

export function weeklyEmail(c: WeeklyContent): EmailContent {
  const cards = c.free.map((f) => ({ title: f.title, path: f.path, blurb: f.blurb, image: f.image, alt: f.alt, badge: f.badge }));
  const members = c.colorOnScreen ? membersSection(c.colorOnScreen) : null;
  const sections: PlaySection[] = [
    { kind: 'hero', kicker: c.hero?.kicker ?? 'This week on Tracelings', title: c.hero?.title ?? c.subject, image: c.hero?.image },
    { kind: 'text', paras: [c.intro] },
    ...(c.strip?.items.length ? [{ kind: 'strip', title: c.strip.title ?? 'New this week', items: c.strip.items } as PlaySection] : []),
    { kind: 'cards', title: 'Free to print this week', items: cards },
    ...(c.picture ? [{ kind: 'spotlight', tint: 'sky', kicker: 'Page of the week', title: c.picture.caption, paras: [], image: { src: c.picture.src, alt: c.picture.alt, width: 200 }, button: { label: 'Print it free', path: c.free[0].path } } as PlaySection] : []),
    ...(c.blank ? [blankSection(c.blank.page)] : []),
    ...(c.tip ? [{ kind: 'tip', title: c.tip.title, body: c.tip.body } as PlaySection] : []),
    ...(members ? [members] : []),
    // The members panel already offers the homeschool week, so the program offer would repeat it.
    ...(members && c.feature === 'program' ? [] : [FEATURE[c.feature](c)]),
    ...(c.panels ?? []).map((pn) => ({ kind: 'spotlight', tint: pn.tint, kicker: pn.kicker, title: pn.title, paras: [pn.body], button: pn.button } as PlaySection)),
    ...(c.chips?.items.length ? [{ kind: 'chips', title: c.chips.title ?? 'More to print', items: c.chips.items } as PlaySection] : []),
    { kind: 'forward' },
    { kind: 'sign' },
  ];
  return renderPlay({ subject: c.subject, preview: c.preview, sections, medium: 'weekly', campaign: `weekly-${c.date}`, why: WHY_LIST });
}

/** Checks a weekly content file. Returns the problems (empty when it can be sent). */
export function weeklyProblems(c: Partial<WeeklyContent>): string[] {
  const out: string[] = [];
  const banned = /\bunlock|seamless|elevate|dive in|deep dive|whether you're|game[- ]changer|—/i;
  if (!c.date || !/^\d{4}-\d{2}-\d{2}$/.test(c.date) || new Date(`${c.date}T12:00:00Z`).getUTCDay() !== 0) out.push('date must be a Sunday (YYYY-MM-DD)');
  if (!c.subject || c.subject.length > 80) out.push('subject: 1 to 80 characters');
  if (!c.preview || c.preview.length > 120) out.push('preview: 1 to 120 characters');
  if (!c.intro) out.push('intro is required');
  if (!Array.isArray(c.free) || c.free.length < 2 || c.free.length > 5) out.push('free: 2 to 5 printables');
  for (const f of c.free ?? []) if (!f.title || !f.blurb || !/^\/[a-z0-9\-\/]*$/.test(f.path ?? '')) out.push(`free item "${f.title ?? '?'}" needs a title, blurb and a /path/`);
  if (!c.feature || !(c.feature in FEATURE)) out.push('feature: storybook, club or program');
  const text = JSON.stringify(c);
  if (banned.test(text)) out.push('uses a banned word or an em dash');
  return out;
}

// ---------- the Monday email to members (src/lib/server/mondayEmail.ts) ----------
export interface MondayChild {
  /** "Child 1, age 5" when the family has more than one child. We never have a name to use. */
  label?: string;
  childId: string; week: number; title: string; theme: string;
  /** The plan moved to this week today. */
  isNew: boolean;
  /** A parent already printed or opened this week. */
  opened: boolean;
  storyTitle?: string;
  /** The first picture of this week's book. */
  picture?: string;
  checkIn?: { week: number; title: string; token: string };
}
export function mondayEmail(kids: MondayChild[]): EmailContent {
  const one = kids.length === 1 ? kids[0] : undefined;
  const fresh = kids.some((k) => k.isNew);
  const sections: PlaySection[] = [{
    kind: 'hero', kicker: 'This week at home',
    title: one ? `Week ${one.week}: ${one.title}` : 'This week’s packs are ready',
  }];
  for (const k of kids) {
    const story = k.storyTitle ? `This week’s picture book is “${k.storyTitle}.”` : 'There’s a new picture book to cut, fold and read together.';
    sections.push({
      kind: 'spotlight', tint: 'sky', kicker: k.label ?? `With ${k.theme}`, title: one ? 'Your pack is ready' : `Week ${k.week}: ${k.title}`,
      paras: [
        k.isNew ? `The plan has moved on to week ${k.week}. ${story}`
          : k.opened ? `You’re on week ${k.week}. ${story} Print it again any time.`
          : `Week ${k.week} is still waiting for you, so the plan stayed put. ${story}`,
        'Inside: the plan page, pages for each day, the picture book, word problems and a note for you.',
      ],
      ...(k.picture ? { image: { src: k.picture, alt: 'The first picture in this week’s book', width: 170, gap: 14 } } : {}),
      button: { label: `Open week ${k.week}`, path: `/account/?child=${k.childId}` },
    });
    if (k.checkIn) {
      const path = (a: string) => `/api/program/monday-checkin/?t=${k.checkIn!.token}&a=${a}`;
      sections.push({
        kind: 'checkin', title: `${k.label ? `${k.label}: how` : 'How'} did week ${k.checkIn.week} go?`,
        body: `${k.checkIn.title}. Tap one, look over the skills and press Save. The weeks ahead follow your answer.`,
        choices: [{ label: 'It went well', path: path('well') }, { label: 'Needs more practice', path: path('more') }],
      });
    }
  }
  sections.push({ kind: 'note', body: 'Need longer on a week? You can move the plan back or ahead on [your account page](/account/).' }, { kind: 'sign', line: 'Have a good week!' });
  return renderPlay({
    subject: one ? `Week ${one.week} is ready: ${one.title}` : fresh ? 'This week’s packs are ready' : 'Your packs are ready when you are',
    preview: one?.storyTitle ? `This week’s picture book is “${one.storyTitle}.” Print the pack or open it on a tablet.` : 'Print this week’s pack or open it on a tablet.',
    sections, medium: 'member', campaign: 'monday', stop: 'Stop these Monday emails',
    why: 'You get this on Mondays because you’re a Tracelings at Home member.',
  });
}

export type LaunchKey = 'launch-a' | 'launch-a-teacher' | 'launch-b' | 'launch-c' | 'xmas-book-a' | 'xmas-book-b' | 'xmas-coloring-book';
/** Built-in broadcast templates and the segment each one is meant for. */
export const LAUNCH: Record<LaunchKey, { segment: 'prospects' | 'teachers'; build: () => EmailContent; name: string; sendAfterDays: number }> = {
  'launch-a': { segment: 'prospects', build: launchA, name: 'Launch A: program intro (families)', sendAfterDays: 0 },
  'launch-a-teacher': { segment: 'teachers', build: launchATeacher, name: 'Launch A: teacher note', sendAfterDays: 0 },
  'launch-b': { segment: 'prospects', build: launchB, name: 'Launch B: picture book + seasonal (families)', sendAfterDays: 4 },
  'launch-c': { segment: 'prospects', build: launchC, name: 'Launch C: offer (families)', sendAfterDays: 8 },
  'xmas-book-a': { segment: 'prospects', build: xmasBookA, name: 'Christmas storybook A: intro (families)', sendAfterDays: 0 },
  'xmas-book-b': { segment: 'prospects', build: xmasBookB, name: 'Christmas storybook B: reminder (families)', sendAfterDays: 9 },
  'xmas-coloring-book': { segment: 'prospects', build: xmasColoringBook, name: 'Christmas coloring book (families)', sendAfterDays: 0 },
};

/** Every template by key, for previews, test sends and the Resend template sync. */
export function allTemplates(): Record<string, EmailContent> {
  const out: Record<string, EmailContent> = {};
  const variants: Interest[] = ['letters', 'coloring', 'math', 'homeschool', 'program', 'general'];
  for (const v of variants) {
    out[`welcome-0-${v}`] = welcomeDay0(v);
    out[`welcome-2-${v}`] = welcomeDay2(v);
  }
  out['welcome-5'] = welcomeDay5();
  out['welcome-9'] = welcomeDay9();
  out['welcome-14'] = welcomeDay14();
  out['welcome-teacher'] = welcomeTeacher();
  for (const k of Object.keys(LAUNCH) as LaunchKey[]) out[k] = LAUNCH[k].build();
  return out;
}

/** Swaps Resend's unsubscribe placeholder for a real link (previews and one-off test sends, where Resend doesn't fill it). */
export const withUnsubscribe = (c: EmailContent, url: string): EmailContent => ({
  ...c,
  html: c.html.split(UNSUB).join(esc(url)),
  text: c.text.split(UNSUB).join(url),
});
