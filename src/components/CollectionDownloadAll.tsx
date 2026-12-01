import { useState } from 'preact/hooks';
import { useMember } from '../lib/member';
import { PAPER, type Paper } from '../lib/sheet';
import { trackEvent } from '../lib/track';
import { SITE } from '../config';

// "Download all" for a coloring collection (members only): every page of the collection in one PDF, one picture per
// page, on Letter or A4, with no credit line (members never get one). Everyone else sees the button and a short note
// about the membership; single pages stay free one at a time.
export default function CollectionDownloadAll(props: { slug: string; title: string; pages: { src: string; title: string }[] }) {
  const member = useMember();
  const [paper, setPaper] = useState<Paper>('letter');
  const [busy, setBusy] = useState<number | null>(null);
  const [note, setNote] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const n = props.pages.length;

  async function save() {
    setBusy(0); setError(false); setDone(false);
    try {
      const { PDFDocument } = await import('@cantoo/pdf-lib');
      const doc = await PDFDocument.create();
      doc.setTitle(props.title);
      doc.setCreator(SITE.name);
      const { w, h } = PAPER[paper];
      const m = 30;
      for (let i = 0; i < n; i++) {
        setBusy(i + 1);
        const bytes = await fetch(props.pages[i].src).then((r) => { if (!r.ok) throw new Error('fetch'); return r.arrayBuffer(); });
        const img = await doc.embedPng(bytes);
        const page = doc.addPage([w, h]);
        const scale = Math.min((w - 2 * m) / img.width, (h - 2 * m) / img.height);
        const iw = img.width * scale, ih = img.height * scale;
        page.drawImage(img, { x: (w - iw) / 2, y: (h - ih) / 2, width: iw, height: ih });
      }
      const out = await doc.save();
      const url = URL.createObjectURL(new Blob([out], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url; a.download = `${props.slug}-all-${n}-pages.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      trackEvent('coloring_download_all', { collection: props.slug, pages: n });
      setDone(true);
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  const click = () => {
    trackEvent('coloring_download_all_click', { collection: props.slug, member: member.member ? 'yes' : 'no' });
    if (member.member) save(); else setNote(true);
  };

  return (
    <div class="rounded-2xl border-2 border-[#f2d78a] bg-[#fff4d6] p-5 sm:flex sm:items-center sm:gap-6">
      <div class="sm:flex-1">
        <p class="text-[17px] font-bold text-ink">Want the whole set? Download all {n} pages as one PDF.</p>
        <p class="mt-1 text-[14px] leading-snug text-[#2c3954]">One file to print, ready for a rainy afternoon, a party table or a long drive. Members can also color any page on screen.</p>
        {member.member && (
          <div class="mt-3 flex gap-2" role="radiogroup" aria-label="Paper size">
            {(['letter', 'a4'] as Paper[]).map((p) => (
              <button type="button" role="radio" aria-checked={paper === p} onClick={() => setPaper(p)}
                class={`rounded-full border px-3 py-1.5 text-[14px] font-bold ${paper === p ? 'border-ink bg-white text-ink' : 'border-hairline bg-white/60 text-muted'}`}>{p === 'letter' ? 'US Letter' : 'A4'}</button>
            ))}
          </div>
        )}
      </div>
      <div class="mt-4 sm:mt-0 sm:w-[260px]">
        <button type="button" onClick={click} disabled={!member.loaded || busy !== null} class="btn-pencil w-full px-5 py-3.5 text-[17px] disabled:opacity-60">
          {!member.loaded ? 'Loading…' : busy !== null ? `Adding page ${Math.max(1, busy)} of ${n}…` : member.member ? `Download all ${n} pages` : `Download all ${n} (members)`}
        </button>
      </div>
      {done && <p class="mt-3 text-[14px] text-[#1f7a50] sm:basis-full" role="status">Downloaded. Print at 100% size for full pages.</p>}
      {error && <p class="mt-3 text-[14px] text-[#b4232c] sm:basis-full" role="alert">The download didn't work. Refresh the page and try again.</p>}
      {note && (
        <p class="mt-3 text-[14px] leading-snug text-[#2c3954] sm:basis-full" role="status">
          Downloading a whole set at once is part of the <a href="/membership/" class="font-bold text-[#2f5fc4] underline underline-offset-4">Tracelings at Home membership</a>, with unlimited downloads and coloring on screen. Already a member? <a href="/account/" class="text-[#2f5fc4] underline underline-offset-4">Sign in</a>. Every page here is still free to print one at a time.
        </p>
      )}
    </div>
  );
}
