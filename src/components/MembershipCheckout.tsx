import { useState } from 'preact/hooks';
import { useMember } from '../lib/member';
import WaitlistForm from './WaitlistForm';
import SquarePayForm from './SquarePayForm';
import { trackEvent } from '../lib/track';

type PlanKey = 'program-annual' | 'program-monthly';

const PLANS: { v: PlanKey; label: string; price: string; cents: number; sub: string; badge?: string }[] = [
  { v: 'program-annual', label: 'Yearly', cents: 9900, price: '$99/year', sub: '$8.25/month billed yearly. Every kid in your family, up to 4.', badge: 'Best value' },
  { v: 'program-monthly', label: 'Monthly', cents: 1499, price: '$14.99/month', sub: 'Every kid in your family, up to 4. Cancel anytime.' },
];

export default function MembershipCheckout() {
  const member = useMember();
  const [plan, setPlan] = useState<PlanKey>('program-annual');
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'error' | 'down' | 'off'>('idle');
  const [paying, setPaying] = useState(false); // the in-page card form is open

  if (member.loaded && member.member) {
    return (
      <div class="rounded-xl border border-[#9fd3b8] bg-[#eef8f2] p-6" role="status">
        <p class="font-bold text-lg text-ink">You're a member. Thank you!</p>
        <p class="mt-2 text-muted leading-relaxed">Your kids' plans, this week's pack and the weekly check-in are on your account page.</p>
        <a href="/account/" class="btn-pencil mt-4 inline-block px-5 py-3 text-lg">Go to your program</a>
      </div>
    );
  }
  // Square isn't connected yet (or the check failed): keep collecting the waitlist instead.
  if (member.loaded && !member.available) return <WaitlistForm />;
  if (state === 'off') return <WaitlistForm />;

  const okEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
  const remember = () => { try { localStorage.setItem('tl-checkout-email', email.trim().toLowerCase()); } catch { /* storage unavailable */ } };

  // Opens the card form right here on the page.
  function submit(e: Event) {
    e.preventDefault();
    if (!okEmail(email)) { trackEvent('checkout_email_invalid', { plan }); return setState('error'); }
    setState('idle');
    setPaying(true);
    trackEvent('checkout_started', { plan });
  }

  // Backup: Square's own hosted checkout page (used if the card form can't load, or the buyer prefers it).
  async function squarePage() {
    setPaying(false);
    setState('sending');
    try {
      const r = await fetch('/api/member/checkout/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, plan }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.url) {
        remember();
        window.location.href = data.url;
        return;
      }
      if (data.error === 'invalid_email') return setState('error');
      if (data.error === 'not_configured') return setState('off');
      setState('down');
    } catch {
      setState('down');
    }
  }

  async function payInPage(sourceId: string, verificationToken?: string) {
    const r = await fetch('/api/member/pay/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), plan, sourceId, verificationToken }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.ok) {
      remember();
      trackEvent('checkout_paid', { plan });
      window.location.href = '/account/?welcome=1';
      return { ok: true as const };
    }
    return { ok: false as const, message: d.message, code: d.code || d.error };
  }

  const chosen = PLANS.find((p) => p.v === plan)!;

  return (
    <form id="join" onSubmit={submit} class="rounded-xl border border-hairline bg-white p-6">
      <h2 class="text-xl font-bold">Start the full program</h2>
      <p class="mt-1 text-[15px] text-muted">Try week 1 free first on the <a href="/program/" class="text-[#2f5fc4] underline underline-offset-2">placement page</a>. No card needed for that.</p>
      <fieldset class="mt-4">
        <legend class="text-[15px] font-bold mb-2">Choose how to pay</legend>
        <div class="grid gap-2">
          {PLANS.map((p) => (
            <label class={`cursor-pointer rounded-lg border px-4 py-3 ${plan === p.v ? 'border-rule shadow-[inset_0_0_0_1px_var(--color-rule)] bg-[#f6f8fc]' : 'border-hairline'}`}>
              <input type="radio" name="plan" class="sr-only" checked={plan === p.v} onChange={() => { setPlan(p.v); trackEvent('checkout_plan_picked', { plan: p.v }); }} />
              <span class="flex items-baseline justify-between gap-3">
                <span class="font-bold text-ink">{p.label}{p.badge && <span class="ml-2 rounded-full bg-[#fff4d6] px-2 py-0.5 text-[12px] font-bold text-[#7a5a00] align-middle">{p.badge}</span>}</span>
                <span class="font-bold text-ink whitespace-nowrap">{p.price}</span>
              </span>
              <span class="block mt-1 text-[14px] text-muted leading-snug">{p.sub}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label class="block mt-4">
        <span class="block text-[15px] font-bold mb-2">Your email</span>
        <input id="checkout-email" type="email" required autoComplete="email" value={email}
          onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
          class="w-full rounded-lg border border-hairline px-4 py-3 text-lg focus:border-rule focus:outline-none" placeholder="you@example.com" />
        <span class="block text-[13px] text-muted mt-2">You'll use this email to sign in on other devices.</span>
      </label>
      {state === 'error' && <p class="mt-3 text-[14px] text-[#b4232c]" role="alert">That email doesn't look quite right. Mind checking it?</p>}
      {state === 'down' && <p class="mt-3 text-[14px] text-[#b4232c]" role="alert">Checkout didn't open. Please try again in a minute.</p>}
      {paying ? (
        <div class="mt-5">
          <SquarePayForm
            key={plan}
            cents={chosen.cents}
            label={`Tracelings at Home (${chosen.label.toLowerCase()})`}
            intent="STORE"
            buttonText={`Pay {total} and start`}
            note={`Renews at ${chosen.price} until you cancel. Receipt goes to ${email.trim()}.`}
            source="membership"
            onToken={payInPage}
            onFallback={squarePage}
            onClose={() => setPaying(false)}
          />
        </div>
      ) : (
        <button type="submit" disabled={state === 'sending' || !member.loaded} class="btn-pencil mt-5 w-full px-5 py-3.5 text-lg disabled:opacity-60">
          {state === 'sending' ? 'Opening secure checkout…' : 'Continue to payment'}
        </button>
      )}
      <p class="mt-3 text-[13px] text-muted">Your plan renews automatically at the same price until you cancel. Cancel anytime from your account page, and get a full refund within 14 days if it's not for you. See the <a href="/terms/" class="text-[#2f5fc4] underline underline-offset-2">membership terms</a>. Payment is handled by Square; we never see your card number.</p>
      <p class="mt-2 text-[13px] text-muted">Already a member? <a href="/account/" class="text-[#2f5fc4] underline underline-offset-2">Sign in</a></p>
    </form>
  );
}
