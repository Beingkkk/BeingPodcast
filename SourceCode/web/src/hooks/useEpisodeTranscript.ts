import { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../lib/media';
import type { EpisodeItem, TranscriptData } from '../types/podcast';

const MAX_TRANSCRIPT_CACHE = 24;
const transcriptCache = new Map<string, TranscriptData>();
const inflightTranscripts = new Map<string, Promise<TranscriptData>>();

function getCachedTranscript(cacheKey: string): TranscriptData | null {
  const hit = transcriptCache.get(cacheKey);
  if (!hit) return null;
  // Refresh LRU recency
  transcriptCache.delete(cacheKey);
  transcriptCache.set(cacheKey, hit);
  return hit;
}

function putCachedTranscript(cacheKey: string, data: TranscriptData): void {
  if (transcriptCache.has(cacheKey)) {
    transcriptCache.delete(cacheKey);
  }
  while (transcriptCache.size >= MAX_TRANSCRIPT_CACHE) {
    const oldest = transcriptCache.keys().next().value;
    if (!oldest) break;
    transcriptCache.delete(oldest);
  }
  transcriptCache.set(cacheKey, data);
}

function fetchEpisodeTranscript(resolvedUrl: string): Promise<TranscriptData> {
  const cached = getCachedTranscript(resolvedUrl);
  if (cached) return Promise.resolve(cached);

  const inflight = inflightTranscripts.get(resolvedUrl);
  if (inflight) return inflight;

  const promise = fetch(resolvedUrl)
    .then((res) => {
      if (!res.ok) throw new Error(`加载正文失败 (${res.status})`);
      return res.json() as Promise<TranscriptData>;
    })
    .then((data) => {
      putCachedTranscript(resolvedUrl, data);
      return data;
    })
    .finally(() => {
      inflightTranscripts.delete(resolvedUrl);
    });

  inflightTranscripts.set(resolvedUrl, promise);
  return promise;
}

/**
 * Shared bounded LRU (24 episodes) transcript loader keyed by versioned `resolvedUrl`
 * with in-flight request deduplication. Performs zero network requests when `enabled` is false.
 */
export function useEpisodeTranscript(
  episode: EpisodeItem | null,
  enabled = true
): { transcript: TranscriptData | null; loading: boolean; error: string | null } {
  const transcriptUrl = enabled ? episode?.transcriptUrl || '' : '';
  const resolvedUrl = transcriptUrl ? resolveMediaUrl(transcriptUrl) : '';
  const syncHit = resolvedUrl ? getCachedTranscript(resolvedUrl) : null;

  const [fetched, setFetched] = useState<{
    url: string;
    data: TranscriptData | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!enabled || !resolvedUrl || syncHit) return;
    let active = true;
    fetchEpisodeTranscript(resolvedUrl)
      .then((data) => {
        if (active) {
          setFetched({ url: resolvedUrl, data, error: null });
        }
      })
      .catch((err: Error) => {
        if (active) {
          setFetched({ url: resolvedUrl, data: null, error: err.message || '正文加载失败' });
        }
      });
    return () => {
      active = false;
    };
  }, [enabled, resolvedUrl, syncHit]);

  if (!enabled || !resolvedUrl) {
    return { transcript: null, loading: false, error: null };
  }
  if (syncHit) {
    return { transcript: syncHit, loading: false, error: null };
  }
  if (fetched && fetched.url === resolvedUrl) {
    return { transcript: fetched.data, loading: false, error: fetched.error };
  }
  return { transcript: null, loading: true, error: null };
}
