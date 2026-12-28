export const PLAYBACK_STORAGE_KEY = 'being_podcast_playback_v1';
export const PLAYBACK_STORAGE_VERSION = 1;
export const MAX_SAVED_NARRATION_EPISODES = 50;
export const RESUME_MIN_SEC = 5;
export const RESUME_END_MARGIN_SEC = 15;
export const RESUME_END_RATIO = 0.96;
export const RESUME_REWIND_SEC = 2;

export type StoredMusicLoopMode = 'list' | 'one' | 'off';

export interface StoredNarrationProgress {
  time: number;
  duration: number;
  updatedAt: number;
}

export interface ResumableNarrationItem extends StoredNarrationProgress {
  slug: string;
}

export interface StoredPlaybackPrefs {
  playbackRate?: number;
  musicLoopMode?: StoredMusicLoopMode;
  volume?: number;
}

export interface StoredPlaybackState {
  version: 1;
  narration: Record<string, StoredNarrationProgress>;
  lastNarrationSlug: string | null;
  prefs: StoredPlaybackPrefs;
}

const VALID_LOOP_MODES = new Set<StoredMusicLoopMode>(['list', 'one', 'off']);

export function createEmptyPlaybackState(): StoredPlaybackState {
  return {
    version: PLAYBACK_STORAGE_VERSION,
    narration: {},
    lastNarrationSlug: null,
    prefs: {},
  };
}

/**
 * Determine whether a narration timestamp is meaningful to persist for resume:
 * - Ignores accidental taps within the first 5 seconds.
 * - Clears near the tail (within 15s of end or >= 96% completed) so finished episodes restart cleanly.
 */
export function isMeaningfulResumePosition(time: number, duration?: number): boolean {
  if (!Number.isFinite(time) || time < RESUME_MIN_SEC) return false;
  if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
    if (duration <= RESUME_MIN_SEC + RESUME_END_MARGIN_SEC) {
      return time / duration < RESUME_END_RATIO;
    }
    if (duration - time <= RESUME_END_MARGIN_SEC || time / duration >= RESUME_END_RATIO) {
      return false;
    }
  }
  return true;
}

/**
 * Rewind slightly (2s) when resuming a cold-loaded narration checkpoint so listeners catch context naturally.
 */
export function computeResumeSeekTime(savedTime: number): number {
  if (!Number.isFinite(savedTime) || savedTime <= 0) return 0;
  return Math.max(0, Math.round((savedTime - RESUME_REWIND_SEC) * 10) / 10);
}

function pruneNarrationMap(
  map: Record<string, StoredNarrationProgress>
): Record<string, StoredNarrationProgress> {
  const entries = Object.entries(map).filter(
    ([slug, item]) =>
      Boolean(slug) &&
      item &&
      isMeaningfulResumePosition(item.time, item.duration) &&
      Number.isFinite(item.updatedAt)
  );
  entries.sort((a, b) => b[1].updatedAt - a[1].updatedAt);
  const kept = entries.slice(0, MAX_SAVED_NARRATION_EPISODES);
  const out: Record<string, StoredNarrationProgress> = {};
  for (const [slug, item] of kept) {
    out[slug] = item;
  }
  return out;
}

function resolveLatestSlug(map: Record<string, StoredNarrationProgress>, preferred?: string | null): string | null {
  if (preferred && map[preferred]) return preferred;
  let latestSlug: string | null = null;
  let latestAt = -1;
  for (const [slug, item] of Object.entries(map)) {
    if (item.updatedAt > latestAt) {
      latestAt = item.updatedAt;
      latestSlug = slug;
    }
  }
  return latestSlug;
}

function sanitizeStoredState(raw: unknown): StoredPlaybackState {
  if (!raw || typeof raw !== 'object') return createEmptyPlaybackState();
  const obj = raw as Record<string, unknown>;
  if (obj.version !== PLAYBACK_STORAGE_VERSION) return createEmptyPlaybackState();

  const rawNarration = obj.narration && typeof obj.narration === 'object' ? (obj.narration as Record<string, unknown>) : {};
  const parsedMap: Record<string, StoredNarrationProgress> = {};
  for (const [slug, val] of Object.entries(rawNarration)) {
    if (!slug || !val || typeof val !== 'object') continue;
    const item = val as Record<string, unknown>;
    const time = Number(item.time);
    const duration = Number(item.duration || 0);
    const updatedAt = Number(item.updatedAt || 0);
    if (!isMeaningfulResumePosition(time, duration > 0 ? duration : undefined)) continue;
    parsedMap[slug] = {
      time: Math.round(time * 10) / 10,
      duration: Number.isFinite(duration) && duration > 0 ? Math.round(duration * 10) / 10 : 0,
      updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : Date.now(),
    };
  }

  const narration = pruneNarrationMap(parsedMap);
  const rawLast = typeof obj.lastNarrationSlug === 'string' ? obj.lastNarrationSlug : null;
  const lastNarrationSlug = resolveLatestSlug(narration, rawLast);

  const rawPrefs = obj.prefs && typeof obj.prefs === 'object' ? (obj.prefs as Record<string, unknown>) : {};
  const prefs: StoredPlaybackPrefs = {};
  const rate = Number(rawPrefs.playbackRate);
  if (Number.isFinite(rate) && rate >= 0.5 && rate <= 3) {
    prefs.playbackRate = rate;
  }
  const loop = rawPrefs.musicLoopMode as StoredMusicLoopMode;
  if (typeof loop === 'string' && VALID_LOOP_MODES.has(loop)) {
    prefs.musicLoopMode = loop;
  }
  const vol = Number(rawPrefs.volume);
  if (Number.isFinite(vol) && vol >= 0 && vol <= 1) {
    prefs.volume = Math.round(vol * 100) / 100;
  }

  return {
    version: PLAYBACK_STORAGE_VERSION,
    narration,
    lastNarrationSlug,
    prefs,
  };
}

export function loadPlaybackState(): StoredPlaybackState {
  if (typeof window === 'undefined') return createEmptyPlaybackState();
  try {
    const raw = window.localStorage.getItem(PLAYBACK_STORAGE_KEY);
    if (!raw) return createEmptyPlaybackState();
    return sanitizeStoredState(JSON.parse(raw));
  } catch {
    return createEmptyPlaybackState();
  }
}

export function savePlaybackState(state: StoredPlaybackState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLAYBACK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or storage restriction errors (private browsing / restricted WebView)
  }
}

export function upsertNarrationProgressInState(
  prev: StoredPlaybackState,
  slug: string,
  time: number,
  duration?: number,
  nowMs = Date.now()
): { state: StoredPlaybackState; changed: boolean } {
  if (!slug) return { state: prev, changed: false };
  const safeDuration =
    typeof duration === 'number' && Number.isFinite(duration) && duration > 0
      ? Math.round(duration * 10) / 10
      : prev.narration[slug]?.duration || 0;
  const roundedTime = Number.isFinite(time) && time >= 0 ? Math.round(time * 10) / 10 : 0;

  if (!isMeaningfulResumePosition(roundedTime, safeDuration > 0 ? safeDuration : undefined)) {
    if (!prev.narration[slug]) {
      return { state: prev, changed: false };
    }
    const nextMap = { ...prev.narration };
    delete nextMap[slug];
    return {
      state: {
        ...prev,
        narration: nextMap,
        lastNarrationSlug: resolveLatestSlug(
          nextMap,
          prev.lastNarrationSlug === slug ? null : prev.lastNarrationSlug
        ),
      },
      changed: true,
    };
  }

  const existing = prev.narration[slug];
  const nextEntry: StoredNarrationProgress = {
    time: roundedTime,
    duration: safeDuration,
    updatedAt: nowMs,
  };
  const nextMap = pruneNarrationMap({
    ...prev.narration,
    [slug]: nextEntry,
  });
  const changed =
    !existing ||
    Math.abs(existing.time - nextEntry.time) >= 0.5 ||
    existing.duration !== nextEntry.duration ||
    prev.lastNarrationSlug !== slug;

  return {
    state: {
      ...prev,
      narration: nextMap,
      lastNarrationSlug: slug,
    },
    changed,
  };
}

export function clearNarrationProgressInState(
  prev: StoredPlaybackState,
  slug: string
): { state: StoredPlaybackState; changed: boolean } {
  if (!slug || !prev.narration[slug]) return { state: prev, changed: false };
  const nextMap = { ...prev.narration };
  delete nextMap[slug];
  return {
    state: {
      ...prev,
      narration: nextMap,
      lastNarrationSlug: resolveLatestSlug(
        nextMap,
        prev.lastNarrationSlug === slug ? null : prev.lastNarrationSlug
      ),
    },
    changed: true,
  };
}

export function updatePlaybackPrefsInState(
  prev: StoredPlaybackState,
  patch: Partial<StoredPlaybackPrefs>
): { state: StoredPlaybackState; changed: boolean } {
  const nextPrefs: StoredPlaybackPrefs = { ...prev.prefs };
  let changed = false;

  if (typeof patch.playbackRate === 'number' && Number.isFinite(patch.playbackRate)) {
    if (nextPrefs.playbackRate !== patch.playbackRate) {
      nextPrefs.playbackRate = patch.playbackRate;
      changed = true;
    }
  }
  if (patch.musicLoopMode && VALID_LOOP_MODES.has(patch.musicLoopMode)) {
    if (nextPrefs.musicLoopMode !== patch.musicLoopMode) {
      nextPrefs.musicLoopMode = patch.musicLoopMode;
      changed = true;
    }
  }
  if (typeof patch.volume === 'number' && Number.isFinite(patch.volume)) {
    const clamped = Math.round(Math.max(0, Math.min(1, patch.volume)) * 100) / 100;
    if (nextPrefs.volume !== clamped) {
      nextPrefs.volume = clamped;
      changed = true;
    }
  }

  if (!changed) return { state: prev, changed: false };
  return {
    state: {
      ...prev,
      prefs: nextPrefs,
    },
    changed: true,
  };
}

export function getLatestResumableNarration(
  state: StoredPlaybackState
): ResumableNarrationItem | null {
  const slug = resolveLatestSlug(state.narration, state.lastNarrationSlug);
  if (!slug || !state.narration[slug]) return null;
  return {
    slug,
    ...state.narration[slug],
  };
}
