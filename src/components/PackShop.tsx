import { useEffect, useState } from 'preact/hooks';
import SquarePayForm from './SquarePayForm';
import { useMember } from '../lib/member';
import { trackEvent } from '../lib/track';
import { PACKS, ownedPackToken, packPrice, savePackToken } from '../lib/pack';
import { nameNote, type Paper } from '../lib/sheet';

// Buy box for a worksheet pack (one time) and, once bought, the download: every page in one PDF with the child's name
// on each sheet. The name is drawn in this browser and never sent anywhere. The emailed link opens it on other devices.

const okEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
const field = 'w-full rounded-[10px] border border-field-edge bg-sheet px-4 py-3 text-lg text-ink shadow-field focus:border-rule focus:outline-none';

export default function PackShop({ packId }: { packId: string }) {
  const pack = PACKS[packId];
  const price = packPrice(pack);
  const member = useMember();
  const [owned, setOwned] = useState(false);
  const [checked, setChecked] = useState(false);
  const [linkMsg, setLinkMsg] = useState('');
  const [email, setEmail] = useState('');
  const [emailErr, setEmailErr] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payMsg, setPayMsg] = useState('');
  const [name, setName] = useState('');
  const [paper, setPaper] = useState<Paper>('letter');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('t');
    if (!t) { setOwned(Boolean(ownedPackToken(packId))); setChecked(true); return; }
    fetch(`/api/pack/check/?t=${encodeURIComponent(t)}`)
      .then((r) => r.json().catch(() => ({})))
      .then((r) => {
        if (r?.ok && r.packId === packId) { savePackToken(t); setOwned(true); trackEvent('pack_link_open', { pack: packId }); history.replaceState(null, '', location.pathname); }
        else if (r?.error === 'unavailable') setLinkMsg('We couldn’t check that link just now. Refresh the page to try again.');
        else setLinkMsg('That link didn’t work. Use the newest email from us, or write to hello@tracelings.com and we’ll send a fresh one.');
      })
      .catch(() => setLinkMsg('We couldn’t check that link just now. Refresh the page to try again.'))
      .finally(() => setChecked(true));
  }, [packId]);

  async function pay(sourceId: string, verificationToken?: string) {
    const r = await fetch('/api/pack/pay/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ packId, email: email.trim(), sourceId, verificationToken }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j?.token) return { ok: false as const, message: j?.message, code: j?.code };
    savePackToken(j.token);
    trackEvent('pack_paid', { pack: packId });
    setPaying(false);
    setOwned(true);
    return { ok: true as const };
  }

  async function download() {
    setBusy(true); setError(false); setDone(false);
    try {
      const [{ buildKinderPack, PACK_THEMES }, { loadFont }, { loadThemeIcons }, { pagesToPdf }] = await Promise.all([
        import('../lib/kinderPack'), import('../lib/fontshape'), import('../lib/program/themes'), import('../lib/render'),
      ]);
      const [bubble] = await Promise.all([loadFont('bubble'), loadThemeIcons(PACK_THEMES)]);
      const { pages } = buildKinderPack({ name, paper, bubble });
      const out = await pagesToPdf(pages, pack.title);
      const url = URL.createObjectURL(new Blob([out as BlobPart], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = `kindergarten-reading-and-math-pack-${paper}.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      trackEvent('pack_download', { pack: packId, paper });
      setDone(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (!checked || !member.loaded) {
    return <div class="rounded-[20px] bg-sheet p-6 shadow-frame min-h-[320px]" aria-busy="true"><p class="text-muted">Loading…</p></div>;
  }

  if (owned || member.member) {
    const note = nameNote(name);
    return (
      <div class="rounded-[20px] bg-sheet p-5 sm:p-6 shadow-frame">
        <p class="text-[1.125rem] font-bold text-ink">{owned ? 'Your pack is ready' : 'Included with your membership'}</p>
        <p class="mt-1 text-[15px] leading-snug text-muted">Type a name, then download all {pack.pages[paper]} pages as one PDF. You can make one for each child.</p>
        <label class="mt-4 block">
          <span class="block text-[14px] font-bold text-ink mb-1">Name on the pages</span>
          <input type="text" value={name} maxLength={24} onInput={(e) => { setName((e.target as HTMLInputElement).value); setDone(false); }} autoComplete="off" placeholder="Emma" class={field} />
        </label>
        <p class="mt-1 text-[13px] text-quiet">{note ?? 'Leave it empty to write names by hand. The name stays on this device.'}</p>
        <div class="mt-4 flex gap-2" role="radiogroup" aria-label="Paper size">
          {(['letter', 'a4'] as Paper[]).map((p) => (
            <button type="button" role="radio" aria-checked={paper === p} onClick={() => { setPaper(p); setDone(false); }}
              class={`min-h-[44px] rounded-full border px-4 text-[14px] font-bold ${paper === p ? 'border-ink bg-sheet text-ink' : 'border-hairline bg-paper text-muted'}`}>{p === 'letter' ? 'US Letter' : 'A4'}</button>
          ))}
        </div>
        <button type="button" onClick={download} disabled={busy} class="btn-pencil mt-5 w-full px-5 py-3.5 text-[17px] disabled:opacity-60" data-cta="pack-download">
          {busy ? 'Making your PDF…' : `Download the pack (${pack.pages[paper]} pages)`}
        </button>
        {done && <p class="mt-3 text-[14px] text-leaf" role="status">Downloaded. Page 2 lists what is where, so you can print a few pages at a time.</p>}
        {error && <p class="mt-3 text-[14px] text-alert" role="alert">The download didn’t work. Refresh the page and try again.</p>}
        {owned && <p class="mt-5 border-t border-hairline pt-4 text-[14px] leading-snug text-muted">On another computer or phone, open the link in your email from us to download it there.</p>}
      </div>
    );
  }

  return (
    <div class="rounded-[20px] bg-sheet p-5 sm:p-6 shadow-frame">
      <p class="flex items-baseline justify-between gap-3">
        <span class="text-[1.125rem] font-bold leading-snug text-ink">{pack.title}</span>
        <span class="text-[1.6rem] font-bold text-ink">{price}</span>
      </p>
      <p class="mt-1 text-[15px] leading-snug text-muted">{pack.pages.letter} pages in one PDF. Pay once and keep it.</p>
      {linkMsg && <p class="mt-3 text-[14px] text-alert" role="alert">{linkMsg}</p>}
      {!paying ? (
        <div class="mt-4 space-y-3">
          <label class="block">
            <span class="block text-[14px] mb-1 text-ink">Your email (for the receipt and your download link)</span>
            <input type="email" value={email} onInput={(e) => { setEmail((e.target as HTMLInputElement).value); setEmailErr(false); }} autoComplete="email" placeholder="you@example.com" class={field} />
          </label>
          {emailErr && <p class="text-[14px] text-alert" role="alert">That email doesn’t look quite right.</p>}
          <button type="button" onClick={() => { if (!okEmail(email)) return setEmailErr(true); setPaying(true); setPayMsg(''); trackEvent('pack_pay_open', { pack: packId }); }}
            class="btn-pencil w-full px-5 py-3.5 text-lg" data-cta="pack-buy">Buy the pack for {price}</button>
          <p class="text-[13px] text-quiet">One-time payment. Card, Apple Pay or Google Pay through Square. Nothing renews.</p>
          {payMsg && <p class="text-[14px] text-alert" role="alert">{payMsg}</p>}
        </div>
      ) : (
        <div class="mt-5">
          <SquarePayForm key={packId} cents={pack.cents} label={`Tracelings ${pack.title}`} intent="CHARGE" wallets squarePage={false} buttonText="Pay {total} and download"
            note={`One-time purchase. Receipt and download link go to ${email.trim()}.`} source="worksheet-pack"
            onToken={pay} onFallback={() => { setPaying(false); setPayMsg('The card form could not load. Please try again in a minute, or email hello@tracelings.com.'); }} onClose={() => setPaying(false)} />
        </div>
      )}
      <p class="mt-5 border-t border-hairline pt-4 text-[14px] leading-snug text-muted">
        Members of <a href="/membership/" class="text-link underline underline-offset-2">Tracelings at Home</a> already have this pack. <a href="/account/" class="text-link underline underline-offset-2">Sign in</a> to download it.
      </p>
    </div>
  );
}
