const CHUNK_RELOAD_KEY = 'being_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 10_000;

const CHUNK_ERROR_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
  /Unable to preload CSS/i,
  /ChunkLoadError/i,
];

export function isDynamicChunkError(error: unknown): boolean {
  if (!error) return false;
  const message =
    typeof error === 'string'
      ? error
      : typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message
        : '';
  const name =
    typeof (error as { name?: unknown }).name === 'string'
      ? (error as { name: string }).name
      : '';
  const combined = `${name} ${message}`.trim();
  return CHUNK_ERROR_PATTERNS.some((re) => re.test(combined));
}

/**
 * 发版瞬间旧标签页命中已过期分包哈希时，执行一次带 10 秒防循环冷却的自动刷新，
 * 避免长驻页面陷入白屏或死循环重载。返回 true 表示已触发刷新。
 */
export function recoverFromStaleChunkError(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
    const now = Date.now();
    if (!Number.isFinite(last) || now - last > CHUNK_RELOAD_COOLDOWN_MS) {
      sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
      window.location.reload();
      return true;
    }
    return false;
  } catch {
    window.location.reload();
    return true;
  }
}
