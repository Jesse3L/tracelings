import { useEffect, useRef, useState } from 'preact/hooks';
import { subscribe, markEmailOk, atDailyLimit, hasEmail, DAILY_FREE } from '../lib/gate';
import { fetchMember } from '../lib/member';
import DownloadLimit from './DownloadLimit';
import { trackEvent } from '../lib/track';

// Shown before the first download on a device (the download goes ahead once an email is given), and again on
// download #8 of the day, when it shows the unlock screen instead.
export default function EmailGate(props: { open: boolean; source: string; onDone: () => void; onClose: () => void }) {
  const [limit, setLimit] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!props.open) return;
    if (hasEmail() && atDailyLimit()) {
      setLimit(true);
      trackEvent('daily_limit_shown', { source: props.source });
      // A Storybook Club member who isn't recognised yet on this page load goes straight through.
      fetchMember().then(() => { if (!atDailyLimit()) { setLimit(false); props.onDone(); } });
    } else { setLimit(false); trackEvent('email_gate_shown', { source: props.source }); }
  }, [props.open]);

  useEffect(() => {
    if (props.open) setTimeout(() => input.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && props.open) props.onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [props.open]);

  if (!props.open) return null;
  const close = () => { trackEvent(limit ? 'daily_limit_closed' : 'email_gate_closed', { source: props.source }); props.onClose(); };

  async function submit(e: Event) {
    e.preventDefault();
    setError('');
    setSending(true);
    const r = await subscribe(email, props.source);
    setSending(false);
    if (r === 'invalid') { trackEvent('email_gate_invalid', { source: props.source }); setError('That email doesn’t look quite right. Mind checking it?'); return; }
    trackEvent('email_gate_done', { source: props.source });
    // If the email service is down, don't block a parent from printing.
    markEmailOk(email);
    if (atDailyLimit()) { setLimit(true); trackEvent('daily_limit_shown', { source: props.source }); return; }
    props.onDone();
  }

  if (limit) {
    return (
      <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1e2a44]/45 p-4" role="dialog" aria-modal="true" aria-labelledby="gate-title" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <DownloadLimit source={props.source} onDone={() => { setLimit(false); props.onDone(); }} onClose={close} />
      </div>
    );
  }

  return (
    <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1e2a44]/45 p-4" role="dialog" aria-modal="true" aria-labelledby="gate-title" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <form onSubmit={submit} class="relative w-full max-w-md rounded-2xl bg-white p-6 sm:p-7 shadow-xl">
        <div class="header-rule absolute inset-x-0 top-0 rounded-t-2xl" aria-hidden="true"></div>
        <p class="mt-1 inline-flex items-center gap-1.5 rounded bg-[#eaf6ef] px-2 py-0.5 text-[13px] font-bold text-[#1f7a50]">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="m3 7.4 2.6 2.6L11 4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
          Your sheet is ready
        </p>
        <h2 id="gate-title" class="mt-3 text-[1.45rem] font-bold leading-tight text-ink">Get your free printable</h2>
        <ul class="mt-3 grid gap-1.5 text-[15px] text-ink">
          <li class="flex gap-2"><span aria-hidden="true" class="font-bold text-[#1f7a50]">✓</span>Add your email once on this device, no password</li>
          <li class="flex gap-2"><span aria-hidden="true" class="font-bold text-[#1f7a50]">✓</span>Print up to {DAILY_FREE} free printables a day</li>
          <li class="flex gap-2"><span aria-hidden="true" class="font-bold text-[#1f7a50]">✓</span>A new printable now and then, plus the occasional member offer</li>
        </ul>
        <label class="block mt-5">
          <span class="block text-[15px] font-bold mb-2">Your email</span>
          <input
            ref={input}
            id="gate-email"
            name="email"
            spellcheck={false}
            type="email"
            required
            autoComplete="email"
            value={email}
            onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
            class="w-full rounded-lg border border-hairline px-4 py-3 text-lg focus:border-rule focus:outline-none"
            placeholder="you@example.com"
          />
        </label>
        {error && <p class="mt-2 text-[14px] text-[#b4232c]" role="alert">{error}</p>}
        <button type="submit" disabled={sending} class="btn-pencil mt-5 w-full px-5 py-3.5 text-lg disabled:opacity-60">
          {sending ? 'One moment…' : 'Download my free printable'}
        </button>
        <p class="mt-3 text-[13px] text-muted">We'll email you about new printables and membership. Unsubscribe anytime. We never ask for your child's information.</p>
        <p class="mt-3 text-[13px] text-muted">Already a member? <a href="/account/" class="underline underline-offset-2">Sign in</a></p>
        <button type="button" onClick={close} class="mt-2 text-[14px] text-muted underline underline-offset-2">Cancel</button>
      </form>
    </div>
  );
}
