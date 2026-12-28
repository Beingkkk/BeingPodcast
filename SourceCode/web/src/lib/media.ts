import type { ActiveTranscriptPosition, EpisodeItem, EpisodeLyricsData, Sentence, TranscriptData } from '../types/podcast';

/**
 * Resolve media asset URLs cleanly for both local Pages hosting and external R2 buckets.
 */
export function resolveMediaUrl(assetPath: string): string {
  if (!assetPath) return '';
  if (/^https?:\/\//i.test(assetPath)) return assetPath;
  const base = (import.meta.env.VITE_MEDIA_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';
  const normalized = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  return `${base}${normalized}`;
}

/**
 * Resolve episode cover URL aligned with index.html media-matched preloads:
 * compact mobile (< 768px) uses <=512px `cover-sm.webp` when available; desktop uses 768px `cover.webp`.
 */
export function resolveEpisodeCoverUrl(
  episode: Pick<EpisodeItem, 'coverUrl' | 'coverSmUrl'> | null | undefined,
  preferCompact = false
): string | undefined {
  if (!episode) return undefined;
  const chosen = preferCompact && episode.coverSmUrl ? episode.coverSmUrl : episode.coverUrl;
  return chosen ? resolveMediaUrl(chosen) : undefined;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatEpisodeNumber(num: number): string {
  return `NO. ${String(num).padStart(2, '0')}`;
}

export function formatPadNumber(num: number): string {
  return String(num).padStart(2, '0');
}

/**
 * Format an episode's Feishu creation date (or publishedAt fallback) into
 * editorial dotted notation (YYYY.MM.DD) without host-timezone drift.
 */
export function formatEpisodeDate(
  episode: Pick<EpisodeItem, 'createdAt' | 'publishedAt'> | null | undefined
): string {
  const raw = String(episode?.createdAt || episode?.publishedAt || '').trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return '';
  return `${match[1]}.${match[2]}.${match[3]}`;
}

/**
 * Format an episode's creation year into a classic painter's short corner year ('26).
 */
export function formatEpisodeShortYear(
  episode: Pick<EpisodeItem, 'createdAt' | 'publishedAt'> | null | undefined
): string {
  const raw = String(episode?.createdAt || episode?.publishedAt || '').trim();
  const match = raw.match(/^(\d{4})-/);
  if (!match) return '';
  return `'${match[1].slice(-2)}`;
}

/**
 * Build a precise human-readable tooltip from createdAt (to minute) or publishedAt.
 */
export function formatEpisodeDateTimeTooltip(
  episode: Pick<EpisodeItem, 'createdAt' | 'publishedAt'> | null | undefined
): string {
  const created = String(episode?.createdAt || '').trim();
  const dtMatch = created.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  if (dtMatch) {
    return `写于 ${dtMatch[1]} ${dtMatch[2]}`;
  }
  const dateOnly = String(episode?.publishedAt || created).match(/^(\d{4}-\d{2}-\d{2})/);
  return dateOnly ? `写于 ${dateOnly[1]}` : '';
}

const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/**
 * Format 1 -> 「第一回」, 6 -> 「第六回」 for the Japanese-style vertical Obi book strip.
 */
export function formatChineseChapter(num: number): string {
  const n = Math.max(1, Math.floor(num || 1));
  if (n <= 9) return `第${CN_DIGITS[n]}回`;
  if (n === 10) return '第十回';
  if (n < 20) return `第十${CN_DIGITS[n % 10]}回`;
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return `第${CN_DIGITS[tens]}十${ones ? CN_DIGITS[ones] : ''}回`;
}

const lyricLinesCache = new Map<string, string[]>();

/**
 * Extract pure lyric text lines (excluding [Verse]/[Chorus] headers).
 */
export function extractLyricLines(rawLyrics?: string): string[] {
  if (!rawLyrics) return [];
  const cached = lyricLinesCache.get(rawLyrics);
  if (cached) return cached;
  const parsed = rawLyrics
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => Boolean(line) && !/^\[[^\]]+\]$/.test(line));
  if (lyricLinesCache.size > 64) {
    lyricLinesCache.clear();
  }
  lyricLinesCache.set(rawLyrics, parsed);
  return parsed;
}

export function hasEpisodeLyrics(episode: EpisodeItem | null | undefined): boolean {
  if (!episode?.themeSong) return false;
  return Boolean(
    episode.themeSong.hasLyrics ||
      episode.themeSong.lyricsUrl ||
      episode.themeSong.lyrics?.trim()
  );
}

export function hasEpisodeTimedLyrics(episode: EpisodeItem | null | undefined): boolean {
  if (!episode?.themeSong?.audioUrl) return false;
  return Boolean(
    episode.themeSong.hasTimedLyrics || episode.themeSong.lyricTimings?.length
  );
}

/**
 * Pick one poetic signature lyric line (preferring the first line of [Chorus], excluding [Pre-Chorus])
 * to float quietly beneath the featured album sleeve when idle.
 */
export function getSignatureLyricLine(episode: EpisodeItem): string {
  const precomputed = episode.themeSong?.signatureLine?.trim();
  if (precomputed) return precomputed;
  const raw = episode.themeSong?.lyrics;
  if (!raw) return episode.summary || '';
  const lines = raw.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim());
  let inChorus = false;
  for (const line of lines) {
    if (!line) continue;
    if (/^\[[^\]]+\]$/.test(line)) {
      inChorus = /^\[(?:final\s+)?chorus\]$/i.test(line);
      continue;
    }
    if (inChorus) return line;
  }
  const all = extractLyricLines(raw);
  return all[0] || episode.summary || '';
}

export const LYRIC_INTERLUDE_GAP_SEC = 5;
export const LYRIC_HOLD_TAIL_SEC = 1.6;

export type LyricTimingPhase = 'intro' | 'singing' | 'hold' | 'interlude' | 'outro';

export interface LyricTimingState {
  phase: LyricTimingPhase;
  lineIndex: number;
}

export interface ActiveLyricState extends LyricTimingState {
  text: string | null;
}

/**
 * Resolve the playback phase across lyric timestamps:
 * - Short pauses between lines (< LYRIC_INTERLUDE_GAP_SEC) hold the previous line continuously.
 * - Long instrumental interludes (>= LYRIC_INTERLUDE_GAP_SEC) and outro hold briefly (LYRIC_HOLD_TAIL_SEC)
 *   before transitioning to a quiet breathing indicator.
 * - Instrumental intro before the first line yields the intro breathing state without falling back to chorus/title.
 */
export function resolveLyricTimingState(
  timings: readonly [number, number][] | undefined,
  currentTime: number
): LyricTimingState | null {
  if (!timings?.length) return null;
  if (!Number.isFinite(currentTime) || currentTime < timings[0][0]) {
    return { phase: 'intro', lineIndex: -1 };
  }

  let lo = 0;
  let hi = timings.length - 1;
  let prevIdx = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (timings[mid][0] <= currentTime) {
      prevIdx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  const [, prevEnd] = timings[prevIdx];
  if (currentTime < prevEnd) {
    return { phase: 'singing', lineIndex: prevIdx };
  }

  const elapsedSinceEnd = currentTime - prevEnd;
  if (prevIdx === timings.length - 1) {
    if (elapsedSinceEnd <= LYRIC_HOLD_TAIL_SEC) {
      return { phase: 'hold', lineIndex: prevIdx };
    }
    return { phase: 'outro', lineIndex: -1 };
  }

  const nextStart = timings[prevIdx + 1][0];
  const gap = nextStart - prevEnd;
  if (gap < LYRIC_INTERLUDE_GAP_SEC || elapsedSinceEnd <= LYRIC_HOLD_TAIL_SEC) {
    return { phase: 'hold', lineIndex: prevIdx };
  }

  return { phase: 'interlude', lineIndex: -1 };
}

/**
 * Resolve the semantic lyric phase and active text at a given playback timestamp.
 * Accepts optional lazy-loaded `EpisodeLyricsData` when lyrics are externalized from `catalog.json`.
 * Returns null only when the episode lacks a valid synced lyric timeline.
 */
export function resolveActiveLyricState(
  episode: EpisodeItem,
  currentTime: number,
  lyricsOverride?: EpisodeLyricsData | null
): ActiveLyricState | null {
  const timings = lyricsOverride?.lyricTimings ?? episode.themeSong?.lyricTimings;
  const rawLyrics = lyricsOverride?.lyrics ?? episode.themeSong?.lyrics;
  const lines = extractLyricLines(rawLyrics);
  if (!timings?.length || timings.length !== lines.length) return null;
  const state = resolveLyricTimingState(timings, currentTime);
  if (!state) return null;
  return {
    ...state,
    text: state.lineIndex >= 0 ? lines[state.lineIndex] : null,
  };
}

/**
 * Resolve the currently displayed lyric line (including short inter-line holds) at a given playback timestamp.
 */
export function getActiveLyricLine(
  episode: EpisodeItem,
  currentTime: number,
  lyricsOverride?: EpisodeLyricsData | null
): string | null {
  return resolveActiveLyricState(episode, currentTime, lyricsOverride)?.text ?? null;
}

/**
 * Sort chapters/tracks in book order (01 -> N): ascending by episodeNumber,
 * breaking ties by publishedAt ascending.
 */
export function sortEpisodesChronological(episodes: EpisodeItem[]): EpisodeItem[] {
  return episodes.slice().sort((a, b) => {
    const numDiff = (a.episodeNumber || 0) - (b.episodeNumber || 0);
    if (numDiff !== 0) return numDiff;
    return (a.publishedAt || '').localeCompare(b.publishedAt || '');
  });
}

interface FlatSentence {
  chapterId: string;
  paragraphId: string;
  sentence: Sentence;
}

const flatCache = new WeakMap<TranscriptData, FlatSentence[]>();

export function flattenSentences(transcript: TranscriptData): FlatSentence[] {
  const cached = flatCache.get(transcript);
  if (cached) return cached;
  const list: FlatSentence[] = [];
  for (const ch of transcript.chapters) {
    for (const para of ch.paragraphs) {
      for (const sent of para.sentences) {
        list.push({ chapterId: ch.id, paragraphId: para.id, sentence: sent });
      }
    }
  }
  flatCache.set(transcript, list);
  return list;
}

/**
 * Binary-search the active chapter, sentence, and word token for a given playback timestamp.
 */
export function findActivePosition(
  transcript: TranscriptData | null,
  currentTime: number
): ActiveTranscriptPosition {
  if (!transcript || transcript.chapters.length === 0) {
    return { chapterId: null, paragraphId: null, sentenceId: null, wordIndex: -1 };
  }

  const items = flattenSentences(transcript);
  if (items.length === 0) {
    return { chapterId: null, paragraphId: null, sentenceId: null, wordIndex: -1 };
  }

  let lo = 0;
  let hi = items.length - 1;
  let matchIdx = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = items[mid].sentence;
    if (currentTime < s.start) {
      hi = mid - 1;
    } else if (currentTime > s.end) {
      lo = mid + 1;
    } else {
      matchIdx = mid;
      break;
    }
  }

  // During inter-sentence pauses, retain the nearest preceding sentence until next begins
  if (matchIdx === -1) {
    if (currentTime < items[0].sentence.start) {
      return {
        chapterId: transcript.chapters[0].id,
        paragraphId: null,
        sentenceId: null,
        wordIndex: -1,
      };
    }
    matchIdx = Math.max(0, Math.min(items.length - 1, hi));
  }

  const hit = items[matchIdx];
  let wordIndex = -1;
  const words = hit.sentence.words;
  if (words && words.length > 0 && currentTime >= hit.sentence.start && currentTime <= hit.sentence.end + 0.1) {
    for (let i = 0; i < words.length; i += 1) {
      if (currentTime >= words[i].s) {
        wordIndex = i;
      } else {
        break;
      }
    }
  }

  return {
    chapterId: hit.chapterId,
    paragraphId: hit.paragraphId,
    sentenceId: hit.sentence.id,
    wordIndex,
  };
}
