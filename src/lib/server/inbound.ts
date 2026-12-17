// Forwards mail sent to any @tracelings.com address (hello@ and replies to our emails) to the owner's inbox.
// Resend receives the mail (receiving enabled on the domain), calls our webhook with `email.received`, and we fetch
// the message and send it on. The forward comes from hello@tracelings.com with Reply-To set to the original sender,
// so replying in the owner's inbox answers the parent directly. Nothing about the message is logged.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { rs } from './resend';

const env = (k: string): string | undefined => ((import.meta as any).env as Record<string, string | undefined> | undefined)?.[k] ?? process.env[k];
const FORWARD_FROM = 'Tracelings inbox <hello@tracelings.com>';
const MAX_ATTACH_BYTES = 15 * 1024 * 1024;

/** Svix-style signature check used by Resend webhooks. Returns false on any problem. */
export function verifyWebhook(raw: string, headers: Headers, now = Date.now()): boolean {
  const secret = env('RESEND_WEBHOOK_SECRET');
  const id = headers.get('svix-id');
  const ts = headers.get('svix-timestamp');
  const sigs = headers.get('svix-signature');
  if (!secret || !id || !ts || !sigs) return false;
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(now / 1000 - t) > 5 * 60) return false;
  let key: Buffer;
  try { key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64'); } catch { return false; }
  const expected = createHmac('sha256', key).update(`${id}.${ts}.${raw}`).digest();
  for (const part of sigs.split(' ')) {
    const [v, sig] = part.split(',');
    if (v !== 'v1' || !sig) continue;
    let got: Buffer;
    try { got = Buffer.from(sig, 'base64'); } catch { continue; }
    if (got.length === expected.length && timingSafeEqual(got, expected)) return true;
  }
  return false;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** "Jane Doe <jane@x.com>" or "jane@x.com" -> "jane@x.com" */
const addressOf = (s: string) => (s.match(/<([^>]+)>/)?.[1] ?? s).trim();

// Fake bank alerts. The From name says a bank or card company but the address is someone else's domain, or the
// subject is a classic account-scare line and the mail failed every sender check (SPF, DKIM, DMARC). These are not
// forwarded; they stay in Resend's received list (Emails > Receiving) so nothing is deleted.
const BRANDS: { name: RegExp; domains: string[] }[] = [
  { name: /american\s*express|\bamex\b/i, domains: ['americanexpress.com', 'aexp.com', 'amex.com', 'welcome.americanexpress.com'] },
  { name: /credit\s*one/i, domains: ['creditonebank.com'] },
  { name: /capital\s*one/i, domains: ['capitalone.com'] },
  { name: /^chase$|chase\s*(bank|card|alerts?|online|sapphire|freedom)|jp\s*morgan/i, domains: ['chase.com', 'jpmorgan.com', 'jpmchase.com'] },
  { name: /wells\s*fargo/i, domains: ['wellsfargo.com'] },
  { name: /bank\s*of\s*america/i, domains: ['bankofamerica.com', 'bofa.com'] },
  { name: /\bciti(bank)?\b/i, domains: ['citi.com', 'citibank.com'] },
  { name: /^discover$|discover\s*(card|bank|it)\b/i, domains: ['discover.com', 'discovercard.com'] },
  { name: /\bsynchrony\b/i, domains: ['synchrony.com', 'synchronybank.com'] },
  { name: /\bus\s*bank\b/i, domains: ['usbank.com'] },
  { name: /\bpaypal\b/i, domains: ['paypal.com'] },
  { name: /\bvenmo\b/i, domains: ['venmo.com'] },
  { name: /\bzelle\b/i, domains: ['zellepay.com'] },
];
const LURE = /(placed on hold|account (has been |is )?(on hold|suspended|locked|restricted|limited)|locked your (online )?access|disputed transaction|payment reversal|purchase (is )?under review|credit has been issued|unusual (sign.?in|activity)|verify your (account|identity)|update your (account|billing|payment) (details|information))/i;
const domainOf = (addr: string) => addr.split('@')[1]?.toLowerCase().replace(/>$/, '') ?? '';
const ownedBy = (domain: string, list: string[]) => list.some((d) => domain === d || domain.endsWith('.' + d));
/** "Acme <a@b.com>" -> "Acme"; bare address -> "". */
const displayName = (s: string) => (s.includes('<') ? s.slice(0, s.indexOf('<')).replace(/["']/g, '').trim() : '');

export function looksLikeBankPhish(m: { fromHeader: string; fromAddress: string; subject: string; auth?: { spf?: string; dkim?: string; dmarc?: string } | null }): boolean {
  const domain = domainOf(m.fromAddress);
  const name = displayName(m.fromHeader);
  for (const b of BRANDS) if (b.name.test(name) && !ownedBy(domain, b.domains)) return true;
  const a = m.auth;
  const nothingPassed = !!a && a.spf !== 'pass' && a.dkim !== 'pass' && a.dmarc !== 'pass';
  if (nothingPassed && LURE.test(m.subject)) return true;
  if (nothingPassed && BRANDS.some((b) => b.name.test(m.subject))) return true;
  return false;
}

export async function forwardReceived(emailId: string): Promise<'forwarded' | 'skipped' | 'filtered'> {
  const owner = env('OWNER_EMAIL');
  if (!owner) return 'skipped';
  const e = await rs<any>(`/emails/receiving/${encodeURIComponent(emailId)}`);
  // The Resend webhook fires for every receiving domain on the account (other businesses share it), so only mail
  // addressed to tracelings.com is forwarded. Everything else is ignored without reading further.
  const rcpts = [...(Array.isArray(e.to) ? e.to : []), ...(Array.isArray(e.cc) ? e.cc : []), ...(Array.isArray(e.received_for) ? e.received_for : [])]
    .map((x: unknown) => addressOf(String(x)).toLowerCase());
  if (!rcpts.some((a) => a.endsWith('@tracelings.com'))) return 'skipped';
  const sender = typeof e.from === 'string' ? e.from : '';
  // Never forward our own mail back to us (loops), or mail that failed both SPF and DKIM.
  if (/@tracelings\.com>?$/i.test(addressOf(sender))) return 'skipped';
  const auth = e.authentication;
  if (auth && auth.spf === 'fail' && auth.dkim === 'fail') return 'skipped';
  const fromHeader = typeof e.headers?.from === 'string' ? e.headers.from : sender;
  if (looksLikeBankPhish({ fromHeader, fromAddress: addressOf(sender), subject: String(e.subject ?? ''), auth })) return 'filtered';

  let attachments: { filename: string; content: string; content_type?: string }[] = [];
  try {
    const list = await rs<any>(`/emails/receiving/${encodeURIComponent(emailId)}/attachments`);
    let total = 0;
    for (const a of list?.data ?? []) {
      if (!a?.download_url || total + (a.size ?? 0) > MAX_ATTACH_BYTES) continue;
      const res = await fetch(a.download_url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      total += buf.length;
      attachments.push({ filename: String(a.filename ?? 'attachment'), content: buf.toString('base64'), ...(a.content_type ? { content_type: a.content_type } : {}) });
    }
  } catch { attachments = []; }

  const to = Array.isArray(e.to) ? e.to.join(', ') : '';
  const banner = `<div style="font:13px/1.5 system-ui,sans-serif;color:#555;border-bottom:1px solid #ddd;padding:8px 0 10px;margin-bottom:12px">Forwarded from <b>${esc(to || 'hello@tracelings.com')}</b>. From: ${esc(sender)}. Hit reply to answer them directly.</div>`;
  const textBanner = `Forwarded from ${to || 'hello@tracelings.com'}. From: ${sender}. Hit reply to answer them directly.\n\n`;
  await rs('/emails', {
    body: {
      from: FORWARD_FROM,
      to: [owner],
      reply_to: sender ? [addressOf(sender)] : undefined,
      subject: `Fwd: ${String(e.subject ?? '(no subject)').slice(0, 200)}`,
      html: banner + (typeof e.html === 'string' && e.html ? e.html : `<pre style="white-space:pre-wrap">${esc(String(e.text ?? ''))}</pre>`),
      text: textBanner + String(e.text ?? ''),
      ...(attachments.length ? { attachments } : {}),
    },
    idempotencyKey: `fwd-${emailId}`,
    timeoutMs: 15000,
  });
  return 'forwarded';
}

/** Creates the `email.received` webhook (idempotent by endpoint). Returns the signing secret only when newly created. */
export async function ensureInboundWebhook(endpoint: string): Promise<{ id: string; status: 'exists' | 'created'; signing_secret?: string }> {
  const list = await rs<any>('/webhooks');
  const hit = (list?.data ?? []).find((w: any) => w.endpoint === endpoint);
  if (hit) return { id: hit.id, status: 'exists' };
  const r = await rs<any>('/webhooks', { body: { endpoint, events: ['email.received'] } });
  return { id: r.id, status: 'created', signing_secret: r.signing_secret };
}
