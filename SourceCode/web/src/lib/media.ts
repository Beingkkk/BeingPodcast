import type { ActiveTranscriptPosition, Sentence, TranscriptData } from '../types/podcast';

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
  return `EP ${String(num).padStart(2, '0')}`;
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
