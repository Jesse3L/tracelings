import { useEffect, useMemo, useState } from 'preact/hooks';
import { useHydrated } from '../lib/hydrated';
import { nameNote, toLatin, type Page, type Paper } from '../lib/sheet';
import { pageToSvg } from '../lib/render';
import { savePdf } from '../lib/download';
import { whatLabel, kids } from '../lib/what';
import { needsEmail } from '../lib/gate';
import { useMember } from '../lib/member';
import { useRoster } from '../lib/roster';
import { loadThemeIcons } from '../lib/program/themes';
import type { ThemeId } from '../lib/program/types';
import { THEME_SHEET_KINDS, buildThemeSheet, type ThemeLevel, type ThemeSheetKind } from '../lib/themeSheets';
import { Segmented } from './Tracer';
import EmailGate from './EmailGate';

const link = 'text-[#2f5fc4] underline underline-offset-2';

/**
 * Themed worksheet maker for /worksheets/<theme>/. Free: every page type at both levels, one page at a time, with a
 * new page whenever you like. Members also print all six page types in one PDF, or one page for every kid on their
 * list. The child's name goes onto the page and stays in the browser.
 */
export default function ThemeSheets(props: { theme: ThemeId; word: string; source: string }) {
  const { theme, word } = props;
  const [kind, setKind] = useState<ThemeSheetKind>('count');
  const [level, setLevel] = useState<ThemeLevel>('pre-k');
  const [name, setName] = useState('');
  const [paper, setPaper] = useState<Paper>('letter');
  const [seed, setSeed] = useState(1);
  const [icons, setIcons] = useState(0);
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();
  const [gate, setGate] = useState<null | 'one' | 'set' | 'list'>(null);
  const [done, setDone] = useState('');
  const member = useMember();
  const [roster] = useRoster();
  const credit = !member.member;

  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      const k = q.get('type') as ThemeSheetKind | null;
      if (k && THEME_SHEET_KINDS.some((x) => x.v === k)) setKind(k);
      const l = q.get('level');
      if (l === 'pre-k' || l === 'kindergarten') setLevel(l);
      const nm = sessionStorage.getItem('tl-name');
      if (nm) setName(nm);
    } catch { /* storage or URL unavailable */ }
  }, []);
  useEffect(() => { try { if (name) sessionStorage.setItem('tl-name', name); } catch { /* ignore */ } }, [name]);
  useEffect(() => { loadThemeIcons([theme]).then(() => setIcons((n) => n + 1)); }, [theme]);
  useEffect(() => setDone(''), [kind, level]);

  const opts = { kind, theme, level, name, paper, credit, seed };
  const page = useMemo(() => buildThemeSheet(opts), [kind, level, name, paper, credit, seed, icons]);
  const svg = useMemo(() => pageToSvg(page), [page]);
  const listNames = member.member ? roster.slice(0, member.maxNames ?? 8) : [];
  const kindLabel = THEME_SHEET_KINDS.find((x) => x.v === kind)!.label;
  const levelLabel = level === 'pre-k' ? 'Pre-K' : 'Kindergarten';
  const slug = (s: string) => toLatin(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const base = `${slug(word)}-${slug(kindLabel)}-${level}`;

  async function save(k: 'one' | 'set' | 'list') {
    setBusy(true);
    try {
      await loadThemeIcons([theme]);
      let pages: Page[];
      let file: string;
      if (k === 'list') {
        pages = listNames.map((n) => buildThemeSheet({ ...opts, name: n }));
        file = `${base}-${listNames.length}-kids.pdf`;
      } else if (k === 'set') {
        pages = THEME_SHEET_KINDS.map((x) => buildThemeSheet({ ...opts, kind: x.v }));
        file = `${slug(word)}-worksheets-${level}-${pages.length}-pages.pdf`;
      } else {
        pages = [buildThemeSheet(opts)];
        const who = slug(name);
        file = `${who ? `${who}-` : ''}${base}.pdf`;
      }
      await savePdf(pages, file, `${word[0].toUpperCase()}${word.slice(1)} worksheet: ${kindLabel}`, whatLabel('Theme worksheets', word, kindLabel.toLowerCase(), levelLabel, k === 'set' && `set of ${pages.length}`, k === 'list' && kids(pages.length)));
      setDone(k === 'one' ? 'Downloaded. Print at 100% size. Tap "New page" any time for different numbers.' : `Downloaded ${pages.length} pages.`);
    } finally {
      setBusy(false);
    }
  }
  const ask = (k: 'one' | 'set' | 'list') => (!member.member && needsEmail() ? setGate(k) : save(k));

  return (
    <div class="grid gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
      <form class="rounded-xl border border-hairline bg-[#eef2f8] p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); ask('one'); }}>
        <Segmented legend="Level" name="ts-level" value={level} onChange={setLevel} options={[
          { v: 'pre-k', label: 'Pre-K', sub: 'about ages 3 to 5' },
          { v: 'kindergarten', label: 'Kindergarten', sub: 'about ages 5 to 6' },
        ]} />

        <fieldset class="mb-5">
          <legend class="text-[15px] font-bold mb-2">Worksheet</legend>
          <div class="grid gap-2">
            {THEME_SHEET_KINDS.map((o) => {
              const on = o.v === kind;
              return (
                <label class={`cursor-pointer rounded-lg border px-3 py-2 text-[15px] leading-tight transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-rule ${on ? 'border-rule bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-rule)]' : 'border-hairline bg-white/60 text-muted hover:text-ink'}`}>
                  <input type="radio" class="sr-only" name="ts-kind" checked={on} onChange={() => setKind(o.v)} />
                  <span class="block font-bold">{o.label}</span>
                  <span class="block text-[13px] text-muted mt-0.5">{o.sub[level]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <label class="block mb-5">
          <span class="block text-[15px] font-bold mb-2">Child's first name <span class="font-normal text-muted">(optional)</span></span>
          <input id="ts-name" type="text" value={name} maxLength={24} autoComplete="off" spellcheck={false} placeholder="Type a name"
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
            class="w-full rounded-lg border border-hairline bg-white px-4 py-3 text-xl text-ink placeholder:text-[#a3acbf] focus:border-rule focus:outline-none" />
          <span class="block text-[13px] text-muted mt-2">Printed on the Name line. It stays on this device.</span>
          {nameNote(name) && <span class="block text-[13px] text-[#b4232c] mt-1" role="status">{nameNote(name)}</span>}
        </label>

        <Segmented legend="Paper" name="ts-paper" value={paper} onChange={setPaper} options={[{ v: 'letter', label: 'US Letter' }, { v: 'a4', label: 'A4' }]} />

        <button type="button" onClick={() => setSeed((s) => s + 1)} class="mb-3 w-full rounded-lg border border-rule bg-white px-5 py-2.5 text-[16px] font-bold text-ink">
          New page
        </button>
        <button type="submit" disabled={!ready || busy} class="btn-pencil w-full px-5 py-3.5 text-lg disabled:opacity-60">
          {!ready ? 'Loading…' : busy ? 'Making your PDF…' : 'Download this worksheet'}
        </button>
        {done && <p class="mt-4 text-[14px] text-[#1f7a50]" role="status">{done}</p>}

        <div class="mt-5 rounded-lg border border-dashed border-rule/60 bg-white/70 p-4 text-[14px] leading-snug text-muted">
          {member.member ? (
            <>
              <p class="font-bold text-ink">Member printing</p>
              <div class="mt-3 grid gap-2">
                <button type="button" disabled={busy} onClick={() => save('set')} class="rounded-lg border border-rule bg-white px-4 py-2.5 text-left text-[15px] font-bold text-ink disabled:opacity-50">
                  All {THEME_SHEET_KINDS.length} {word} pages in one PDF
                </button>
                <button type="button" disabled={busy || listNames.length === 0} onClick={() => save('list')} class="rounded-lg border border-rule bg-white px-4 py-2.5 text-left text-[15px] font-bold text-ink disabled:opacity-50">
                  {listNames.length ? `This page for all ${listNames.length} kids` : 'This page for every kid on your list'}
                </button>
              </div>
              {listNames.length === 0 && <p class="mt-2">Save your kids' names once in <a class={link} href="/name-tracing/">name tracing</a> and they show up here.</p>}
            </>
          ) : (
            <>
              <span class="font-bold text-ink">Want all six {word} pages at once?</span> Members print the whole set in one PDF, or one page for every kid, with no footer line.{' '}
              <a href="/membership/" class={link}>See membership</a>
            </>
          )}
        </div>
      </form>

      <figure class="lg:sticky lg:top-20">
        <div class="sheet-frame overflow-hidden" dangerouslySetInnerHTML={{ __html: svg }} />
        <figcaption class="mt-3 text-[13px] text-muted">{kindLabel}, {levelLabel}. This is exactly what prints.</figcaption>
      </figure>

      <EmailGate open={gate !== null} source={props.source} onClose={() => setGate(null)} onDone={() => { const k = gate ?? 'one'; setGate(null); save(k); }} />
    </div>
  );
}
