import { useEffect, useMemo, useState } from 'preact/hooks';
import { useHydrated } from '../lib/hydrated';
import type { Page, Paper } from '../lib/sheet';
import { pageToSvg } from '../lib/render';
import { savePdf } from '../lib/download';
import { whatLabel } from '../lib/what';
import { needsEmail } from '../lib/gate';
import { useMember } from '../lib/member';
import { loadThemeIcons } from '../lib/program/themes';
import { BS_KINDS, BS_LETTERS, BS_THEMES, buildBeginningSoundsPage, type BSKind, type BSLevel } from '../lib/beginningSounds';
import { Segmented } from './Tracer';
import EmailGate from './EmailGate';

const link = 'text-[#2f5fc4] underline underline-offset-2';

/**
 * Beginning sounds maker (/beginning-sounds-worksheets/). Free: every page type, letter and level, one page at a time.
 * Members also print all four page types for a letter in one PDF.
 */
export default function BeginningSoundsSheets(props: { source?: string }) {
  const letters = BS_LETTERS();
  const [kind, setKind] = useState<BSKind>('circle');
  const [letter, setLetter] = useState('b');
  const [level, setLevel] = useState<BSLevel>('pre-k');
  const [paper, setPaper] = useState<Paper>('letter');
  const [seed, setSeed] = useState(1);
  const [icons, setIcons] = useState(0);
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();
  const [gate, setGate] = useState<null | 'one' | 'set'>(null);
  const [done, setDone] = useState('');
  const member = useMember();
  const credit = !member.member;

  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      const k = q.get('type') as BSKind | null;
      if (k && BS_KINDS.some((x) => x.v === k)) setKind(k);
      const l = (q.get('letter') ?? '').toLowerCase();
      if (letters.includes(l)) setLetter(l);
      const lv = q.get('level');
      if (lv === 'pre-k' || lv === 'kindergarten') setLevel(lv);
    } catch { /* URL unavailable */ }
  }, []);
  useEffect(() => { loadThemeIcons(BS_THEMES()).then(() => setIcons((n) => n + 1)); }, []);
  useEffect(() => setDone(''), [kind, letter, level]);

  const opts = { kind, letter, level, paper, credit, seed };
  const page = useMemo(() => buildBeginningSoundsPage(opts), [kind, letter, level, paper, credit, seed, icons]);
  const svg = useMemo(() => pageToSvg(page), [page]);
  const kindLabel = BS_KINDS.find((x) => x.v === kind)!.label;
  const L = letter.toUpperCase();

  async function save(k: 'one' | 'set') {
    setBusy(true);
    try {
      await loadThemeIcons(BS_THEMES());
      const pages: Page[] = k === 'set' ? BS_KINDS.map((x) => buildBeginningSoundsPage({ ...opts, kind: x.v })) : [buildBeginningSoundsPage(opts)];
      const file = k === 'set' ? `beginning-sounds-${letter}-${level}-${pages.length}-pages.pdf` : `beginning-sounds-${letter}-${kind}-${level}.pdf`;
      await savePdf(pages, file, `Beginning sounds: ${L}`, whatLabel('Beginning sounds', `letter ${L}`, kindLabel.toLowerCase(), level === 'pre-k' ? 'Pre-K' : 'Kindergarten', k === 'set' && `set of ${pages.length}`));
      setDone(k === 'one' ? 'Downloaded. Print at 100% size. Tap "New page" for different pictures.' : `Downloaded ${pages.length} pages.`);
    } finally {
      setBusy(false);
    }
  }
  const ask = (k: 'one' | 'set') => (!member.member && needsEmail() ? setGate(k) : save(k));

  return (
    <div class="grid gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
      <form class="rounded-xl border border-hairline bg-[#eef2f8] p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); ask('one'); }}>
        <fieldset class="mb-5">
          <legend class="text-[15px] font-bold mb-2">Worksheet</legend>
          <div class="grid gap-2">
            {BS_KINDS.map((o) => {
              const on = o.v === kind;
              return (
                <label class={`cursor-pointer rounded-lg border px-3 py-2 text-[15px] leading-tight transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-rule ${on ? 'border-rule bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-rule)]' : 'border-hairline bg-white/60 text-muted hover:text-ink'}`}>
                  <input type="radio" class="sr-only" name="bs-kind" checked={on} onChange={() => setKind(o.v)} />
                  <span class="block font-bold">{o.label}</span>
                  <span class="block text-[13px] text-muted mt-0.5">{o.sub}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset class="mb-5">
          <legend class="text-[15px] font-bold mb-2">Letter sound</legend>
          <div class="grid grid-cols-6 gap-1.5">
            {letters.map((l) => (
              <label class={`cursor-pointer rounded-lg border py-2 text-center text-[17px] font-bold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-rule ${l === letter ? 'border-rule bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-rule)]' : 'border-hairline bg-white/60 text-muted hover:text-ink'}`}>
                <input type="radio" class="sr-only" name="bs-letter" checked={l === letter} onChange={() => setLetter(l)} />
                {l.toUpperCase()}
              </label>
            ))}
          </div>
          <span class="block text-[13px] text-muted mt-2">The letters with enough clear pictures for a page.</span>
        </fieldset>

        <Segmented legend="Level" name="bs-level" value={level} onChange={setLevel} options={[
          { v: 'pre-k', label: 'Pre-K', sub: 'fewer, bigger pictures' },
          { v: 'kindergarten', label: 'Kindergarten', sub: 'more pictures' },
        ]} />

        <Segmented legend="Paper" name="bs-paper" value={paper} onChange={setPaper} options={[{ v: 'letter', label: 'US Letter' }, { v: 'a4', label: 'A4' }]} />

        <button type="button" onClick={() => setSeed((s) => s + 1)} class="mb-3 w-full rounded-lg border border-rule bg-white px-5 py-2.5 text-[16px] font-bold text-ink">
          New page
        </button>
        <button type="submit" disabled={!ready || busy} class="btn-pencil w-full px-5 py-3.5 text-lg disabled:opacity-60">
          {!ready ? 'Loading…' : busy ? 'Making your PDF…' : 'Download this worksheet'}
        </button>
        {done && <p class="mt-4 text-[14px] text-[#1f7a50]" role="status">{done}</p>}

        <div class="mt-5 rounded-lg border border-dashed border-rule/60 bg-white/70 p-4 text-[14px] leading-snug text-muted">
          {member.member ? (
            <button type="button" disabled={busy} onClick={() => save('set')} class="w-full rounded-lg border border-rule bg-white px-4 py-2.5 text-left text-[15px] font-bold text-ink disabled:opacity-50">
              All {BS_KINDS.length} {L} pages in one PDF
            </button>
          ) : (
            <>
              <span class="font-bold text-ink">Want all four {L} pages at once?</span> Members print the whole set in one PDF, with no footer line.{' '}
              <a href="/membership/" class={link}>See membership</a>
            </>
          )}
        </div>
      </form>

      <figure class="lg:sticky lg:top-20">
        <div class="sheet-frame overflow-hidden" dangerouslySetInnerHTML={{ __html: svg }} />
        <figcaption class="mt-3 text-[13px] text-muted">{kindLabel}, letter {L}, {level === 'pre-k' ? 'Pre-K' : 'Kindergarten'}. This is exactly what prints.</figcaption>
      </figure>

      <EmailGate open={gate !== null} source={props.source ?? 'beginning-sounds'} onClose={() => setGate(null)} onDone={() => { const k = gate ?? 'one'; setGate(null); save(k); }} />
    </div>
  );
}
