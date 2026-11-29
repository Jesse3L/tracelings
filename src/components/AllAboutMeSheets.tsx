import { useEffect, useMemo, useState } from 'preact/hooks';
import { useHydrated } from '../lib/hydrated';
import { nameNote, toLatin, type Page, type Paper } from '../lib/sheet';
import { pageToSvg } from '../lib/render';
import { savePdf } from '../lib/download';
import { whatLabel, kids } from '../lib/what';
import { needsEmail } from '../lib/gate';
import { useMember } from '../lib/member';
import { useRoster } from '../lib/roster';
import { THEMES, THEME_IDS, loadThemeIcons } from '../lib/program/themes';
import type { ThemeId } from '../lib/program/types';
import { AAM_KINDS, buildAllAboutMePage, type AAMDecor, type AAMKind } from '../lib/allAboutMe';
import { Segmented } from './Tracer';
import EmailGate from './EmailGate';

const link = 'text-[#2f5fc4] underline underline-offset-2';
const DECOR: { v: AAMDecor; label: string }[] = [
  { v: 'stars', label: 'Stars' }, { v: 'hearts', label: 'Hearts' },
  ...THEME_IDS.map((id) => ({ v: id as AAMDecor, label: THEMES[id].label })),
];

/**
 * All About Me maker (/all-about-me-worksheet/). Free: every version and picture, one page at a time.
 * Members also print one page for every kid on their saved list. The name stays in the browser.
 */
export default function AllAboutMeSheets(props: { source?: string; kind?: AAMKind }) {
  const [kind, setKind] = useState<AAMKind>(props.kind ?? 'pre-k');
  const [name, setName] = useState('');
  const [decor, setDecor] = useState<AAMDecor>('stars');
  const [paper, setPaper] = useState<Paper>('letter');
  const [icons, setIcons] = useState(0);
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();
  const [gate, setGate] = useState<null | 'one' | 'list'>(null);
  const [done, setDone] = useState('');
  const member = useMember();
  const [roster] = useRoster();
  const credit = !member.member;

  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      const k = q.get('type') as AAMKind | null;
      if (k && AAM_KINDS.some((x) => x.v === k)) setKind(k);
      const nm = sessionStorage.getItem('tl-name');
      if (nm) setName(nm);
    } catch { /* storage or URL unavailable */ }
  }, []);
  useEffect(() => { try { if (name) sessionStorage.setItem('tl-name', name); } catch { /* ignore */ } }, [name]);
  useEffect(() => { if (decor !== 'stars' && decor !== 'hearts') loadThemeIcons([decor as ThemeId]).then(() => setIcons((n) => n + 1)); }, [decor]);
  useEffect(() => setDone(''), [kind, decor]);

  const opts = { kind, name, decor, paper, credit };
  const page = useMemo(() => buildAllAboutMePage(opts), [kind, name, decor, paper, credit, icons]);
  const svg = useMemo(() => pageToSvg(page), [page]);
  const listNames = member.member ? roster.slice(0, member.maxNames ?? 8) : [];
  const kindLabel = AAM_KINDS.find((x) => x.v === kind)!.label;
  const slug = (s: string) => toLatin(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  async function save(k: 'one' | 'list') {
    setBusy(true);
    try {
      if (decor !== 'stars' && decor !== 'hearts') await loadThemeIcons([decor as ThemeId]);
      const pages: Page[] = k === 'list' ? listNames.map((n) => buildAllAboutMePage({ ...opts, name: n })) : [buildAllAboutMePage(opts)];
      const who = slug(name);
      const file = k === 'list' ? `all-about-me-${kind}-${pages.length}-kids.pdf` : `${who ? `${who}-` : ''}all-about-me-${kind}.pdf`;
      await savePdf(pages, file, 'All about me', whatLabel('All about me', kindLabel.toLowerCase(), DECOR.find((d) => d.v === decor)!.label.toLowerCase(), k === 'list' && kids(pages.length)));
      setDone(k === 'one' ? 'Downloaded. Print at 100% size.' : `Downloaded ${pages.length} pages.`);
    } finally {
      setBusy(false);
    }
  }
  const ask = (k: 'one' | 'list') => (!member.member && needsEmail() ? setGate(k) : save(k));

  return (
    <div class="grid gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
      <form class="rounded-xl border border-hairline bg-[#eef2f8] p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); ask('one'); }}>
        <fieldset class="mb-5">
          <legend class="text-[15px] font-bold mb-2">Version</legend>
          <div class="grid gap-2">
            {AAM_KINDS.map((o) => {
              const on = o.v === kind;
              return (
                <label class={`cursor-pointer rounded-lg border px-3 py-2 text-[15px] leading-tight transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-rule ${on ? 'border-rule bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-rule)]' : 'border-hairline bg-white/60 text-muted hover:text-ink'}`}>
                  <input type="radio" class="sr-only" name="aam-kind" checked={on} onChange={() => setKind(o.v)} />
                  <span class="block font-bold">{o.label}</span>
                  <span class="block text-[13px] text-muted mt-0.5">{o.sub}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <label class="block mb-5">
          <span class="block text-[15px] font-bold mb-2">Child's first name <span class="font-normal text-muted">(optional)</span></span>
          <input id="aam-name" type="text" value={name} maxLength={24} autoComplete="off" spellcheck={false} placeholder="Type a name"
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
            class="w-full rounded-lg border border-hairline bg-white px-4 py-3 text-xl text-ink placeholder:text-[#a3acbf] focus:border-rule focus:outline-none" />
          <span class="block text-[13px] text-muted mt-2">Printed in dotted letters to trace. Leave it blank and your child writes it. It stays on this device.</span>
          {nameNote(name) && <span class="block text-[13px] text-[#b4232c] mt-1" role="status">{nameNote(name)}</span>}
        </label>

        <label class="block mb-5">
          <span class="block text-[15px] font-bold mb-2">Pictures by the title</span>
          <select value={decor} onChange={(e) => setDecor((e.target as HTMLSelectElement).value as AAMDecor)}
            class="w-full rounded-lg border border-hairline bg-white px-4 py-3 text-lg text-ink focus:border-rule focus:outline-none">
            {DECOR.map((d) => <option value={d.v}>{d.label}</option>)}
          </select>
        </label>

        <Segmented legend="Paper" name="aam-paper" value={paper} onChange={setPaper} options={[{ v: 'letter', label: 'US Letter' }, { v: 'a4', label: 'A4' }]} />

        <button type="submit" disabled={!ready || busy} class="btn-pencil w-full px-5 py-3.5 text-lg disabled:opacity-60">
          {!ready ? 'Loading…' : busy ? 'Making your PDF…' : 'Download this worksheet'}
        </button>
        {done && <p class="mt-4 text-[14px] text-[#1f7a50]" role="status">{done}</p>}

        <div class="mt-5 rounded-lg border border-dashed border-rule/60 bg-white/70 p-4 text-[14px] leading-snug text-muted">
          {member.member ? (
            <>
              <button type="button" disabled={busy || listNames.length === 0} onClick={() => save('list')} class="w-full rounded-lg border border-rule bg-white px-4 py-2.5 text-left text-[15px] font-bold text-ink disabled:opacity-50">
                {listNames.length ? `One page for each of your ${listNames.length} kids` : 'One page for every kid on your list'}
              </button>
              {listNames.length === 0 && <p class="mt-2">Save your kids' names once in <a class={link} href="/name-tracing/">name tracing</a> and they show up here.</p>}
            </>
          ) : (
            <>
              <span class="font-bold text-ink">Making these for a whole class?</span> Members print one page per child, each with their own name to trace, in one PDF.{' '}
              <a href="/membership/" class={link}>See membership</a>
            </>
          )}
        </div>
      </form>

      <figure class="lg:sticky lg:top-20">
        <div class="sheet-frame overflow-hidden" dangerouslySetInnerHTML={{ __html: svg }} />
        <figcaption class="mt-3 text-[13px] text-muted">{kindLabel} version. This is exactly what prints.</figcaption>
      </figure>

      <EmailGate open={gate !== null} source={props.source ?? 'all-about-me'} onClose={() => setGate(null)} onDone={() => { const k = gate ?? 'one'; setGate(null); save(k); }} />
    </div>
  );
}
