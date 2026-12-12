import { useEffect, useState } from 'preact/hooks';
import SquarePayForm from './SquarePayForm';
import { useMember } from '../lib/member';
import { trackEvent } from '../lib/track';
import { COLORING_BOOKS, ownedBookToken, saveBookToken } from '../lib/coloringBook';
import { PAPER, cleanName, type Paper } from '../lib/sheet';
import { SITE } from '../config';

// Buy box for a coloring book ($5, one time) and, once bought, the download: a cover with the child's name in bubble
// letters plus every page of the book in one PDF. The name is drawn in this browser and never sent anywhere.
// Buying also unlocks "Color on screen" for the book's pages on this device; the emailed link unlocks other devices.

type P = { bookId: string; pages: { src: string; title: string }[] };

const okEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

export default function ColoringBookShop({ bookId, pages }: P) {
  const book = COLORING_BOOKS[bookId];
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
  const [busy, setBusy] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const n = pages.length;

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('t');
    if (t) {
      fetch(`/api/coloring-book/check/?t=${encodeURIComponent(t)}`)
        .then((r) => r.json().catch(() => ({})))
        .then((r) => {
          if (r?.ok && r.bookId === bookId) { saveBookToken(t); setOwned(true); trackEvent('coloring_book_link_open', { book: bookId }); }
          else setLinkMsg('That link didn’t work. Use the newest email from us, or write to hello@tracelings.com and we’ll send a fresh one.');
        })
        .catch(() => setLinkMsg('We couldn’t check that link just now. Refresh the page to try again.'))
        .finally(() => { history.replaceState(null, '', location.pathname); setChecked(true); });
    } else {
      setOwned(Boolean(ownedBookToken(bookId)));
      setChecked(true);
    }
  }, [bookId]);

  const has = owned || member.member;

  async function pay(sourceId: string, verificationToken?: string) {
    const r = await fetch('/api/coloring-book/pay/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bookId, email: email.trim(), sourceId, verificationToken }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j?.token) return { ok: false as const, message: j?.message, code: j?.code };
    saveBookToken(j.token);
    try { localStorage.setItem('tl-checkout-email', email.trim().toLowerCase()); } catch { /* ignore */ }
    trackEvent('coloring_book_paid', { book: bookId });
    setPaying(false);
    setOwned(true);
    return { ok: true as const };
  }

  async function download() {
    setBusy(0); setError(false); setDone(false);
    try {
      const [{ PDFDocument }, { loadFont }, { buildColoringPage }, { pagesToPdf }] = await Promise.all([
        import('@cantoo/pdf-lib'), import('../lib/fontshape'), import('../lib/coloring'), import('../lib/render'),
      ]);
      const font = await loadFont('bubble');
      const kid = cleanName(name, 14);
      const cover = buildColoringPage(font, { name: kid ? `${kid}'s Christmas` : 'Merry Christmas', theme: 'stars', paper, credit: false, caps: false });
      const doc = await PDFDocument.load(await pagesToPdf([cover], book.title));
      doc.setTitle(kid ? `${kid}'s ${book.title}` : book.title);
      doc.setCreator(SITE.name);
      const { w, h } = PAPER[paper];
      const m = 30;
      for (let i = 0; i < n; i++) {
        setBusy(i + 1);
        const bytes = await fetch(pages[i].src).then((r) => { if (!r.ok) throw new Error('fetch'); return r.arrayBuffer(); });
        const img = await doc.embedPng(bytes);
        const page = doc.addPage([w, h]);
        const scale = Math.min((w - 2 * m) / img.width, (h - 2 * m) / img.height);
        const iw = img.width * scale, ih = img.height * scale;
        page.drawImage(img, { x: (w - iw) / 2, y: (h - ih) / 2, width: iw, height: ih });
      }
      const out = await doc.save();
      const url = URL.createObjectURL(new Blob([out as BlobPart], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = `christmas-coloring-book-${n + 1}-pages.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      trackEvent('coloring_book_download', { book: bookId, pages: n + 1 });
      setDone(true);
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  if (!checked || !member.loaded) {
    return <div class="rounded-[20px] bg-sheet p-6 shadow-frame min-h-[260px]" aria-busy="true"><p class="text-muted">Loading…</p></div>;
  }

  if (has) {
    return (
      <div class="rounded-[20px] bg-sheet p-5 sm:p-6 shadow-frame">
        <p class="text-[1.125rem] font-bold text-ink">{owned ? 'Your Christmas coloring book is ready' : 'Included with your membership'}</p>
        <p class="mt-1 text-[15px] leading-snug text-muted">Type a name for the cover, then download all {n + 1} pages as one PDF. You can make one for each child.</p>
        <label class="mt-4 block">
          <span class="block text-[14px] font-bold text-ink mb-1">Name on the cover</span>
          <input type="text" value={name} maxLength={14} onInput={(e) => setName((e.target as HTMLInputElement).value)} autoComplete="off" placeholder="Emma"
            class="w-full rounded-[10px] border border-field-edge bg-sheet px-4 py-3 text-[1.3rem] text-ink shadow-field focus:border-rule focus:outline-none" />
        </label>
        <p class="mt-1 text-[13px] text-quiet">Leave it empty for a “Merry Christmas” cover. The name stays on this device.</p>
        <div class="mt-4 flex gap-2" role="radiogroup" aria-label="Paper size">
          {(['letter', 'a4'] as Paper[]).map((p) => (
            <button type="button" role="radio" aria-checked={paper === p} onClick={() => setPaper(p)}
              class={`rounded-full border px-3 py-1.5 text-[14px] font-bold ${paper === p ? 'border-ink bg-sheet text-ink' : 'border-hairline bg-paper text-muted'}`}>{p === 'letter' ? 'US Letter' : 'A4'}</button>
          ))}
        </div>
        <button type="button" onClick={download} disabled={busy !== null} class="btn-pencil mt-5 w-full px-5 py-3.5 text-[17px] disabled:opacity-60" data-cta="coloring-book-download">
          {busy !== null ? `Adding page ${Math.max(1, busy)} of ${n}…` : `Download the book (${n + 1} pages)`}
        </button>
        {done && <p class="mt-3 text-[14px] text-leaf" role="status">Downloaded. Print at 100% size for full pages.</p>}
        {error && <p class="mt-3 text-[14px] text-alert" role="alert">The download didn’t work. Refresh the page and try again.</p>}
        <p class="mt-5 border-t border-hairline pt-4 text-[15px] leading-snug text-body-ink">
          <strong>Coloring on the iPad:</strong> tap any page below, then “Color on screen”. {owned ? 'On another tablet, open the link in your receipt email and the pages work there too.' : ''}
        </p>
      </div>
    );
  }

  return (
    <div class="rounded-[20px] bg-sheet p-5 sm:p-6 shadow-frame">
      <p class="flex items-baseline justify-between gap-3">
        <span class="text-[1.125rem] font-bold text-ink">{book.title}</span>
        <span class="text-[1.6rem] font-bold text-ink">${(book.cents / 100).toFixed(0)}</span>
      </p>
      <ul class="mt-3 space-y-1.5 text-[15px] leading-snug text-body-ink">
        <li>{n} Christmas and winter pages plus a cover with your child’s name, in one PDF</li>
        <li>Color every page on an iPad, tablet or phone with a finger or stylus</li>
        <li>Print it as many times as you like, for every child in the house</li>
      </ul>
      {linkMsg && <p class="mt-3 text-[14px] text-alert" role="alert">{linkMsg}</p>}
      {!paying ? (
        <div class="mt-5 space-y-3">
          <label class="block">
            <span class="block text-[14px] mb-1 text-ink">Your email (for the receipt and a link to open the book on other devices)</span>
            <input type="email" value={email} onInput={(e) => { setEmail((e.target as HTMLInputElement).value); setEmailErr(false); }} autoComplete="email" placeholder="you@example.com"
              class="w-full rounded-[10px] border border-field-edge bg-sheet px-4 py-3 text-lg text-ink shadow-field focus:border-rule focus:outline-none" />
          </label>
          {emailErr && <p class="text-[14px] text-alert" role="alert">That email doesn’t look quite right.</p>}
          <button type="button" onClick={() => { if (!okEmail(email)) return setEmailErr(true); setPaying(true); setPayMsg(''); trackEvent('coloring_book_pay_open', { book: bookId }); }}
            class="btn-pencil w-full px-5 py-3.5 text-lg" data-cta="coloring-book-buy">Buy the coloring book for $5</button>
          <p class="text-[13px] text-quiet">One-time payment. Card, Apple Pay or Google Pay through Square. Nothing renews.</p>
          {payMsg && <p class="text-[14px] text-alert" role="alert">{payMsg}</p>}
        </div>
      ) : (
        <div class="mt-5">
          <SquarePayForm key={bookId} cents={book.cents} label={`Tracelings ${book.title}`} intent="CHARGE" wallets squarePage={false} buttonText="Pay {total} and download"
            note={`One-time purchase. Receipt and download link go to ${email.trim()}.`} source="coloring-book"
            onToken={pay} onFallback={() => { setPaying(false); setPayMsg('The card form could not load. Please try again in a minute, or email hello@tracelings.com.'); }} onClose={() => setPaying(false)} />
        </div>
      )}
      <p class="mt-5 border-t border-hairline pt-4 text-[14px] leading-snug text-muted">
        Members of <a href="/membership/" class="text-link underline underline-offset-2">Tracelings at Home</a> already have this book. <a href="/account/" class="text-link underline underline-offset-2">Sign in</a> to download it.
      </p>
    </div>
  );
}
