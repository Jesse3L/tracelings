import { useHydrated } from '../../lib/hydrated';
import { preparePrintTab } from '../../lib/print';
import type { AlphabetCase } from '../../lib/alphabetSheet';

// Three one-tap buttons near the top of /letter-tracing/. The A to Z tool further down builds and prints the PDF,
// so its settings, email step and daily count apply the same way.
const OPTIONS: { v: AlphabetCase; label: string; sub: string }[] = [
  { v: 'both', label: 'Capital and lowercase', sub: 'Aa to Zz' },
  { v: 'upper', label: 'Capitals only', sub: 'A to Z' },
  { v: 'lower', label: 'Lowercase only', sub: 'a to z' },
];

export default function AlphabetQuickPrint() {
  const ready = useHydrated();
  function go(which: AlphabetCase) {
    const tab = preparePrintTab();
    window.dispatchEvent(new CustomEvent('tl-abc-print', { detail: { which, tab } }));
    document.getElementById('a-to-z')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  return (
    <div class="grid gap-2" role="group" aria-label="Print the whole alphabet">
      {OPTIONS.map((o) => (
        <button type="button" disabled={!ready} onClick={() => go(o.v)} aria-label={`Print the alphabet, ${o.label.toLowerCase()} (${o.sub})`}
          class="flex min-h-[52px] items-center justify-between gap-3 rounded-[10px] border border-field-edge bg-white px-4 py-2.5 text-left hover:border-ink disabled:opacity-60">
          <span class="min-w-0">
            <span class="font-bold text-ink">{o.label}</span>
            <span class="ml-2 text-[14px] text-muted">{o.sub}</span>
          </span>
          <span class="shrink-0 rounded-md bg-pencil px-3 py-1 text-[14px] font-bold text-ink" aria-hidden="true">Print</span>
        </button>
      ))}
    </div>
  );
}
