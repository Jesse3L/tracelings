import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { buildSheet } from '../lib/sheet';
import { pageToSvg } from '../lib/render';
import { trackEvent, trackOnce } from '../lib/track';

// Home hero. The headline comes in as children (server-rendered), the name box sits right under it, and the name
// typed shows up live on a fan of three real sheets: the free tracing sheet, a free name coloring sheet and a page
// from the free week's picture book. Everything is drawn in the browser; the name never leaves the device.
export default function HeroTracer({ href = '/name-tracing/', children }: { href?: string; children?: ComponentChildren }) {
  const [name, setName] = useState('Mateo');
  const [open, setOpen] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setOpen(true)); return () => cancelAnimationFrame(r); }, []);

  const svg = useMemo(() => {
    const page = buildSheet({ name, style: 'capital', size: 'large', paper: 'letter', practice: 'trace', startDots: true, modelRow: true, credit: false });
    return pageToSvg(page).replace(/viewBox="[^"]+"/, 'viewBox="24 24 564 262"');
  }, [name]);

  const shown = name.trim().slice(0, 24) || 'Your name';
  const colorSize = Math.min(96, Math.round(620 / Math.max(shown.length, 4)));

  function go(e: Event) {
    e.preventDefault();
    trackEvent('hero_submit');
    try { sessionStorage.setItem('tl-name', name); } catch { /* storage unavailable */ }
    window.location.href = href;
  }

  return (
    <div class="grid gap-10 lg:gap-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-center">
      <div>
        {children}
        <form onSubmit={go} class="mt-7 max-w-xl">
          <label for="hero-name" class="block text-[15px] font-bold text-ink mb-2">Your child's name</label>
          <div class="flex flex-col sm:flex-row gap-3">
            <input
              id="hero-name"
              type="text"
              value={name}
              maxLength={24}
              autoComplete="off"
              spellcheck={false}
              placeholder="Type a name"
              onInput={(e) => { trackOnce('hero_typed', 'hero_typed'); setName((e.target as HTMLInputElement).value); }}
              class="min-w-0 flex-1 rounded-lg border border-hairline bg-white px-4 py-3 text-xl text-ink shadow-[inset_0_1px_2px_rgba(30,42,68,.06)] focus:border-rule focus:outline-none"
            />
            <button type="submit" class="btn-pencil px-6 py-3 text-lg">Make a name tracing sheet</button>
          </div>
          <p class="mt-2 text-[13px] text-muted">Free with your email. The name stays on this device.</p>
        </form>
      </div>

      <div class="table-band -mx-4 sm:mx-0 rounded-none sm:rounded-3xl px-6 py-8 sm:p-10" aria-hidden="true">
        <div class={`fan mx-auto max-w-[560px] ${open ? 'is-open' : ''}`}>
          <div class="fan-sheet" style={{ top: '0', right: '0', width: '60%', transform: 'rotate(5deg) translate(2%, 2%)' }}>
            <span class="fan-tab is-paid">Free week: picture book</span>
            <img src="/program/scenes/dinosaurs/open-friends-thumb.webp" alt="" width={480} height={360} class="block w-full h-auto" />
          </div>
          <div class="fan-sheet" style={{ top: '16%', left: '0', width: '58%', transform: 'rotate(-6deg) translate(-2%, 0)' }}>
            <span class="fan-tab">Free</span>
            <svg viewBox="0 0 400 300" class="block w-full h-auto" role="presentation">
              <text x="200" y="44" text-anchor="middle" font-size="18" font-weight="700" fill="#5c667a" font-family="Andika, sans-serif">Color your name</text>
              <text x="200" y="185" text-anchor="middle" font-size={colorSize} font-weight="700" font-family="Andika, sans-serif" fill="#fff" stroke="#1e2a44" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke">{shown}</text>
              <path d="M60 240l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z M330 230l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" fill="none" stroke="#1e2a44" stroke-width="2" stroke-linejoin="round" />
            </svg>
          </div>
          <div class="fan-sheet" style={{ bottom: '0', left: '14%', width: '82%', transform: 'rotate(-1.5deg) translate(0, 2%)' }}>
            <span class="fan-tab">Free</span>
            <div dangerouslySetInnerHTML={{ __html: svg }} />
          </div>
        </div>
      </div>
    </div>
  );
}
