import { useEffect, useState } from 'preact/hooks';
import { trackEvent } from '../../lib/track';

// How to keep Tracelings on the home screen, so the program opens like an app. Hidden once it is running that way.
const KEY = 'tl-install-tip-closed';

export default function InstallTip() {
  const [kind, setKind] = useState<'ios' | 'android' | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
      if (standalone || localStorage.getItem(KEY)) return;
      const ua = navigator.userAgent;
      const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      if (ios) setKind('ios');
      else if (/Android/.test(ua)) setKind('android');
    } catch { /* leave hidden */ }
  }, []);

  if (!kind) return null;
  const close = () => { try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } setKind(null); };

  return (
    <div class="mt-3 rounded-lg border border-dashed border-rule bg-white p-3 text-[14px] text-muted">
      <div class="flex items-start justify-between gap-3">
        <button type="button" class="text-left font-bold text-ink underline decoration-rule underline-offset-4" aria-expanded={open} onClick={() => { setOpen(!open); if (!open) trackEvent('install_tip_opened', { device: kind }); }}>
          Put Tracelings on your home screen
        </button>
        <button type="button" onClick={close} class="shrink-0 text-[13px] underline underline-offset-2">Hide</button>
      </div>
      {open && (kind === 'ios' ? (
        <ol class="mt-2 list-decimal space-y-1 pl-5 leading-relaxed">
          <li>Tap the Share button in your browser (the square with an arrow pointing up).</li>
          <li>Scroll down and tap Add to Home Screen.</li>
          <li>Tap Add. Tracelings now opens from its own icon, straight to your kids' week.</li>
        </ol>
      ) : (
        <ol class="mt-2 list-decimal space-y-1 pl-5 leading-relaxed">
          <li>Tap the menu in your browser (the three dots).</li>
          <li>Tap Add to Home screen, or Install app.</li>
          <li>Tap Add. Tracelings now opens from its own icon, straight to your kids' week.</li>
        </ol>
      ))}
    </div>
  );
}
