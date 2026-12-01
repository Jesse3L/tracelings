import type { APIRoute } from 'astro';
import { cronAuthorized } from './daily-digest';
import { squareConfigured, allActiveSubscriptions, pastDueFor, customerEmail, planForVariation, clubVariation, PLANS, CLUB, chicagoToday } from '../../../lib/server/square';
import { claimOnce } from '../../../lib/server/once';
import { rs, resendConfigured } from '../../../lib/server/resend';
import { notify } from '../../../lib/server/notify';

export const prerender = false;

// Daily (vercel.json). Finds Tracelings subscriptions whose renewal charge was declined and is still unpaid.
// Each declined renewal gets: one friendly email to the parent with Square's pay link, one alert to the owner,
// and one more owner alert on the day access locks (see GRACE_DAYS in square.ts). Markers in the blob store make
// every message go out once; without the store, parent emails are skipped rather than repeated daily.
const env = (k: string): string | undefined => ((import.meta.env ?? {}) as Record<string, string | undefined>)[k] ?? process.env[k];
const FROM = 'Tracelings <hello@tracelings.com>';
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const pretty = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

function parentEmail(planLabel: string, lockOn: string, payUrl: string | null) {
  const button = payUrl
    ? `<a href="${payUrl}" style="display:inline-block;background:#5b86d9;color:#fff;text-decoration:none;font-weight:bold;font-size:18px;padding:14px 28px;border-radius:999px">Update my payment</a>`
    : `<p style="font-size:16px">Just reply to this email and we’ll send you a payment link.</p>`;
  const html = `<!doctype html><html><body style="margin:0;background:#fff8ec;font-family:Arial,Helvetica,sans-serif;color:#2b2b2b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:500px;background:#fff;border-radius:18px;border:3px dashed #ffb347" cellpadding="0" cellspacing="0"><tr><td style="padding:28px 26px;text-align:center">
<p style="font-size:40px;margin:0">🖍️💳</p>
<h1 style="font-size:23px;margin:12px 0 8px;color:#2f5fc4">Oops! Your card took a little nap</h1>
<p style="font-size:16px;line-height:1.55;margin:0 0 20px">Your latest payment for <b>${planLabel}</b> didn’t go through. No worries, your kids’ plans and progress are safe, and everything stays on until <b>${pretty(lockOn)}</b>.</p>
${button}
<p style="font-size:13px;line-height:1.5;color:#777;margin:22px 0 0">Questions? Just reply, we’re happy to help. If you’d rather cancel, you can do that anytime on your account page.</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `Your latest payment for ${planLabel} didn't go through. Everything stays on until ${pretty(lockOn)}.\n\n${payUrl ? `Update your payment: ${payUrl}` : 'Reply to this email and we will send a payment link.'}\n\nQuestions? Just reply.`;
  return { html, text };
}

export const GET: APIRoute = async ({ request }) => {
  if (!cronAuthorized(request.headers.get('authorization'))) return json(401, { error: 'unauthorized' });
  if (!squareConfigured()) return json(503, { error: 'not_configured' });
  const today = chicagoToday();
  const counts = { checked: 0, pastDue: 0, parentEmails: 0, ownerAlerts: 0, locked: 0 };
  try {
    const clubId = (await clubVariation())?.id;
    const owner = env('OWNER_EMAIL')?.trim();
    for (const s of await allActiveSubscriptions()) {
      const isClub = !!clubId && s.plan_variation_id === clubId;
      const plan = isClub ? undefined : await planForVariation(s.plan_variation_id);
      if (!isClub && !plan) continue; // not a Tracelings subscription
      counts.checked++;
      const p = await pastDueFor(s);
      if (!p) continue;
      counts.pastDue++;
      const label = isClub ? 'the Tracelings Storybook Club' : 'Tracelings at Home';
      const price = `$${((isClub ? CLUB.cents : PLANS[plan!].cents) / 100).toFixed(2)}`;

      if ((await claimOnce(`billing/declined/${p.invoiceId}`)) === 'first') {
        const email = await customerEmail(s.customer_id).catch(() => undefined);
        if (email && resendConfigured()) {
          const { html, text } = parentEmail(label, p.lockOn, p.payUrl);
          await rs('/emails', { body: { from: FROM, to: [email], reply_to: 'hello@tracelings.com', subject: 'Quick heads-up about your Tracelings payment', html, text }, idempotencyKey: `declined-${p.invoiceId}` })
            .then(() => counts.parentEmails++, (e) => console.error('declined email failed', (e as Error).message));
        }
        await notify('Tracelings: renewal declined', `A ${price} ${isClub ? 'Storybook Club' : 'program'} renewal was declined (due ${p.dueDate}). The parent was emailed a pay link. Access locks ${p.lockOn} if it stays unpaid.`, 'credit_card');
        if (owner && resendConfigured()) await rs('/emails', { body: { from: FROM, to: [owner], subject: `Tracelings: a ${price} renewal was declined`, text: `A ${isClub ? 'Storybook Club' : 'program'} renewal (${price}) was declined, due ${p.dueDate}.\nCustomer email: ${email ?? 'unknown'}\nThey were emailed Square's pay link. Access locks on ${p.lockOn} if it stays unpaid.\nSquare invoice: ${p.payUrl ?? p.invoiceId}` }, idempotencyKey: `owner-declined-${p.invoiceId}` }).catch(() => {});
        counts.ownerAlerts++;
      }
      if (p.locked) {
        counts.locked++;
        if ((await claimOnce(`billing/locked/${p.invoiceId}`)) === 'first') {
          await notify('Tracelings: member access paused', `A ${price} ${isClub ? 'Storybook Club' : 'program'} renewal is still unpaid after the grace period, so access is paused until it's paid. You may want to cancel it in Square.`, 'lock');
          counts.ownerAlerts++;
        }
      }
    }
    return json(200, { date: today, ...counts });
  } catch (e) {
    console.error('billing check failed', (e as Error).message);
    return json(500, { error: 'failed', ...counts });
  }
};
