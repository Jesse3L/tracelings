import { useEffect, useMemo, useState } from 'preact/hooks';
import { useHydrated } from '../lib/hydrated';
import type { Page, Paper } from '../lib/sheet';
import { pageToSvg } from '../lib/render';
import { savePdf } from '../lib/download';
import { whatLabel, WHAT_TOOLS } from '../lib/what';
import { needsEmail } from '../lib/gate';
import { useMember } from '../lib/member';
import { loadThemeIcons } from '../lib/program/themes';
import type { ThemeId } from '../lib/program/types';
import { Segmented } from './Tracer';
import EmailGate from './EmailGate';

const link = 'text-link underline underline-offset-2';

export interface SimpleOpt<T extends string> { v: T; label: string; sub?: string }
export interface SimpleBuildOptions<K extends string, L extends string> { kind: K; level: L; paper: Paper; credit: boolean; seed: number }

/**
 * A one-page worksheet maker: page type, level, paper, New page, Download. Free one page at a time; members print
 * every page type for the chosen level in one PDF. Used by the telling time, money and cut and paste pages.
 */
export default function SimpleSheets<K extends string, L extends string>(props: {
  tool: (typeof WHAT_TOOLS)[number];
  file: string;                 // file name prefix, e.g. "telling-time"
  source: string;               // email gate source
  kinds: SimpleOpt<K>[];
  levels: SimpleOpt<L>[];
  levelLegend?: string;
  defaultKind?: K;
  defaultLevel?: L;
  themes?: ThemeId[];           // theme icons to load before drawing
  build: (o: SimpleBuildOptions<K, L>) => Page;
  setNoun?: string;             // "time", "money"
}) {
  const [kind, setKind] = useState<K>(props.defaultKind ?? props.kinds[0].v);
  const [level, setLevel] = useState<L>(props.defaultLevel ?? props.levels[0].v);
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
      const k = q.get('type');
      if (k && props.kinds.some((x) => x.v === k)) setKind(k as K);
      const lv = q.get('level');
      if (lv && props.levels.some((x) => x.v === lv)) setLevel(lv as L);
    } catch { /* URL unavailable */ }
  }, []);
  useEffect(() => { if (props.themes?.length) loadThemeIcons(props.themes).then(() => setIcons((n) => n + 1)); }, []);
  useEffect(() => setDone(''), [kind, level]);

  const opts = { kind, level, paper, credit, seed };
  const page = useMemo(() => props.build(opts), [kind, level, paper, credit, seed, icons]);
  const svg = useMemo(() => pageToSvg(page), [page]);
  const kindLabel = props.kinds.find((x) => x.v === kind)!.label;
  const levelLabel = props.levels.find((x) => x.v === level)!.label;

  async function save(k: 'one' | 'set') {
    setBusy(true);
    try {
      if (props.themes?.length) await loadThemeIcons(props.themes);
      const pages: Page[] = k === 'set' ? props.kinds.map((x) => props.build({ ...opts, kind: x.v })) : [props.build(opts)];
      const file = k === 'set' ? `${props.file}-${level}-${pages.length}-pages.pdf` : `${props.file}-${kind}-${level}.pdf`;
      await savePdf(pages, file, `${props.tool}: ${kindLabel}`, whatLabel(props.tool, kindLabel.toLowerCase(), levelLabel, k === 'set' && `set of ${pages.length}`));
      setDone(k === 'one' ? 'Downloaded. Print at 100% size. Tap "New page" for a different one.' : `Downloaded ${pages.length} pages.`);
    } finally {
      setBusy(false);
    }
  }
  const ask = (k: 'one' | 'set') => (!member.member && needsEmail() ? setGate(k) : save(k));

  return (
    <div class="grid gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
      <form class="rounded-xl border border-hairline bg-wash p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); ask('one'); }}>
        <fieldset class="mb-5">
          <legend class="text-[15px] font-bold mb-2">Worksheet</legend>
          <div class="grid gap-2">
            {props.kinds.map((o) => {
              const on = o.v === kind;
              return (
                <label class={`cursor-pointer rounded-lg border px-3 py-2 text-[15px] leading-tight transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-rule ${on ? 'border-rule bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-rule)]' : 'border-hairline bg-white/60 text-muted hover:text-ink'}`}>
                  <input type="radio" class="sr-only" name={`${props.file}-kind`} checked={on} onChange={() => setKind(o.v)} />
                  <span class="block font-bold">{o.label}</span>
                  {o.sub && <span class="block text-[13px] text-muted mt-0.5">{o.sub}</span>}
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset class="mb-5">
          <legend class="text-[15px] font-bold mb-2">{props.levelLegend ?? 'Level'}</legend>
          <div class="grid gap-2 grid-cols-2">
            {props.levels.map((o) => {
              const on = o.v === level;
              return (
                <label class={`cursor-pointer rounded-lg border px-3 py-2 text-[15px] leading-tight transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-rule ${on ? 'border-rule bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-rule)]' : 'border-hairline bg-white/60 text-muted hover:text-ink'}`}>
                  <input type="radio" class="sr-only" name={`${props.file}-level`} checked={on} onChange={() => setLevel(o.v)} />
                  <span class="block font-bold">{o.label}</span>
                  {o.sub && <span class="block text-[13px] text-muted mt-0.5">{o.sub}</span>}
                </label>
              );
            })}
          </div>
        </fieldset>

        <Segmented legend="Paper" name={`${props.file}-paper`} value={paper} onChange={setPaper} options={[{ v: 'letter', label: 'US Letter' }, { v: 'a4', label: 'A4' }]} />

        <button type="button" onClick={() => setSeed((s) => s + 1)} class="mb-3 w-full rounded-lg border border-rule bg-white px-5 py-2.5 text-[16px] font-bold text-ink">
          New page
        </button>
        <button type="submit" disabled={!ready || busy} class="btn-pencil w-full px-5 py-3.5 text-lg disabled:opacity-60">
          {!ready ? 'Loading…' : busy ? 'Making your PDF…' : 'Download this worksheet'}
        </button>
        {done && <p class="mt-4 text-[14px] text-leaf" role="status">{done}</p>}

        <div class="mt-5 rounded-lg border border-dashed border-rule/60 bg-white/70 p-4 text-[14px] leading-snug text-muted">
          {member.member ? (
            <button type="button" disabled={busy} onClick={() => save('set')} class="w-full rounded-lg border border-rule bg-white px-4 py-2.5 text-left text-[15px] font-bold text-ink disabled:opacity-50">
              All {props.kinds.length} pages at this level in one PDF
            </button>
          ) : (
            <>
              <span class="font-bold text-ink">Want every page type at once?</span> Members print all {props.kinds.length} in one PDF, with no footer line.{' '}
              <a href="/membership/" class={link}>See membership</a>
            </>
          )}
        </div>
      </form>

      <figure class="lg:sticky lg:top-20">
        <div class="sheet-frame overflow-hidden" dangerouslySetInnerHTML={{ __html: svg }} />
        <figcaption class="mt-3 text-[13px] text-muted">{kindLabel}, {levelLabel.toLowerCase()}. This is exactly what prints.</figcaption>
      </figure>

      <EmailGate open={gate !== null} source={props.source} onClose={() => setGate(null)} onDone={() => { const k = gate ?? 'one'; setGate(null); save(k); }} />
    </div>
  );
}
