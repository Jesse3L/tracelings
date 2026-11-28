import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';

// A drawing layer over a worksheet page or a story picture, for fingers, a stylus or a mouse. Strokes are kept as
// points (0 to 1 across the page), so they redraw sharply at any size and undo is one step back. Drawings live in
// this browser tab only: nothing is uploaded, and they are gone when the tab closes.
export interface Stroke { color: string; size: number; erase: boolean; pts: number[] } // pts: x0, y0, x1, y1, ... (0 to 1)
export interface Tool { color: string; size: number; erase: boolean }

const store = new Map<string, Stroke[]>();
export const strokesFor = (key: string): Stroke[] => { let s = store.get(key); if (!s) { s = []; store.set(key, s); } return s; };
export const hasDrawing = (key: string) => (store.get(key)?.length ?? 0) > 0;

function paint(ctx: CanvasRenderingContext2D, w: number, h: number, s: Stroke) {
  const p = s.pts;
  if (p.length < 2) return;
  ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
  ctx.strokeStyle = s.color; ctx.fillStyle = s.color;
  ctx.lineWidth = s.size * w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (p.length === 2) { ctx.beginPath(); ctx.arc(p[0] * w, p[1] * h, (s.size * w) / 2, 0, Math.PI * 2); ctx.fill(); return; }
  ctx.beginPath();
  ctx.moveTo(p[0] * w, p[1] * h);
  for (let i = 2; i < p.length - 2; i += 2) {
    const mx = ((p[i] + p[i + 2]) / 2) * w, my = ((p[i + 1] + p[i + 3]) / 2) * h;
    ctx.quadraticCurveTo(p[i] * w, p[i + 1] * h, mx, my);
  }
  ctx.lineTo(p[p.length - 2] * w, p[p.length - 1] * h);
  ctx.stroke();
}

export default function DrawSurface(props: {
  /** Which page this is, so its drawing comes back when the page is opened again. */
  pageKey: string;
  /** Page shape: width / height. */
  ratio: number;
  tool: Tool;
  /** Off: the page is only shown (scrolls and zooms as usual). */
  drawing: boolean;
  /** Bumped by the parent after undo or clear, to redraw. */
  version: number;
  onChange?: () => void;
  children: ComponentChildren;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const live = useRef<{ id: number; stroke: Stroke } | null>(null);
  const penSeen = useRef(false);
  const tool = useRef(props.tool);
  tool.current = props.tool;

  const redraw = () => {
    const c = canvas.current, b = box.current;
    if (!c || !b) return;
    const r = b.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    for (const s of strokesFor(props.pageKey)) paint(ctx, w, h, s);
    ctx.globalCompositeOperation = 'source-over';
  };

  useEffect(() => {
    redraw();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(redraw) : null;
    if (box.current) ro?.observe(box.current);
    return () => ro?.disconnect();
  }, [props.pageKey, props.version]);

  const at = (e: PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  const down = (e: PointerEvent) => {
    if (!props.drawing || live.current) return;
    if (e.pointerType === 'pen') penSeen.current = true;
    // Once a stylus has drawn, a resting palm or finger doesn't leave marks.
    if (e.pointerType === 'touch' && penSeen.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try { canvas.current!.setPointerCapture(e.pointerId); } catch { /* not supported */ }
    const t = tool.current;
    const stroke: Stroke = { color: t.color, size: t.size * (t.erase ? 2.2 : 1), erase: t.erase, pts: at(e) };
    strokesFor(props.pageKey).push(stroke);
    live.current = { id: e.pointerId, stroke };
    redraw();
  };
  const move = (e: PointerEvent) => {
    const l = live.current;
    if (!l || l.id !== e.pointerId) return;
    e.preventDefault();
    const evs = (e as any).getCoalescedEvents?.() as PointerEvent[] | undefined;
    for (const ev of evs?.length ? evs : [e]) {
      const [x, y] = at(ev);
      const p = l.stroke.pts;
      if (Math.abs(x - p[p.length - 2]) + Math.abs(y - p[p.length - 1]) > 0.002) p.push(x, y);
    }
    redraw();
  };
  const up = (e: PointerEvent) => {
    const l = live.current;
    if (!l || l.id !== e.pointerId) return;
    live.current = null;
    props.onChange?.();
  };

  return (
    <div ref={box} class="relative w-full select-none bg-white" style={{ aspectRatio: String(props.ratio), WebkitTouchCallout: 'none', WebkitUserSelect: 'none' }}>
      <div class="absolute inset-0 [&>svg]:block [&>svg]:h-full [&>svg]:w-full [&>img]:block [&>img]:h-full [&>img]:w-full [&>img]:object-contain">{props.children}</div>
      <canvas
        ref={canvas}
        class="absolute inset-0 h-full w-full"
        style={{ touchAction: props.drawing ? 'none' : 'auto', pointerEvents: props.drawing ? 'auto' : 'none' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onContextMenu={(e) => e.preventDefault()}
      />
    </div>
  );
}
