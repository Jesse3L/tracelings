import { track as vercelTrack } from '@vercel/analytics';

// One place for funnel events, so every step shows up in Vercel Web Analytics (and in GA4 when it has loaded).
// Rules: event names are fixed strings from our own code; values are short labels from our own menus (a plan key,
// a step id, a page section). Never an email, a name or anything typed. Vercel's Pro plan keeps 2 properties per
// event, so callers pass at most 2.
export type TrackData = Record<string, string | number | boolean>;

export function trackEvent(name: string, data?: TrackData) {
  try { vercelTrack(name, data); } catch { /* analytics never blocks the page */ }
  try { (window as any).gtag?.('event', name, { ...data, tool_page: location.pathname }); } catch { /* ignore */ }
}

/** Fires once per page view for a given key (a gate shown twice on one page counts once). */
const seen = new Set<string>();
export function trackOnce(key: string, name: string, data?: TrackData) {
  if (seen.has(key)) return;
  seen.add(key);
  trackEvent(name, data);
}

/** Site-wide listeners, started once from the layout: clicks on program and membership offers, and how far down a
 *  page people get before they leave. */
export function startPageTracking() {
  if (typeof window === 'undefined' || (window as any).__tlTracking) return;
  (window as any).__tlTracking = true;

  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a) return;
    const href = a.getAttribute('href') || '';
    const to = /^\/program\//.test(href) ? 'program' : /^\/membership\//.test(href) ? 'membership' : /^\/account\//.test(href) ? 'account'
      : /^\/personalized-(christmas-book|storybook)\//.test(href) ? 'storybook' : '';
    if (!to) return;
    // Where on the page the link sits: a named spot (data-cta), else the header, footer or page body.
    const spot = a.closest('[data-cta]')?.getAttribute('data-cta') || (a.closest('header.site-header') ? 'header' : a.closest('footer') ? 'footer' : 'body');
    trackEvent('offer_click', { to, spot });
  }, { capture: true });

  // Scroll depth: one event each at half way and near the bottom, on pages long enough to scroll.
  const marks = [50, 90];
  let ticking = false;
  const check = () => {
    ticking = false;
    const doc = document.documentElement;
    const room = doc.scrollHeight - window.innerHeight;
    if (room < 400) return;
    const pct = ((window.scrollY || doc.scrollTop) / room) * 100;
    while (marks.length && pct >= marks[0]) trackEvent('scroll_depth', { depth: marks.shift()! });
    if (!marks.length) window.removeEventListener('scroll', onScroll);
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } };
  window.addEventListener('scroll', onScroll, { passive: true });
}
