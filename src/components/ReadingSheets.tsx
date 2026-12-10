import { useEffect, useMemo, useState } from 'preact/hooks';
import { useHydrated } from '../lib/hydrated';
import type { Page, Paper } from '../lib/sheet';
import { pageToSvg } from '../lib/render';
import { savePdf } from '../lib/download';
import { whatLabel } from '../lib/what';
import { needsEmail } from '../lib/gate';
import { useMember } from '../lib/member';
import { loadThemeIcons } from '../lib/program/themes';
import { RC_KINDS, RC_LEVELS, RC_THEMES, buildReadingPage, levelName, passageFor, type RCKind, type RCLevel } from '../lib/readingComprehension';
import { PASSAGES } from '../lib/readingPassages';
import { Segmented } from './Tracer';
import EmailGate from './EmailGate';

const link = 'text-link underline underline-offset-2';

/**
 * Reading comprehension maker (/reading-comprehension-worksheets/). Free: every story, page type and level, one page
 * at a time. Members also print all three pages for a story in one PDF.
 */
export default function ReadingSheets(props: { source?: string }) {
  const [kind, setKind] = useState<RCKind>('questions');
  const [level, setLevel] = useState<RCLevel>('kindergarten');
  const [story, setStory] = useState(0);
  const [paper, setPaper] = useState<Paper>('letter');
  const [icons, setIcons] = useState(0);
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();
  const [gate, setGate] = useState<null | 'one' | 'set'>(null);
  const [done, setDone] = useState('');
  const member = useMember();
  const credit = !member.member;
  const stories = PASSAGES[level];

  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      const k = q.get('type') as RCKind | null;
      if (k && RC_KINDS.some((x) => x.v === k)) setKind(k);
      const lv = q.get('level') as RCLevel | null;
      if (lv && RC_LEVELS.some((x) => x.v === lv)) setLevel(lv);
    } catch { /* URL unavailable */ }
  }, []);
  useEffect(() => { loadThemeIcons(RC_THEMES()).then(() => setIcons((n) => n + 1)); }, []);
  useEffect(() => setDone(''), [kind, level, story]);

  const opts = { kind, level, story, paper, credit };
  const page = useMemo(() => buildReadingPage(opts), [kind, level, story, paper, credit, icons]);
  const svg = useMemo(() => pageToSvg(page), [page]);
  const kindLabel = RC_KINDS.find((x) => x.v === kind)!.label;
  const title = passageFor(level, story).title;

  async function save(k: 'one' | 'set') {
    setBusy(true);
    try {
      await loadThemeIcons(RC_THEMES());
      const pages: Page[] = k === 'set' ? RC_KINDS.map((x) => buildReadingPage({ ...opts, kind: x.v })) : [buildReadingPage(opts)];
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const file = k === 'set' ? `reading-comprehension-${slug}-${pages.length}-pages.pdf` : `reading-comprehension-${slug}-${kind}.pdf`;
      await savePdf(pages, file, `Reading comprehension: ${title}`, whatLabel('Reading comprehension', levelName(level), kindLabel.toLowerCase(), `story ${(story % stories.length) + 1}`, k === 'set' && `set of ${pages.length}`));
      setDone(k === 'one' ? 'Downloaded. Print at 100% size. Tap "Next story" for a new one.' : `Downloaded ${pages.length} pages.`);
    } finally {
      setBusy(false);
    }
  }
  const ask = (k: 'one' | 'set') => (!member.member && needsEmail() ? setGate(k) : save(k));

  return (
    <div class="grid gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
      <form class="rounded-xl border border-hairline bg-wash p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); ask('one'); }}>
        <Segmented legend="Level" name="rc-level" value={level} onChange={(v) => { setLevel(v); setStory(0); }} options={RC_LEVELS.map((o) => ({ ...o, label: o.label.replace('Kindergarten', 'Kinder\u00ADgarten') }))} />

        <fieldset class="mb-5">
          <legend class="text-[15px] font-bold mb-2">Worksheet</legend>
          <div class="grid gap-2">
            {RC_KINDS.map((o) => {
              const on = o.v === kind;
              return (
                <label class={`cursor-pointer rounded-lg border px-3 py-2 text-[15px] leading-tight transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-rule ${on ? 'border-rule bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-rule)]' : 'border-hairline bg-white/60 text-muted hover:text-ink'}`}>
                  <input type="radio" class="sr-only" name="rc-kind" checked={on} onChange={() => setKind(o.v)} />
                  <span class="block font-bold">{o.label}</span>
                  <span class="block text-[13px] text-muted mt-0.5">{o.sub}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <label class="mb-5 block">
          <span class="block text-[15px] font-bold mb-2">Story</span>
          <select class="w-full rounded-lg border border-hairline bg-white px-3 py-2.5 text-[16px] text-ink" value={story % stories.length} onChange={(e) => setStory(Number((e.target as HTMLSelectElement).value))}>
            {stories.map((s, i) => <option value={i}>{s.title}</option>)}
          </select>
        </label>

        <Segmented legend="Paper" name="rc-paper" value={paper} onChange={setPaper} options={[{ v: 'letter', label: 'US Letter' }, { v: 'a4', label: 'A4' }]} />

        <button type="button" onClick={() => setStory((s) => (s + 1) % stories.length)} class="mb-3 w-full rounded-lg border border-rule bg-white px-5 py-2.5 text-[16px] font-bold text-ink">
          Next story
        </button>
        <button type="submit" disabled={!ready || busy} class="btn-pencil w-full px-5 py-3.5 text-lg disabled:opacity-60">
          {!ready ? 'Loading…' : busy ? 'Making your PDF…' : 'Download this worksheet'}
        </button>
        {done && <p class="mt-4 text-[14px] text-leaf" role="status">{done}</p>}

        <div class="mt-5 rounded-lg border border-dashed border-rule/60 bg-white/70 p-4 text-[14px] leading-snug text-muted">
          {member.member ? (
            <button type="button" disabled={busy} onClick={() => save('set')} class="w-full rounded-lg border border-rule bg-white px-4 py-2.5 text-left text-[15px] font-bold text-ink disabled:opacity-50">
              All {RC_KINDS.length} pages for this story in one PDF
            </button>
          ) : (
            <>
              <span class="font-bold text-ink">Want all three pages for a story?</span> Members print the whole set in one PDF, with no footer line.{' '}
              <a href="/membership/" class={link}>See membership</a>
            </>
          )}
        </div>
      </form>

      <figure class="lg:sticky lg:top-20">
        <div class="sheet-frame overflow-hidden" dangerouslySetInnerHTML={{ __html: svg }} />
        <figcaption class="mt-3 text-[13px] text-muted">{kindLabel}, "{title}", {levelName(level)}. This is exactly what prints.</figcaption>
      </figure>

      <EmailGate open={gate !== null} source={props.source ?? 'reading-comprehension'} onClose={() => setGate(null)} onDone={() => { const k = gate ?? 'one'; setGate(null); save(k); }} />
    </div>
  );
}
