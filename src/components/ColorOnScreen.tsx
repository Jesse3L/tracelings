import { useEffect, useRef, useState } from 'preact/hooks';
import { useMember } from '../lib/member';
import { trackEvent } from '../lib/track';
import { bookForCollection, ownedBookToken } from '../lib/coloringBook';

// Color a coloring page on a phone, tablet or computer instead of printing it (members only).
// Two tools: Fill (tap a space and it fills, made for small fingers) and Crayon (draw with a finger, stylus or mouse).
// The color sits on its own canvas UNDER the line art, and the lines are laid on top with multiply, so the black
// outlines always stay crisp, whatever gets colored. Nothing is uploaded: the picture lives in this tab and can be
// saved as an image. Non-members see the button with a short note about the membership.

const CRAYONS = [
  { c: '#e23b3b', n: 'Red' }, { c: '#f28c28', n: 'Orange' }, { c: '#f7d23e', n: 'Yellow' }, { c: '#8fd14f', n: 'Light green' },
  { c: '#2f9e6b', n: 'Green' }, { c: '#5bc0eb', n: 'Sky blue' }, { c: '#3b5fe2', n: 'Blue' }, { c: '#8a55d6', n: 'Purple' },
  { c: '#ef7fb0', n: 'Pink' }, { c: '#8b5a2b', n: 'Brown' }, { c: '#c9a227', n: 'Gold' }, { c: '#9aa3b2', n: 'Silver' },
  { c: '#1e2a44', n: 'Black' }, { c: '#ffffff', n: 'White (eraser)' },
];
const SIZES = [{ v: 6, n: 'Thin' }, { v: 14, n: 'Medium' }, { v: 30, n: 'Thick' }];
const MAX_UNDO = 25;

type ToolKind = 'fill' | 'crayon';

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Line-art mask: 1 where the page has a line (dark pixel). */
function buildMask(img: HTMLImageElement, w: number, h: number): Uint8Array {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const m = new Uint8Array(w * h);
  for (let i = 0, j = 0; j < m.length; i += 4, j++) m[j] = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 150 ? 1 : 0;
  return m;
}

/** Fills the open space around (x, y) on the color layer, bounded by the line art, then grows it a few pixels under the lines. */
export function floodFill(data: Uint8ClampedArray, mask: Uint8Array, w: number, h: number, x: number, y: number, rgb: [number, number, number], grow = 3): number {
  if (x < 0 || y < 0 || x >= w || y >= h) return 0;
  const start = y * w + x;
  if (mask[start]) return 0;
  const seen = new Uint8Array(w * h);
  const stack = [start];
  seen[start] = 1;
  const filled: number[] = [];
  while (stack.length) {
    const p = stack.pop()!;
    filled.push(p);
    const px = p % w, py = (p - px) / w;
    if (px > 0) { const q = p - 1; if (!seen[q] && !mask[q]) { seen[q] = 1; stack.push(q); } }
    if (px < w - 1) { const q = p + 1; if (!seen[q] && !mask[q]) { seen[q] = 1; stack.push(q); } }
    if (py > 0) { const q = p - w; if (!seen[q] && !mask[q]) { seen[q] = 1; stack.push(q); } }
    if (py < h - 1) { const q = p + w; if (!seen[q] && !mask[q]) { seen[q] = 1; stack.push(q); } }
  }
  // Grow into the line pixels next to the filled area so no white rim shows along antialiased edges.
  let edge = filled.slice();
  for (let g = 0; g < grow; g++) {
    const next: number[] = [];
    for (const p of edge) {
      const px = p % w;
      for (const q of [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q < 0 || q >= w * h || seen[q] || !mask[q]) continue;
        seen[q] = 1; next.push(q); filled.push(q);
      }
    }
    edge = next;
  }
  for (const p of filled) { const i = p * 4; data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255; }
  return filled.length;
}

function Board(props: { src: string; title: string; slug: string; onClose: () => void }) {
  const color = useRef<HTMLCanvasElement>(null);
  const lines = useRef<HTMLImageElement>(null);
  const mask = useRef<Uint8Array | null>(null);
  const size = useRef({ w: 0, h: 0 });
  const undo = useRef<ImageData[]>([]);
  const live = useRef<{ id: number; x: number; y: number } | null>(null);
  const penSeen = useRef(false);
  const [tool, setTool] = useState<ToolKind>('fill');
  const [crayon, setCrayon] = useState(CRAYONS[0].c);
  const [width, setWidth] = useState(SIZES[1].v);
  const [ready, setReady] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [failed, setFailed] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // Fit the page inside the space between the bars, keeping its shape.
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const ratio = size.current.w ? size.current.w / size.current.h : 880 / 1168;
      const aw = Math.max(1, r.width - 16), ah = Math.max(1, r.height - 16);
      setFit(aw / ah > ratio ? { w: ah * ratio, h: ah } : { w: aw, h: aw / ratio });
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [ready]);

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth, h = img.naturalHeight;
      size.current = { w, h };
      const c = color.current!;
      c.width = w; c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
      mask.current = buildMask(img, w, h);
      setReady(true);
    };
    img.onerror = () => setFailed(true);
    img.src = props.src;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onClose(); };
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', esc); };
  }, [props.src]);

  const ctx = () => color.current!.getContext('2d', { willReadFrequently: true })!;
  const snapshot = () => {
    const { w, h } = size.current;
    undo.current.push(ctx().getImageData(0, 0, w, h));
    if (undo.current.length > MAX_UNDO) undo.current.shift();
    setCanUndo(true);
  };
  const at = (e: PointerEvent): [number, number] => {
    const r = color.current!.getBoundingClientRect();
    const { w, h } = size.current;
    return [Math.round(((e.clientX - r.left) / r.width) * w), Math.round(((e.clientY - r.top) / r.height) * h)];
  };

  const down = (e: PointerEvent) => {
    if (!ready || live.current) return;
    if (e.pointerType === 'pen') penSeen.current = true;
    if (e.pointerType === 'touch' && penSeen.current) return; // a resting palm doesn't color once a stylus has
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    const [x, y] = at(e);
    if (tool === 'fill') {
      const { w, h } = size.current;
      const c = ctx();
      const img = c.getImageData(0, 0, w, h);
      const before = new ImageData(new Uint8ClampedArray(img.data), w, h);
      if (floodFill(img.data, mask.current!, w, h, x, y, hexToRgb(crayon)) > 0) {
        undo.current.push(before);
        if (undo.current.length > MAX_UNDO) undo.current.shift();
        setCanUndo(true);
        c.putImageData(img, 0, 0);
      }
      return;
    }
    try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* not supported */ }
    snapshot();
    live.current = { id: e.pointerId, x, y };
    const c = ctx();
    c.fillStyle = crayon;
    c.beginPath(); c.arc(x, y, width / 2, 0, Math.PI * 2); c.fill();
  };
  const move = (e: PointerEvent) => {
    const l = live.current;
    if (!l || l.id !== e.pointerId) return;
    e.preventDefault();
    const c = ctx();
    c.strokeStyle = crayon; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
    const evs = (e as any).getCoalescedEvents?.() as PointerEvent[] | undefined;
    for (const ev of evs?.length ? evs : [e]) {
      const [x, y] = at(ev);
      c.beginPath(); c.moveTo(l.x, l.y); c.lineTo(x, y); c.stroke();
      l.x = x; l.y = y;
    }
  };
  const up = (e: PointerEvent) => { if (live.current?.id === e.pointerId) live.current = null; };

  const doUndo = () => {
    const last = undo.current.pop();
    if (last) ctx().putImageData(last, 0, 0);
    setCanUndo(undo.current.length > 0);
  };
  const clear = () => {
    const { w, h } = size.current;
    snapshot();
    const c = ctx(); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
  };
  const save = () => {
    const { w, h } = size.current;
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const o = out.getContext('2d')!;
    o.drawImage(color.current!, 0, 0);
    o.globalCompositeOperation = 'multiply';
    o.drawImage(lines.current!, 0, 0, w, h);
    out.toBlob((b) => {
      if (!b) return;
      const url = URL.createObjectURL(b);
      const a = document.createElement('a');
      a.href = url; a.download = `${props.slug}-colored.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      trackEvent('color_on_screen_saved', { page: props.slug });
    }, 'image/png');
  };

  const btn = 'rounded-full border border-hairline bg-white px-3 py-2 text-[15px] font-bold text-ink disabled:opacity-40';
  const on = 'border-ink bg-badge shadow-[inset_0_0_0_1px_var(--color-ink)]';
  return (
    <div class="fixed inset-0 z-[80] flex flex-col bg-table-light-2" role="dialog" aria-modal="true" aria-label={`Color ${props.title} on screen`}>
      <div class="flex items-center gap-2 border-b border-hairline bg-white px-3 py-2">
        <button type="button" onClick={props.onClose} class={btn} aria-label="Close">✕ Close</button>
        <span class="min-w-0 flex-1 truncate text-center text-[15px] font-bold text-ink">{props.title}</span>
        <button type="button" onClick={doUndo} disabled={!canUndo} class={btn}>↶ Undo</button>
        <button type="button" onClick={save} disabled={!ready} class={btn}>Save</button>
      </div>
      <div ref={area} class="relative flex min-h-0 flex-1 items-center justify-center p-2">
        {failed && <p class="text-[15px] text-alert">The page didn't load. Close this and try again.</p>}
        <div class="relative" style={{ width: `${fit.w}px`, height: `${fit.h}px` }}>
          <canvas ref={color} class="absolute inset-0 h-full w-full rounded-lg bg-white shadow-sm" />
          <img ref={lines} src={props.src} alt="" class="pointer-events-none absolute inset-0 h-full w-full" style={{ mixBlendMode: 'multiply' }} />
          <div class="absolute inset-0" style={{ touchAction: 'none' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} />
          {!ready && !failed && <p class="absolute inset-0 flex items-center justify-center text-[15px] text-muted">Getting the page ready…</p>}
        </div>
      </div>
      <div class="border-t border-hairline bg-white px-3 pb-[max(env(safe-area-inset-bottom),10px)] pt-2">
        <div class="flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={() => setTool('fill')} class={`${btn} ${tool === 'fill' ? on : ''}`} aria-pressed={tool === 'fill'}>🪣 Fill</button>
          <button type="button" onClick={() => setTool('crayon')} class={`${btn} ${tool === 'crayon' ? on : ''}`} aria-pressed={tool === 'crayon'}>🖍️ Crayon</button>
          {tool === 'crayon' && SIZES.map((s) => (
            <button type="button" onClick={() => setWidth(s.v)} class={`${btn} ${width === s.v ? on : ''}`} aria-pressed={width === s.v}>{s.n}</button>
          ))}
          <button type="button" onClick={clear} disabled={!ready} class={btn}>Start over</button>
        </div>
        <div class="mt-2 flex flex-wrap justify-center gap-2" role="radiogroup" aria-label="Colors">
          {CRAYONS.map((k) => (
            <button type="button" role="radio" aria-checked={crayon === k.c} aria-label={k.n} title={k.n} onClick={() => setCrayon(k.c)}
              class={`h-9 w-9 rounded-full border-2 ${crayon === k.c ? 'border-ink scale-110' : 'border-hairline-2'}`} style={{ background: k.c }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** The "Color on screen" button for a coloring page. Members, and buyers of a coloring book that holds this page (on
 *  this device), open the coloring board; everyone else sees what it is and where to get it. */
export default function ColorOnScreen(props: { src: string; slug: string; title: string; collection?: string }) {
  const member = useMember();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(false);
  const [bookOwned, setBookOwned] = useState(false);
  const book = props.collection ? bookForCollection(props.collection) : undefined;
  useEffect(() => { if (book) setBookOwned(Boolean(ownedBookToken(book.id))); }, [book?.id]);
  const can = member.member || bookOwned;
  const click = () => {
    trackEvent('color_on_screen_click', { page: props.slug, member: member.member ? 'yes' : bookOwned ? 'book' : 'no' });
    if (can) setOpen(true); else setNote(true);
  };
  return (
    <div class="rounded-xl border border-hairline bg-badge p-5">
      <p class="text-[15px] font-bold text-ink">No printer? Color it on screen.</p>
      <p class="mt-1 text-[14px] leading-snug text-body-ink">Tap to fill or draw with a finger on a tablet, phone or computer, then save the picture.</p>
      <button type="button" onClick={click} disabled={!member.loaded} class="btn-pencil mt-3 w-full px-5 py-3 text-[17px] disabled:opacity-60">
        {!member.loaded ? 'Loading…' : can ? '🖍️ Color on screen' : book ? "🖍️ Color on screen (in the $5 book)" : '🖍️ Color on screen (members)'}
      </button>
      {note && book && (
        <p class="mt-3 text-[14px] leading-snug text-body-ink" role="status">
          This page is in our <a href={book.path} class="font-bold text-link underline underline-offset-4">{book.title} ($5)</a>. Buy the book once and every page in it can be colored on screen, plus one PDF with your child’s name on the cover. Members already have it: <a href="/account/" class="text-link underline underline-offset-4">sign in</a>. The PDF above stays free.
        </p>
      )}
      {note && !book && (
        <p class="mt-3 text-[14px] leading-snug text-body-ink" role="status">
          Coloring on screen is part of the <a href="/membership/" class="font-bold text-link underline underline-offset-4">Tracelings at Home membership</a>, along with personalized homeschool weeks you can teach on a tablet. Already a member? <a href="/account/" class="text-link underline underline-offset-4">Sign in</a>. The PDF above stays free.
        </p>
      )}
      {open && <Board src={props.src} title={props.title} slug={props.slug} onClose={() => setOpen(false)} />}
    </div>
  );
}
