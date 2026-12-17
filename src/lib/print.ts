// One-tap printing for the free tools. The PDF is built in the browser like a download, then handed straight to
// the print dialog, so a parent never has to find the file and open it.
//
// Desktop Chrome, Edge and Firefox print a PDF from a hidden frame. Phones, tablets and Safari can't, so there
// the PDF opens in a new tab with the browser's own Print or Share button. A tab opened by preparePrintTab()
// during the click keeps pop-up blockers quiet; if no tab could open, the PDF downloads instead.

export type PrintTab = Window | null;

/** True where a hidden frame can't print a PDF (phones, tablets, Safari). */
export function printNeedsTab(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const touchMac = /Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || touchMac;
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|OPR/.test(ua);
  return mobile || safari;
}

/** Call synchronously inside the click handler, before any await. Returns a blank tab on phones and Safari. */
export function preparePrintTab(): PrintTab {
  if (!printNeedsTab()) return null;
  try {
    const w = window.open('', '_blank');
    if (w) {
      try { w.document.title = 'Getting your worksheet ready'; w.document.body.style.fontFamily = 'sans-serif'; w.document.body.textContent = 'Getting your worksheet ready…'; } catch { /* cross-origin guard */ }
    }
    return w;
  } catch { return null; }
}

function download(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Opens the print dialog for a finished PDF. Returns 'dialog', 'tab' or 'download' so the page can say what happened. */
export function printPdf(bytes: Uint8Array, filename: string, tab: PrintTab = null): 'dialog' | 'tab' | 'download' {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const later = (ms: number) => setTimeout(() => URL.revokeObjectURL(url), ms);

  if (tab && !tab.closed) {
    tab.location.href = url;
    later(120000);
    return 'tab';
  }
  if (printNeedsTab()) {
    // No tab was opened during the click (for example after the email step): try once, else download.
    const w = (() => { try { return window.open(url, '_blank'); } catch { return null; } })();
    if (w) { later(120000); return 'tab'; }
    download(url, filename);
    later(4000);
    return 'download';
  }

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
  let printed = false;
  frame.onload = () => {
    if (printed) return;
    printed = true;
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      download(url, filename);
    }
    // Leave the frame long enough for the dialog; it is harmless once printing is done.
    setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 120000);
  };
  frame.src = url;
  document.body.appendChild(frame);
  return 'dialog';
}

export const printNote = (how: 'dialog' | 'tab' | 'download') =>
  how === 'dialog' ? 'Your print window is open. Print at 100% size (Actual size).'
  : how === 'tab' ? 'Your worksheet opened in a new tab. Tap Print or Share there, at 100% size.'
  : 'Downloaded. Open it from your downloads, then print at 100% size.';
