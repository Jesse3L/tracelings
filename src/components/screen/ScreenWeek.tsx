import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ProgramWeekParts, ScreenActivity } from '../../lib/program/pages';
import { pageToSvg } from '../../lib/render';
import { sceneSrc } from '../../lib/program/scenes';
import { trackEvent } from '../../lib/track';
import DrawSurface, { strokesFor, type Tool } from './DrawSurface';

// The week on a screen instead of on paper (members only: it opens from the program dashboard with the member's own
// week). Two ways to use every activity:
//   Together: the parent and child share the screen. The how-to note shows, and the page can be written on.
//   Kid mode: the screen is handed to the child. Only the page, the crayons and big arrows show, and leaving needs a
//             grown-up to answer a sum. (A website can't stop the Home button: the start screen tells the parent how
//             to lock the tablet itself with Guided Access or app pinning.)
// Drawings stay in this tab until the week is closed. Nothing typed or drawn is sent anywhere.

type Slide =
  | { key: string; kind: 'page'; ratio: number; svg: string }
  | { key: string; kind: 'scene'; ratio: number; src: string; text: string; cover?: boolean };

const CRAYONS = [
  { c: '#1e2a44', n: 'Pencil' }, { c: '#e23b3b', n: 'Red' }, { c: '#f28c28', n: 'Orange' }, { c: '#f2c14e', n: 'Yellow' },
  { c: '#2f9e6b', n: 'Green' }, { c: '#3b7de2', n: 'Blue' }, { c: '#8a55d6', n: 'Purple' }, { c: '#ef7fb0', n: 'Pink' }, { c: '#8b5a2b', n: 'Brown' },
];
const SIZES = [{ v: 0.006, n: 'Thin' }, { v: 0.014, n: 'Medium' }, { v: 0.032, n: 'Thick' }];
const TIP_KEY = 'tl-kid-lock-tip';

function slidesFor(parts: ProgramWeekParts, act: ScreenActivity, base: string): Slide[] {
  if (act.kind === 'book' && parts.story) {
    const st = parts.story;
    return [
      { key: `${base}-cover`, kind: 'scene', ratio: 4 / 3, src: sceneSrc(parts.theme, st.cover), text: st.title, cover: true },
      ...st.pages.map((p, i) => ({ key: `${base}-s${i}`, kind: 'scene' as const, ratio: 4 / 3, src: sceneSrc(parts.theme, p.scene), text: p.text })),
    ];
  }
  return act.pages.map((pg, i) => ({ key: `${base}-p${i}`, kind: 'page' as const, ratio: pg.w / pg.h, svg: pageToSvg(pg) }));
}

/** A sum a young child can't answer yet, on a number pad (no keyboard, so nothing slides over the page). */
function ParentGate(props: { onPass: () => void; onCancel: () => void }) {
  const make = () => { const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4); return { a, b }; };
  const [q, setQ] = useState(make);
  const [val, setVal] = useState('');
  const [wrong, setWrong] = useState(false);
  const press = (d: string) => {
    const next = (val + d).slice(0, 2);
    setVal(next); setWrong(false);
    if (next.length === 2) {
      if (Number(next) === q.a + q.b) props.onPass();
      else { setWrong(true); setVal(''); setQ(make()); }
    }
  };
  return (
    <div class="fixed inset-0 z-[70] flex items-center justify-center bg-[#1e2a44]/60 p-4" role="dialog" aria-modal="true" aria-labelledby="pg-title">
      <div class="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl">
        <h2 id="pg-title" class="text-lg font-bold text-ink">Grown-ups only</h2>
        <p class="mt-1 text-muted">To leave, tap the answer.</p>
        <p class="mt-3 text-3xl font-bold text-ink" aria-live="polite">{q.a} + {q.b} = <span class="inline-block min-w-[2ch] border-b-2 border-rule">{val || ' '}</span></p>
        {wrong && <p class="mt-2 text-[14px] text-[#b4232c]" role="alert">Not quite. Try this one.</p>}
        <div class="mt-4 grid grid-cols-5 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => (
            <button type="button" onClick={() => press(d)} class="rounded-lg border border-hairline bg-[#f6f8fb] py-3 text-xl font-bold text-ink active:bg-[#e6ecf7]">{d}</button>
          ))}
        </div>
        <button type="button" onClick={props.onCancel} class="mt-4 text-[15px] text-muted underline underline-offset-2">Keep going</button>
      </div>
    </div>
  );
}

/** Shown to the parent before the screen is handed over: what the lock does, and how to lock the tablet itself. */
function LockTip(props: { who: string; info?: boolean; onStart: () => void; onCancel: () => void }) {
  return (
    <div class="fixed inset-0 z-[70] flex items-center justify-center bg-[#1e2a44]/60 p-4" role="dialog" aria-modal="true" aria-labelledby="lt-title">
      <div class="max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-xl">
        <h2 id="lt-title" class="text-xl font-bold text-ink">Before you hand over the screen</h2>
        <p class="mt-2 text-muted leading-relaxed">Kid mode shows only the page, the crayons and the arrows. To leave it, a grown-up taps the lock and answers a sum.</p>
        <p class="mt-3 font-bold text-ink">To keep {props.who} from leaving for another app, lock the tablet too:</p>
        <ul class="mt-2 space-y-2 text-[15px] text-muted leading-relaxed">
          <li><span class="font-bold text-ink">iPad or iPhone:</span> turn on Guided Access once in Settings, under Accessibility. Then triple-click the top button (or the Home button) on this screen and tap Start.</li>
          <li><span class="font-bold text-ink">Android:</span> turn on app pinning (also called screen pinning) in Settings, under Security. Then open the recent apps view, tap the app's icon and choose Pin.</li>
        </ul>
        <p class="mt-3 text-[13px] text-muted">Menu names can differ a little between devices and versions.</p>
        <div class="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={props.onStart} class="btn-pencil px-5 py-3 text-lg">{props.info ? 'Got it' : 'Start kid mode'}</button>
          {!props.info && <button type="button" onClick={props.onCancel} class="px-2 py-2 text-[15px] text-muted underline underline-offset-2">Not now</button>}
        </div>
      </div>
    </div>
  );
}

function Player(props: { slides: Slide[]; act: ScreenActivity; locked: boolean; who: string; onClose: () => void }) {
  const { slides, locked } = props;
  const [i, setI] = useState(0);
  const slide = slides[Math.min(i, slides.length - 1)];
  const [tool, setTool] = useState<Tool>({ color: slide.kind === 'scene' ? '#e23b3b' : '#1e2a44', size: slide.kind === 'scene' ? SIZES[2].v : SIZES[0].v, erase: false });
  const [version, setVersion] = useState(0);
  const [gate, setGate] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showHow, setShowHow] = useState(!locked);
  const stage = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ w: 0, h: 0 });

  // Size the page to the space between the bars, whatever way the tablet is held.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => setFit({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('orientationchange', measure);
    return () => { ro?.disconnect(); window.removeEventListener('orientationchange', measure); };
  }, [showHow, locked]);

  // Kid mode: full screen where the browser allows it, the screen stays awake, and Back asks for a grown-up.
  useEffect(() => {
    if (!locked) return;
    let wake: any = null;
    try { (document.documentElement as any).requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); } catch { /* not allowed here */ }
    try { (navigator as any).wakeLock?.request('screen').then((w: any) => { wake = w; }).catch(() => {}); } catch { /* not supported */ }
    history.pushState({ tlKid: 1 }, '');
    const onPop = () => { history.pushState({ tlKid: 1 }, ''); setGate(true); };
    const onLeave = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('popstate', onPop);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('beforeunload', onLeave);
      try { wake?.release?.(); } catch { /* ignore */ }
      try { if (document.fullscreenElement) document.exitFullscreen?.().catch?.(() => {}); } catch { /* ignore */ }
      try { if (history.state?.tlKid) history.back(); } catch { /* ignore */ }
    };
  }, [locked]);

  const go = (d: number) => { setConfirmClear(false); setI((n) => Math.min(slides.length - 1, Math.max(0, n + d))); };
  const undo = () => { strokesFor(slide.key).pop(); setVersion((v) => v + 1); };
  const clear = () => { strokesFor(slide.key).length = 0; setConfirmClear(false); setVersion((v) => v + 1); };
  const leave = () => { if (locked) setGate(true); else props.onClose(); };

  const textRoom = slide.kind === 'scene' ? Math.min(fit.h * 0.2, 130) : 0;
  const w = Math.max(0, Math.floor(Math.min(fit.w, (fit.h - textRoom) * slide.ratio)));
  const sideways = slide.kind === 'page' && fit.w > fit.h * 1.15;
  const big = 'flex size-12 sm:size-14 shrink-0 items-center justify-center rounded-full border border-hairline bg-white text-ink disabled:opacity-30 active:bg-[#e6ecf7]';

  return (
    <div class="fixed inset-0 z-[60] flex flex-col bg-[#e9eef6]" style={{ overscrollBehavior: 'none' }}>
      <div class="flex items-center gap-3 border-b border-hairline bg-white px-3 py-2 sm:px-4">
        {!locked && <button type="button" onClick={leave} class="rounded-lg border border-hairline px-3 py-2 text-[15px] font-bold text-ink">Done</button>}
        <p class="min-w-0 flex-1 truncate text-[15px] font-bold text-ink">{props.act.title}{slides.length > 1 && <span class="font-normal text-muted"> · {i + 1} of {slides.length}</span>}</p>
        {!locked && <button type="button" onClick={() => setShowHow(!showHow)} class="text-[14px] text-[#2f5fc4] underline underline-offset-2" aria-expanded={showHow}>{showHow ? 'Hide tip' : 'How to teach it'}</button>}
        {locked && (
          <button type="button" onClick={() => setGate(true)} class="flex items-center gap-1.5 rounded-full border border-hairline px-3 py-1.5 text-[13px] font-bold text-muted" aria-label="Grown-ups: leave kid mode">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2.5" y="6" width="9" height="6.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4.5 6V4.2a2.5 2.5 0 0 1 5 0V6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
            Grown-ups
          </button>
        )}
      </div>
      {!locked && showHow && <p class="border-b border-hairline bg-[#fffaf0] px-4 py-2.5 text-[15px] leading-snug text-ink"><span class="font-bold">About {props.act.min} minutes.</span> {props.act.how}</p>}

      <div ref={stage} class="flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden p-2 sm:p-3">
        {w > 0 && (
          <div style={{ width: `${w}px` }}>
            <div class="overflow-hidden rounded-lg border border-hairline shadow-[0_10px_30px_-18px_rgba(30,42,68,.45)]">
              <DrawSurface pageKey={slide.key} ratio={slide.ratio} tool={tool} drawing version={version}>
                {slide.kind === 'page'
                  ? <div class="contents" dangerouslySetInnerHTML={{ __html: slide.svg }} />
                  : <img src={slide.src} alt="" draggable={false} />}
              </DrawSurface>
            </div>
            {slide.kind === 'scene' && (
              <p class={`mt-2 text-center leading-snug text-ink ${slide.cover ? 'font-bold' : ''}`} style={{ fontSize: `clamp(17px, ${Math.max(17, w / 26)}px, 34px)`, maxHeight: `${textRoom}px`, overflow: 'hidden' }}>{slide.text}</p>
            )}
          </div>
        )}
        {sideways && !locked && <p class="mt-1 text-[13px] text-muted">Tip: hold the tablet upright for a bigger page.</p>}
      </div>

      <div class="border-t border-hairline bg-white px-2 py-2 sm:px-4" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
        {confirmClear ? (
          <div class="flex items-center justify-center gap-3 py-1.5">
            <span class="font-bold text-ink">Start this page over?</span>
            <button type="button" onClick={clear} class="rounded-lg border border-[#b4232c] px-4 py-2 font-bold text-[#b4232c]">Yes, wipe it</button>
            <button type="button" onClick={() => setConfirmClear(false)} class="rounded-lg border border-hairline px-4 py-2 font-bold text-ink">No</button>
          </div>
        ) : (
          <div class="flex items-center gap-2 sm:gap-3">
            <button type="button" onClick={() => go(-1)} disabled={i === 0} class={big} aria-label="Page before">
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M13.5 4.5 7 11l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <div class="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1 sm:justify-center sm:gap-2" role="toolbar" aria-label="Crayons">
              {CRAYONS.map((k) => {
                const on = !tool.erase && tool.color === k.c;
                return <button type="button" onClick={() => setTool((t) => ({ ...t, color: k.c, erase: false }))} aria-label={k.n} aria-pressed={on} class={`size-9 sm:size-11 shrink-0 rounded-full border-2 ${on ? 'border-ink scale-110' : 'border-white'} shadow-[0_0_0_1px_#dce3ee]`} style={{ background: k.c }} />;
              })}
              <span class="mx-1 h-8 w-px shrink-0 bg-hairline" aria-hidden="true" />
              {SIZES.map((sz, n) => {
                const on = tool.size === sz.v;
                return (
                  <button type="button" onClick={() => setTool((t) => ({ ...t, size: sz.v }))} aria-label={`${sz.n} line`} aria-pressed={on} class={`flex size-9 sm:size-11 shrink-0 items-center justify-center rounded-full border ${on ? 'border-ink bg-[#eef2f8]' : 'border-hairline bg-white'}`}>
                    <span class="rounded-full bg-ink" style={{ width: `${6 + n * 6}px`, height: `${6 + n * 6}px` }} />
                  </button>
                );
              })}
              <span class="mx-1 h-8 w-px shrink-0 bg-hairline" aria-hidden="true" />
              <button type="button" onClick={() => setTool((t) => ({ ...t, erase: !t.erase }))} aria-pressed={tool.erase} class={`shrink-0 rounded-full border px-3 py-2 text-[14px] font-bold ${tool.erase ? 'border-ink bg-[#eef2f8] text-ink' : 'border-hairline text-muted'}`}>Eraser</button>
              <button type="button" onClick={undo} class="shrink-0 rounded-full border border-hairline px-3 py-2 text-[14px] font-bold text-muted">Undo</button>
              <button type="button" onClick={() => setConfirmClear(true)} class="shrink-0 rounded-full border border-hairline px-3 py-2 text-[14px] font-bold text-muted">Start over</button>
            </div>
            <button type="button" onClick={() => go(1)} disabled={i >= slides.length - 1} class={big} aria-label="Next page">
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M8.5 4.5 15 11l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
          </div>
        )}
      </div>
      {gate && <ParentGate onPass={() => { setGate(false); trackEvent('kid_mode_left'); props.onClose(); }} onCancel={() => setGate(false)} />}
    </div>
  );
}

export default function ScreenWeek(props: { parts: ProgramWeekParts; name: string; title: string; weekKey: string; onClose: () => void }) {
  const { parts } = props;
  const who = props.name.trim().split(/\s+/)[0] || 'your child';
  const today = new Date().getDay(); // 1 = Monday
  const firstDay = Math.max(0, parts.days.findIndex((d) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][today] === d.day));
  const [day, setDay] = useState(firstDay);
  const [open, setOpen] = useState<{ d: number; a: number; locked: boolean } | null>(null);
  const [tip, setTip] = useState<{ d: number; a: number } | null>(null);
  const [note, setNote] = useState(false);

  useEffect(() => {
    trackEvent('screen_week_opened');
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const cur = parts.days[day] ?? parts.days[0];
  const slides = useMemo(() => (open ? slidesFor(parts, parts.days[open.d].acts[open.a], `${props.weekKey}-${open.d}-${open.a}`) : []), [open, parts, props.weekKey]);

  const start = (d: number, a: number, locked: boolean) => {
    trackEvent('screen_activity_opened', { mode: locked ? 'kid' : 'together', kind: parts.days[d].acts[a].kind });
    setOpen({ d, a, locked });
  };
  const hand = (d: number, a: number) => {
    let seen = false;
    try { seen = localStorage.getItem(TIP_KEY) === '1'; } catch { /* storage unavailable */ }
    if (seen) start(d, a, true); else setTip({ d, a });
  };

  if (open && slides.length) return <Player key={`${open.d}-${open.a}-${open.locked}`} slides={slides} act={parts.days[open.d].acts[open.a]} locked={open.locked} who={who} onClose={() => setOpen(null)} />;

  return (
    <div class="fixed inset-0 z-[60] overflow-y-auto bg-[#f6f8fb]" role="dialog" aria-modal="true" aria-labelledby="sw-title">
      <div class="sticky top-0 z-10 border-b border-hairline bg-white/95 backdrop-blur">
        <div class="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <button type="button" onClick={props.onClose} class="rounded-lg border border-hairline px-3 py-2 text-[15px] font-bold text-ink">Close</button>
          <h2 id="sw-title" class="min-w-0 flex-1 truncate text-lg font-bold text-ink">{props.title}</h2>
        </div>
        <div class="mx-auto flex max-w-3xl gap-1.5 overflow-x-auto px-4 pb-3" role="tablist" aria-label="Days">
          {parts.days.map((d, n) => (
            <button type="button" role="tab" aria-selected={n === day} onClick={() => setDay(n)} class={`shrink-0 rounded-full border px-4 py-2 text-[15px] font-bold ${n === day ? 'border-rule bg-[#eef4ff] text-ink' : 'border-hairline bg-white text-muted'}`}>{d.day}</button>
          ))}
        </div>
      </div>

      <div class="mx-auto max-w-3xl px-4 pb-16 pt-5">
        <div class="rounded-xl border border-hairline bg-white p-4">
          <button type="button" onClick={() => setNote(!note)} aria-expanded={note} class="flex w-full items-center justify-between gap-3 text-left">
            <span class="font-bold text-ink">This week, for you</span>
            <span class="text-[14px] text-[#2f5fc4] underline underline-offset-2">{note ? 'Hide' : 'Read the note'}</span>
          </button>
          {note && (
            <div class="mt-3 space-y-2 text-[15px] leading-relaxed text-muted">
              <p><span class="font-bold text-ink">What it teaches.</span> {parts.note.teaches}</p>
              <p><span class="font-bold text-ink">Why.</span> {parts.note.why}</p>
              {parts.note.activities.length > 0 && (
                <div>
                  <p class="font-bold text-ink">Away from the screen</p>
                  <ul class="mt-1 list-disc space-y-1 pl-5">{parts.note.activities.map((a) => <li>{a}</li>)}</ul>
                </div>
              )}
            </div>
          )}
        </div>

        <h3 class="mt-6 text-[13px] font-bold uppercase tracking-wider text-muted">{cur.day}</h3>
        <ol class="mt-2 space-y-3">
          {cur.acts.map((a, n) => (
            <li class="rounded-xl border border-hairline bg-white p-4 sm:p-5">
              <p class="text-lg font-bold text-ink">{a.title}</p>
              <p class="mt-1 text-[15px] leading-relaxed text-muted"><span class="font-bold text-ink">About {a.min} minutes.</span> {a.how}</p>
              <div class="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => start(day, n, false)} class="btn-pencil px-5 py-3 text-[16px]">Do it together</button>
                <button type="button" onClick={() => hand(day, n)} class="rounded-lg border border-rule bg-white px-4 py-3 text-[16px] font-bold text-ink">Hand it to {who}</button>
              </div>
            </li>
          ))}
        </ol>
        <p class="mt-5 text-[13px] leading-relaxed text-muted">Drawings stay on this device until you close the week. Nothing your child writes or colors is sent to us. <button type="button" class="text-[#2f5fc4] underline underline-offset-2" onClick={() => setTip({ d: -1, a: -1 })}>How to lock the tablet for kid mode</button></p>
      </div>

      {tip && (
        <LockTip
          who={who}
          info={tip.d < 0}
          onCancel={() => setTip(null)}
          onStart={() => {
            try { localStorage.setItem(TIP_KEY, '1'); } catch { /* storage unavailable */ }
            const t = tip; setTip(null);
            if (t.d >= 0) start(t.d, t.a, true);
          }}
        />
      )}
    </div>
  );
}
