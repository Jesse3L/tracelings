import { useEffect, useState } from 'preact/hooks';
import { fetchMember, type MemberState } from '../lib/member';
import ProgramDashboard from './ProgramDashboard';
import { clearLocalProgram } from '../lib/program/local';

const fmt = (d?: string | null) => {
  if (!d) return '';
  const t = new Date(`${d.slice(0, 10)}T12:00:00`);
  return isNaN(t.getTime()) ? d : t.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
};

const linkCls = 'text-[#2f5fc4] underline underline-offset-2';

export default function AccountPanel() {
  const [m, setM] = useState<MemberState | null>(null);
  const [welcome, setWelcome] = useState(false);
  const [confirmClub, setConfirmClub] = useState(false);
  const [email, setEmail] = useState('');
  const [last4, setLast4] = useState('');
  const [askLast4, setAskLast4] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [forgetNames, setForgetNames] = useState(true);
  const [linkSent, setLinkSent] = useState(false);
  const [payUrl, setPayUrl] = useState<string | null>(null);

  async function refresh() {
    const s = await fetchMember(true);
    setM(s);
    return s;
  }

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const isWelcome = params.has('welcome');
    setWelcome(isWelcome);
    const token = params.get('signin');
    if (token) {
      // Emailed sign-in link: take the token out of the address bar, then spend it.
      params.delete('signin');
      try { history.replaceState(null, '', location.pathname + (params.toString() ? `?${params}` : '') + location.hash); } catch { /* ignore */ }
      setBusy(true);
      post('/api/member/link/', { token }).then(async (r) => {
        setBusy(false);
        if (r.ok) { await refresh(); setMsg({ kind: 'ok', text: 'You’re signed in. Welcome back!' }); return; }
        setMsg({ kind: 'error', text: r.error === 'expired' || r.error === 'used'
          ? 'That sign-in link has expired or was already used. Enter your email below and we’ll send a fresh one.'
          : r.error === 'not_found' ? 'We couldn’t find an active membership for that email.'
          : 'That sign-in link didn’t work. Enter your email below and we’ll send a fresh one.' });
        await refresh();
      });
      return;
    }
    let saved = '';
    try { saved = localStorage.getItem('tl-checkout-email') ?? ''; } catch { /* storage unavailable */ }
    if (saved) setEmail(saved);
    refresh().then((s) => {
      // Right after checkout, sign straight in. Square can take a few seconds to create the subscription, so retry briefly.
      if (isWelcome && saved && !s.member && s.available) autoSignIn(saved, 0);
    });
  }, []);

  async function autoSignIn(addr: string, tries: number) {
    setBusy(true);
    const r = await post('/api/member/signin/', { email: addr });
    if (r.ok) { await refresh(); setBusy(false); return; }
    if ((r.error === 'not_found' || r.checkout === 'not_ready') && tries < 5) { setTimeout(() => autoSignIn(addr, tries + 1), 3000); return; }
    setBusy(false);
    if (r.error === 'need_last4') setAskLast4(true);
  }

  async function post(url: string, body: unknown): Promise<{ ok: boolean; error?: string; checkout?: string; cancelsOn?: string | null; payUrl?: string | null }> {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await r.json().catch(() => ({}));
      return { ok: r.ok, ...data };
    } catch {
      return { ok: false, error: 'network' };
    }
  }

  async function signIn(e: Event) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (!askLast4) {
      // Default: email a one-time sign-in link.
      const l = await post('/api/member/email-link/', { email });
      setBusy(false);
      if (l.ok) { setLinkSent(true); return; }
      if (l.error === 'past_due') {
        setMsg({ kind: 'error', text: 'Your membership is paused because the last renewal payment didn’t go through. Pay it and everything switches right back on.' });
        if (l.payUrl) setPayUrl(l.payUrl);
        return;
      }
      const lt: Record<string, string> = {
        invalid_email: 'That email doesn’t look quite right.',
        not_found: 'We couldn’t find an active membership for that email. Use the email you entered at checkout.',
        too_many_attempts: 'We just sent a few links. Please check your inbox (and spam), or wait 15 minutes and try again.',
      };
      setMsg({ kind: 'error', text: lt[l.error ?? ''] ?? 'We couldn’t send the email just now. Try again, or sign in with your card digits below.' });
      return;
    }
    const r = await post('/api/member/signin/', { email, last4 });
    setBusy(false);
    if (r.ok) { await refresh(); return; }
    const text: Record<string, string> = {
      invalid_email: 'That email doesn’t look quite right.',
      not_found: 'We couldn’t find an active membership for that email. Use the email you entered at checkout.',
      no_match: 'Those digits don’t match the card on file. Check the last 4 digits of the card you paid with.',
      too_many_attempts: 'Too many tries. Please wait 15 minutes and try again.',
    };
    if (r.error === 'need_last4') { setAskLast4(true); setMsg({ kind: 'ok', text: 'Almost there. Enter the last 4 digits of the card you paid with.' }); return; }
    setMsg({ kind: 'error', text: text[r.error ?? ''] ?? 'Sign-in didn’t work just now. Please try again in a minute.' });
  }

  async function cancelClub() {
    setBusy(true);
    setMsg(null);
    const r = await post('/api/member/cancel/', { which: 'club' });
    setBusy(false);
    setConfirmClub(false);
    if (r.ok) { await refresh(); setMsg({ kind: 'ok', text: 'Your Storybook Club membership is canceled. You won’t be charged again, and free storybooks stay on until the end of the month you paid for.' }); }
    else setMsg({ kind: 'error', text: 'We couldn’t cancel just now. Please try again, or email hello@tracelings.com and we’ll do it for you.' });
  }

  async function cancel() {
    setBusy(true);
    setMsg(null);
    const r = await post('/api/member/cancel/', {});
    setBusy(false);
    setConfirmCancel(false);
    if (r.ok) { await refresh(); setMsg({ kind: 'ok', text: 'Your membership is canceled. You won’t be charged again, and member printing stays on until the end of the period you paid for.' }); }
    else setMsg({ kind: 'error', text: `We couldn’t cancel just now. Please try again, or email hello@tracelings.com and we’ll do it for you.` });
  }

  async function signOut() {
    setBusy(true);
    const r = await post('/api/member/signout/', {});
    // Kids' names only ever live in this browser. Unless the parent unticks the box, they go with the sign-out.
    if (r.ok && forgetNames) clearLocalProgram();
    setBusy(false);
    await refresh();
    if (r.ok) setMsg({ kind: 'ok', text: forgetNames ? 'Signed out. Your kids’ names were removed from this device.' : 'Signed out. Your kids’ names are still saved on this device.' });
    else setMsg({ kind: 'error', text: 'Sign-out didn’t go through. Please try again.' });
  }

  if (!m) return <div class="rounded-xl border border-hairline bg-white p-6 text-muted">Loading your account…</div>;

  const pastDueBanner = m.pastDue ? (
    <div class="rounded-xl border border-[#f0b8b8] bg-[#fff4f4] p-5" role="alert">
      <p class="font-bold text-lg text-ink">{m.pastDue.locked ? 'Your membership is paused' : 'Your last payment didn’t go through'}</p>
      <p class="mt-1 text-muted">{m.pastDue.locked
        ? 'Your latest renewal is still unpaid, so member access is paused. Pay it and everything switches right back on, with your kids’ plans just where you left them.'
        : `Your card was declined for this renewal. Everything stays on until ${fmt(m.pastDue.lockOn)}, so there’s time to fix it.`}</p>
      {m.pastDue.payUrl
        ? <a href={m.pastDue.payUrl} target="_blank" rel="noopener" class="btn-pencil mt-3 inline-block px-5 py-3 text-lg">Pay securely with Square</a>
        : <p class="mt-2 text-muted">Email <a href="mailto:hello@tracelings.com" class={linkCls}>hello@tracelings.com</a> and we’ll send a payment link.</p>}
    </div>
  ) : null;

  const clubCard = m.club ? (
    <div class="rounded-xl border border-hairline bg-white p-6 text-[15px]">
      <h2 class="text-xl font-bold">Storybook Club</h2>
      <dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt class="text-muted">Plan</dt><dd class="text-ink font-bold">$9.99 a month</dd>
        {m.club.paidThrough && !m.club.cancelsOn && <><dt class="text-muted">Renews</dt><dd class="text-ink">{fmt(m.club.paidThrough)}</dd></>}
        {m.club.cancelsOn && <><dt class="text-muted">Ends</dt><dd class="text-ink">{fmt(m.club.cancelsOn)} (canceled, no further charges)</dd></>}
      </dl>
      <p class="mt-3 text-muted">Every storybook is free for you, in all 13 themes, with new stories each month. Type any name and print one for every child.</p>
      <a href="/personalized-storybook/" class="btn-pencil mt-4 inline-block px-5 py-3 text-lg">Pick a storybook</a>
      {!m.club.cancelsOn && (confirmClub ? (
        <div class="mt-4 rounded-lg bg-[#fff4f4] p-4">
          <p class="text-ink">Cancel the Storybook Club? Free storybooks stay on until {m.club.paidThrough ? fmt(m.club.paidThrough) : 'the end of the month you paid for'}, and you won’t be charged again.</p>
          <div class="mt-3 flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={cancelClub} class="rounded-lg border border-[#b4232c] px-4 py-2 font-bold text-[#b4232c] disabled:opacity-60">{busy ? 'Canceling…' : 'Yes, cancel'}</button>
            <button type="button" onClick={() => setConfirmClub(false)} class="rounded-lg border border-hairline px-4 py-2 font-bold text-ink">Keep the club</button>
          </div>
        </div>
      ) : (
        <p class="mt-4"><button type="button" onClick={() => setConfirmClub(true)} class="text-[#b4232c] underline underline-offset-2">Cancel the Storybook Club</button></p>
      ))}
    </div>
  ) : null;

  if (!m.available) {
    return (
      <div class="rounded-xl border border-hairline bg-white p-6">
        <p class="font-bold text-lg text-ink">Membership hasn’t opened yet.</p>
        <p class="mt-2 text-muted leading-relaxed">Join the waitlist on the <a href="/membership/" class={linkCls}>membership page</a> and we’ll email you when it does.</p>
      </div>
    );
  }

  if (m.member) {
    // Older Family, Classroom and Founding plans get the whole program too; their extras sit in a small note.
    const legacy = Boolean(m.plan && !m.plan.startsWith('program-'));
    return (
      <div class="grid gap-5">
        {welcome && (
          <div class="rounded-xl border border-[#9fd3b8] bg-[#eef8f2] p-5" role="status">
            <p class="font-bold text-lg text-ink">Welcome to Tracelings at Home, Personalized!</p>
            <p class="mt-1 text-muted">Member printing is on in this browser. Pick a child below and print this week’s pack, or add a child with the placement check.</p>
          </div>
        )}
        {pastDueBanner}
        <ProgramDashboard />
        <div class="rounded-xl border border-hairline bg-white p-6">
          <h2 class="text-xl font-bold">Your membership</h2>
          <dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
            <dt class="text-muted">Plan</dt><dd class="text-ink font-bold">{legacy ? 'Tracelings at Home, Personalized' : m.planLabel}</dd>
            <dt class="text-muted">Email</dt><dd class="text-ink">{m.email}</dd>
            {m.paidThrough && !m.cancelsOn && !m.pastDue && <><dt class="text-muted">Renews</dt><dd class="text-ink">{fmt(m.paidThrough)}</dd></>}
            {m.cancelsOn && <><dt class="text-muted">Ends</dt><dd class="text-ink">{fmt(m.cancelsOn)} (canceled, no further charges)</dd></>}
            <dt class="text-muted">Kids in the program</dt><dd class="text-ink">Up to {m.maxChildren ?? 4}</dd>
          </dl>
          <h3 class="mt-6 font-bold">What’s included</h3>
          <ul class="mt-2 list-disc pl-5 text-[15px] text-muted space-y-1">
            <li>A personalized plan for each child, with weekly packs themed on what they love</li>
            <li>A new story starring your child each week, plus word problems and a parent note</li>
            <li>The weekly check-in and a printable progress report</li>
            <li>A potty sticker chart in each Pre-K child’s own theme, with their name</li>
            <li>No footer line on any printable, and no email prompts on downloads</li>
            {!legacy && <li>A saved list of names that works in <a href="/name-tracing/" class={linkCls}>name tracing</a>, <a href="/cursive/" class={linkCls}>cursive</a> and <a href="/name-coloring-pages/" class={linkCls}>name coloring pages</a></li>}
          </ul>
          {legacy && (
            <div class="mt-5 rounded-lg bg-[#f6f8fc] p-4 text-[14px]">
              <p class="font-bold text-ink">Your old plan also includes</p>
              <p class="mt-1 text-muted">Your {(m.planLabel ?? '').split(',')[0]} plan came with a saved list of up to {m.maxNames} names for <a href="/name-tracing/" class={linkCls}>name tracing</a>, <a href="/cursive/" class={linkCls}>cursive</a> and <a href="/name-coloring-pages/" class={linkCls}>name coloring pages</a>{(m.maxNames ?? 0) > 8 ? <>, and <a href="/class-pack/" class={linkCls}>class packs</a> for your class</> : null}. You keep all of it.</p>
            </div>
          )}
        </div>

        {clubCard}
        {msg && <p class={`text-[14px] ${msg.kind === 'error' ? 'text-[#b4232c]' : 'text-[#1f7a50]'}`} role={msg.kind === 'error' ? 'alert' : 'status'}>{msg.text}</p>}

        <div class="rounded-xl border border-hairline bg-white p-6 text-[15px]">
          <h2 class="text-lg font-bold">Billing</h2>
          <p class="mt-2 text-muted">Payments go through Square. Need a receipt or a card change? Email <a href={`mailto:hello@tracelings.com`} class={linkCls}>hello@tracelings.com</a>.</p>
          {!m.cancelsOn && (
            confirmCancel ? (
              <div class="mt-4 rounded-lg bg-[#fff4f4] p-4">
                <p class="text-ink">Cancel your membership? You keep member printing until {m.paidThrough ? fmt(m.paidThrough) : 'the end of the period you paid for'}, and you won’t be charged again.</p>
                <div class="mt-3 flex flex-wrap gap-3">
                  <button type="button" disabled={busy} onClick={cancel} class="rounded-lg border border-[#b4232c] px-4 py-2 font-bold text-[#b4232c] disabled:opacity-60">{busy ? 'Canceling…' : 'Yes, cancel'}</button>
                  <button type="button" onClick={() => setConfirmCancel(false)} class="rounded-lg border border-hairline px-4 py-2 font-bold text-ink">Keep membership</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmCancel(true)} class="mt-4 text-[#b4232c] underline underline-offset-2">Cancel membership</button>
            )
          )}
          <div class="mt-5 border-t border-hairline pt-4">
            <label class="flex items-start gap-2 cursor-pointer text-[14px] text-ink">
              <input id="signout-forget" type="checkbox" class="mt-1 size-4 accent-[#5b86d9]" checked={forgetNames} onChange={(e) => setForgetNames((e.target as HTMLInputElement).checked)} />
              <span>Also remove kids’ names from this device<span class="block text-[13px] text-muted">Names are only saved in this browser. Untick this on your own device to keep them.</span></span>
            </label>
            <p class="mt-3"><button type="button" disabled={busy} onClick={signOut} class={linkCls}>Sign out of this browser</button></p>
          </div>
        </div>
      </div>
    );
  }

  if (m.club) {
    return (
      <div class="grid gap-5">
        {clubCard}
        {msg && <p class={`text-[14px] ${msg.kind === 'error' ? 'text-[#b4232c]' : 'text-[#1f7a50]'}`} role={msg.kind === 'error' ? 'alert' : 'status'}>{msg.text}</p>}
        <div class="rounded-xl border border-hairline bg-white p-6 text-[15px]">
          <p class="text-muted">Want a full homeschool plan built around your child too? <a href="/membership/" class={linkCls}>See Tracelings at Home</a>. Need a receipt or a card change? Email <a href="mailto:hello@tracelings.com" class={linkCls}>hello@tracelings.com</a>.</p>
          <p class="mt-3"><button type="button" disabled={busy} onClick={signOut} class={linkCls}>Sign out of this browser</button></p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={signIn} class="rounded-xl border border-hairline bg-white p-6">
      {welcome && busy ? (
        <p class="mb-4 text-[#1f7a50]" role="status">Thanks for joining! Setting up your membership…</p>
      ) : welcome ? (
        <p class="mb-4 text-ink">Thanks for joining! Sign in once below to switch on member printing in this browser.</p>
      ) : null}
      {m.pastDue?.locked ? <div class="mb-4">{pastDueBanner}</div>
        : m.lapsed && <p class="mb-4 text-[14px] text-[#b4232c]">Your membership has ended. <a href="/membership/" class={linkCls}>Rejoin anytime</a>.</p>}
      <h2 class="text-xl font-bold">Member sign in</h2>
      <p class="mt-1 text-[15px] text-muted">No password. {askLast4 ? 'Enter your email and the last 4 digits of the card you paid with.' : 'We’ll email you a one-time sign-in link.'}</p>
      <label class="block mt-4">
        <span class="block text-[15px] font-bold mb-2">Email you used at checkout</span>
        <input id="signin-email" type="email" required autoComplete="email" value={email}
          onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
          class="w-full rounded-lg border border-hairline px-4 py-3 text-lg focus:border-rule focus:outline-none" placeholder="you@example.com" />
      </label>
      {askLast4 && (
        <label class="block mt-4">
          <span class="block text-[15px] font-bold mb-2">Last 4 digits of the card you paid with</span>
          <input id="signin-last4" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required autoComplete="off" value={last4}
            onInput={(e) => setLast4((e.target as HTMLInputElement).value.replace(/\D/g, ''))}
            class="w-32 rounded-lg border border-hairline px-4 py-3 text-lg tracking-widest focus:border-rule focus:outline-none" placeholder="1234" />
        </label>
      )}
      {msg && <p class={`mt-3 text-[14px] ${msg.kind === 'error' ? 'text-[#b4232c]' : 'text-[#1f7a50]'}`} role={msg.kind === 'error' ? 'alert' : 'status'}>{msg.text}</p>}
      {payUrl && <a href={payUrl} target="_blank" rel="noopener" class="btn-pencil mt-3 inline-block px-5 py-3 text-lg">Pay securely with Square</a>}
      {linkSent && !askLast4 ? (
        <div class="mt-4 rounded-lg bg-[#eef8f2] p-4" role="status">
          <p class="font-bold text-ink">Check your email! 📬</p>
          <p class="mt-1 text-[15px] text-muted">We sent a sign-in link to {email}. Tap it on this device within 30 minutes. Not there? Check spam, or <button type="button" class={linkCls} onClick={() => setLinkSent(false)}>send another</button>.</p>
        </div>
      ) : (
        <button type="submit" disabled={busy} class="btn-pencil mt-5 w-full px-5 py-3.5 text-lg disabled:opacity-60">{busy ? (askLast4 ? 'Checking…' : 'Sending…') : askLast4 ? 'Sign in' : 'Email me a sign-in link'}</button>
      )}
      <p class="mt-3 text-[13px] text-muted">
        <button type="button" class={linkCls} onClick={() => { setAskLast4(!askLast4); setMsg(null); setLinkSent(false); }}>
          {askLast4 ? 'Email me a sign-in link instead' : 'Sign in with your card’s last 4 digits instead'}
        </button>
      </p>
      <p class="mt-3 text-[13px] text-muted">Not a member yet? <a href="/program/" class={linkCls}>Try week 1 free</a> or <a href="/membership/" class={linkCls}>see the program</a></p>
    </form>
  );
}
