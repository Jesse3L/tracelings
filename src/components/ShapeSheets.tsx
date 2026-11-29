import { useEffect, useMemo, useState } from 'preact/hooks';
import { useHydrated } from '../lib/hydrated';
import type { Page, Paper } from '../lib/sheet';
import { pageToSvg } from '../lib/render';
import { savePdf } from '../lib/download';
import { whatLabel } from '../lib/what';
import { needsEmail } from '../lib/gate';
import { useMember } from '../lib/member';
import { SHAPES, SHAPE_KINDS, buildShapePage, type ShapeId, type ShapeKind, type ShapeLevel } from '../lib/shapes';
import { Segmented } from './Tracer';
import EmailGate from './EmailGate';

const link = 'text-[#2f5fc4] underline underline-offset-2';

/**
 * Shapes worksheet maker (/shapes-worksheets/). Free: every page type, shape and level, one page at a time.
 * Members also print every page type in one PDF.
 */
export default function ShapeSheets(props: { source?: string }) {
  const [kind, setKind] = useState<ShapeKind>('trace-all');
  const [shape, setShape] = useState<ShapeId>('circle');
  const [level, setLevel] = useState<ShapeLevel>('pre-k');
  const [paper, setPaper] = useState<Paper>('letter');
  const [seed, setSeed] = useState(1);
  const [busy, setBusy] = useState(false);
  const ready = useHydrated();
  const [gate, setGate] = useState<null | 'one' | 'set'>(null);
  const [done, setDone] = useState('');
  const member = useMember();
  const credit = !member.member;

  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      const k = q.get('type') as ShapeKind | null;
      if (k && SHAPE_KINDS.some((x) => x.v === k)) setKind(k);
      const s = q.get('shape') as ShapeId | null;
      if (s && SHAPES.some((x) => x.v === s)) setShape(s);
      const lv = q.get('level');
      if (lv === 'pre-k' || lv === 'kindergarten') setLevel(lv);
    } catch { /* URL unavailable */ }
  }, []);
  useEffect(() => setDone(''), [kind, shape, level]);

  const opts = { kind, shape, level, paper, credit, seed };
  const page = useMemo(() => buildShapePage(opts), [kind, shape, level, paper, credit, seed]);
  const svg = useMemo(() => pageToSvg(page), [page]);
  const k = SHAPE_KINDS.find((x) => x.v === kind)!;
  const shapeLabel = SHAPES.find((x) => x.v === shape)!.label;
  const lvl = level === 'pre-k' ? 'Pre-K' : 'Kindergarten';

  async function save(which: 'one' | 'set') {
    setBusy(true);
    try {
      const pages: Page[] = which === 'set' ? SHAPE_KINDS.map((x) => buildShapePage({ ...opts, kind: x.v })) : [buildShapePage(opts)];
      const file = which === 'set' ? `shapes-worksheets-${level}-${pages.length}-pages.pdf` : `shapes-${kind}${k.usesShape ? `-${shape}` : ''}-${level}.pdf`;
      await savePdf(pages, file, 'Shapes worksheet', whatLabel('Shapes', k.label.toLowerCase(), k.usesShape && shapeLabel.toLowerCase(), lvl, which === 'set' && `set of ${pages.length}`));
      setDone(which === 'one' ? 'Downloaded. Print at 100% size.' : `Downloaded ${pages.length} pages.`);
    } finally {
      setBusy(false);
    }
  }
  const ask = (which: 'one' | 'set') => (!member.member && needsEmail() ? setGate(which) : save(which));

  return (
    <div class="grid gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
      <form class="rounded-xl border border-hairline bg-[#eef2f8] p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); ask('one'); }}>
        <fieldset class="mb-5">
          <legend class="text-[15px] font-bold mb-2">Worksheet</legend>
          <div class="grid gap-2">
            {SHAPE_KINDS.map((o) => {
              const on = o.v === kind;
              return (
                <label class={`cursor-pointer rounded-lg border px-3 py-2 text-[15px] leading-tight transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-rule ${on ? 'border-rule bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-rule)]' : 'border-hairline bg-white/60 text-muted hover:text-ink'}`}>
                  <input type="radio" class="sr-only" name="sh-kind" checked={on} onChange={() => setKind(o.v)} />
                  <span class="block font-bold">{o.label}</span>
                  <span class="block text-[13px] text-muted mt-0.5">{o.sub}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {k.usesShape && (
          <label class="block mb-5">
            <span class="block text-[15px] font-bold mb-2">Shape</span>
            <select value={shape} onChange={(e) => setShape((e.target as HTMLSelectElement).value as ShapeId)}
              class="w-full rounded-lg border border-hairline bg-white px-4 py-3 text-lg text-ink focus:border-rule focus:outline-none">
              {SHAPES.map((s) => <option value={s.v}>{s.label}</option>)}
            </select>
          </label>
        )}

        <Segmented legend="Level" name="sh-level" value={level} onChange={setLevel} options={[
          { v: 'pre-k', label: 'Pre-K', sub: '4 basic shapes' },
          { v: 'kindergarten', label: 'Kindergarten', sub: 'all 8 shapes' },
        ]} />

        <Segmented legend="Paper" name="sh-paper" value={paper} onChange={setPaper} options={[{ v: 'letter', label: 'US Letter' }, { v: 'a4', label: 'A4' }]} />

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
              All {SHAPE_KINDS.length} shape pages in one PDF
            </button>
          ) : (
            <>
              <span class="font-bold text-ink">Want a whole week of shapes?</span> Members print all seven page types in one PDF, with no footer line.{' '}
              <a href="/membership/" class={link}>See membership</a>
            </>
          )}
        </div>
      </form>

      <figure class="lg:sticky lg:top-20">
        <div class="sheet-frame overflow-hidden" dangerouslySetInnerHTML={{ __html: svg }} />
        <figcaption class="mt-3 text-[13px] text-muted">{k.label}{k.usesShape ? `, ${shapeLabel.toLowerCase()}` : ''}, {lvl}. This is exactly what prints.</figcaption>
      </figure>

      <EmailGate open={gate !== null} source={props.source ?? 'shapes-worksheets'} onClose={() => setGate(null)} onDone={() => { const w = gate ?? 'one'; setGate(null); save(w); }} />
    </div>
  );
}
