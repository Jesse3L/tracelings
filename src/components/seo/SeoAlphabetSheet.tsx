import { useEffect, useMemo, useState } from 'preact/hooks';
import { useHydrated } from '../../lib/hydrated';
import { type LineSize, type Paper } from '../../lib/sheet';
import { buildAlphabetPages, type AlphabetCase } from '../../lib/alphabetSheet';
import { pageToSvg, pagesToPdf } from '../../lib/render';
import { whatLabel, caseWord, sizeWord } from '../../lib/what';
import { needsEmail, countDownload } from '../../lib/gate';
import { printPdf, preparePrintTab, printNote, type PrintTab } from '../../lib/print';
import { useMember } from '../../lib/member';
import { Segmented } from '../Tracer';
import EmailGate from '../EmailGate';

type Action = 'print' | 'download';

// The whole alphabet in one PDF: one letter per tracing row, as many pages as the line size needs.
// The quick buttons at the top of /letter-tracing/ set the letters and start printing through a window event.
export default function SeoAlphabetSheet(props: { source?: string }) {
  const [letterCase, setLetterCase] = useState<AlphabetCase>('both');
  const ready = useHydrated();
  const [size, setSize] = useState<LineSize>('medium');
  const [paper, setPaper] = useState<Paper>('letter');
  const [startDots, setStartDots] = useState(true);
  const [busy, setBusy] = useState<Action | null>(null);
  const [gate, setGate] = useState<Action | null>(null);
  const [note, setNote] = useState('');
  const member = useMember();
  const credit = !member.member;

  const pages = useMemo(() => buildAlphabetPages(letterCase, size, paper, startDots, credit), [letterCase, size, paper, startDots, credit]);
  const svg = useMemo(() => pageToSvg(pages[0]), [pages]);

  async function run(action: Action, tab: PrintTab = null, use = pages, which = letterCase) {
    setBusy(action);
    setNote('');
    try {
      const name = which === 'upper' ? 'uppercase' : which === 'lower' ? 'lowercase' : 'alphabet';
      const filename = `${name}-a-to-z-tracing-worksheets.pdf`;
      const bytes = await pagesToPdf(use, 'Alphabet tracing worksheets A to Z');
      if (action === 'print') {
        setNote(printNote(printPdf(bytes, filename, tab)));
      } else {
        const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
        const a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setNote('Downloaded. Check your downloads folder, then print at 100% size.');
      }
      countDownload(use.length, whatLabel('Alphabet tracing', 'A to Z', caseWord(which), sizeWord(size)));
    } finally {
      setBusy(null);
    }
  }

  function request(action: Action) {
    if (!member.member && needsEmail()) { setGate(action); return; }
    run(action, action === 'print' ? preparePrintTab() : null);
  }

  // Quick-print buttons at the top of the page (AlphabetQuickPrint) send tl-abc-print with the letters and a print tab.
  useEffect(() => {
    const onQuick = (e: Event) => {
      const { which, tab } = (e as CustomEvent<{ which: AlphabetCase; tab: PrintTab }>).detail;
      setLetterCase(which);
      const use = buildAlphabetPages(which, size, paper, startDots, credit);
      if (!member.member && needsEmail()) { tab?.close(); setGate('print'); return; }
      run('print', tab, use, which);
    };
    window.addEventListener('tl-abc-print', onQuick);
    return () => window.removeEventListener('tl-abc-print', onQuick);
  }, [size, paper, startDots, credit, member.member]);

  return (
    <div class="grid gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] items-start">
      <form class="rounded-xl border border-hairline bg-wash p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); request('print'); }}>
        <Segmented legend="Letters" name="abc-case" value={letterCase} onChange={(v) => { setLetterCase(v); setNote(''); }} options={[
          { v: 'both', label: 'Both', sub: 'Aa Bb Cc' },
          { v: 'upper', label: 'Capital', sub: 'A B C' },
          { v: 'lower', label: 'Lowercase', sub: 'a b c' },
        ]} />
        <Segmented legend="Line size" name="abc-size" value={size} onChange={setSize} options={[
          { v: 'large', label: 'Large', sub: 'ages 3 to 4' },
          { v: 'medium', label: 'Medium', sub: 'ages 5 to 6' },
          { v: 'small', label: 'Small', sub: 'ages 6+' },
        ]} />
        <label class="mb-5 flex items-center gap-3 cursor-pointer text-[15px]">
          <input id="abc-dots" type="checkbox" class="size-4 accent-rule" checked={startDots} onChange={(e) => setStartDots((e.target as HTMLInputElement).checked)} />
          Green starting dots
        </label>
        <Segmented legend="Paper" name="abc-paper" value={paper} onChange={setPaper} options={[{ v: 'letter', label: 'US Letter' }, { v: 'a4', label: 'A4' }]} />
        <button type="submit" disabled={!ready || busy !== null} class="btn-pencil w-full px-5 py-3.5 text-lg disabled:opacity-60">
          {!ready ? 'Loading…' : busy === 'print' ? 'Getting it ready…' : `Print A to Z (${pages.length} pages)`}
        </button>
        <button type="button" disabled={!ready || busy !== null} onClick={() => request('download')}
          class="mt-3 w-full rounded-[10px] border border-field-edge bg-white px-5 py-3 text-[16px] font-bold text-ink hover:border-ink disabled:opacity-60">
          {busy === 'download' ? 'Making your PDF…' : 'Download PDF instead'}
        </button>
        {note && <p class="mt-4 text-[14px] text-leaf" role="status">{note}</p>}
        <p class="mt-4 text-[14px] text-muted">One letter per row, A to Z in order. Smaller lines fit more letters on each page.</p>
      </form>

      <figure class="lg:sticky lg:top-6">
        <div class="sheet-frame overflow-hidden" dangerouslySetInnerHTML={{ __html: svg }} />
        <figcaption class="mt-3 text-[13px] text-muted">Live preview of page 1 of {pages.length}. Prints at full size on {paper === 'letter' ? 'US Letter' : 'A4'} paper.</figcaption>
      </figure>

      <EmailGate open={gate !== null} source={props.source ?? 'letter-tracing-az'} onClose={() => setGate(null)} onDone={() => { const a = gate ?? 'print'; setGate(null); run(a); }} />
    </div>
  );
}
