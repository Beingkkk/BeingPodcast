// Fallback CDN font stylesheet used ONLY when build-time self-hosted editorial font is absent.
const FALLBACK_EDITORIAL_STYLESHEET =
  'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;500;600;700&display=swap';

let scheduled = false;

function injectFontStylesheets() {
  if (typeof document === 'undefined' || typeof navigator === 'undefined') return;
  if (navigator.onLine === false) return;

  const selfHostedMode = document.head
    .querySelector('style[data-self-hosted-fonts]')
    ?.getAttribute('data-self-hosted-fonts');

  // Self-hosted editorial WOFF2 fonts are already inlined by Vite; skip external CDN completely.
  if (selfHostedMode === 'full') return;

  if (document.head.querySelector(`link[data-async-font="${FALLBACK_EDITORIAL_STYLESHEET}"]`)) {
    return;
  }
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FALLBACK_EDITORIAL_STYLESHEET;
  link.crossOrigin = 'anonymous';
  link.setAttribute('data-async-font', FALLBACK_EDITORIAL_STYLESHEET);
  document.head.appendChild(link);
}

/**
 * Load web fonts asynchronously only if build-time self-hosted fonts are unavailable,
 * so slow or blocked third-party CDNs never delay first paint or compete with playback.
 */
export function scheduleAsyncFonts() {
  if (typeof window === 'undefined' || scheduled) return;
  scheduled = true;

  if (
    typeof document !== 'undefined' &&
    document.head
      .querySelector('style[data-self-hosted-fonts]')
      ?.getAttribute('data-self-hosted-fonts') === 'full'
  ) {
    return;
  }

  const scheduleIdle = () => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      win.requestIdleCallback(injectFontStylesheets, { timeout: 1500 });
    } else {
      window.setTimeout(injectFontStylesheets, 120);
    }
  };

  if (document.readyState === 'complete') {
    scheduleIdle();
  } else {
    window.addEventListener('load', scheduleIdle, { once: true });
  }
}
