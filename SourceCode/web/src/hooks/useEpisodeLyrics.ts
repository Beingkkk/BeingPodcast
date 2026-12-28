import { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../lib/media';
import type { EpisodeItem, EpisodeLyricsData } from '../types/podcast';

const MAX_LYRICS_CACHE = 24;
const lyricsCache = new Map<string, EpisodeLyricsData>();
const inflightLyrics = new Map<string, Promise<EpisodeLyricsData | null>>();

function getCachedLyrics(cacheKey: string): EpisodeLyricsData | null {
  const hit = lyricsCache.get(cacheKey);
  if (!hit) return null;
  // Refresh LRU recency
  lyricsCache.delete(cacheKey);
  lyricsCache.set(cacheKey, hit);
  return hit;
}

function putCachedLyrics(cacheKey: string, data: EpisodeLyricsData): void {
  if (lyricsCache.has(cacheKey)) {
    lyricsCache.delete(cacheKey);
  }
  while (lyricsCache.size >= MAX_LYRICS_CACHE) {
    const oldest = lyricsCache.keys().next().value;
    if (!oldest) break;
    lyricsCache.delete(oldest);
  }
  lyricsCache.set(cacheKey, data);
}

function getInlineLyrics(episode: EpisodeItem | null): EpisodeLyricsData | null {
  const song = episode?.themeSong;
  if (!episode || !song?.lyrics) return null;
  return {
    slug: episode.slug,
    lyrics: song.lyrics,
    ...(song.lyricTimings ? { lyricTimings: song.lyricTimings } : {}),
    ...(song.styleTags ? { styleTags: song.styleTags } : {}),
    ...(song.sunoUrl ? { sunoUrl: song.sunoUrl } : {}),
  };
}

function fetchEpisodeLyrics(lyricsUrl: string): Promise<EpisodeLyricsData | null> {
  const resolved = resolveMediaUrl(lyricsUrl);
  const cached = getCachedLyrics(resolved);
  if (cached) return Promise.resolve(cached);

  const inflight = inflightLyrics.get(resolved);
  if (inflight) return inflight;

  const promise = fetch(resolved)
    .then((res) => (res.ok ? (res.json() as Promise<EpisodeLyricsData>) : null))
    .then((data) => {
      if (data && typeof data.lyrics === 'string') {
        putCachedLyrics(resolved, data);
        return data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inflightLyrics.delete(resolved);
    });

  inflightLyrics.set(resolved, promise);
  return promise;
}

/**
 * Lazily load externalized `/media/<slug>/lyrics.json` with a bounded 24-episode LRU cache
 * and request deduplication. Falls back seamlessly to inline `episode.themeSong.lyrics`
 * when present, and performs zero network requests when `enabled` is false.
 */
export function useEpisodeLyrics(
  episode: EpisodeItem | null,
  enabled = true
): { lyricsData: EpisodeLyricsData | null; loading: boolean } {
  const inline = enabled ? getInlineLyrics(episode) : null;
  const lyricsUrl = enabled && !inline ? episode?.themeSong?.lyricsUrl || '' : '';
  const resolvedUrl = lyricsUrl ? resolveMediaUrl(lyricsUrl) : '';
  const syncHit = inline || (resolvedUrl ? getCachedLyrics(resolvedUrl) : null);

  const [fetched, setFetched] = useState<{ url: string; data: EpisodeLyricsData | null } | null>(
    null
  );

  useEffect(() => {
    if (!enabled || !resolvedUrl || syncHit) return;
    let active = true;
    fetchEpisodeLyrics(lyricsUrl).then((data) => {
      if (active) {
        setFetched({ url: resolvedUrl, data });
      }
    });
    return () => {
      active = false;
    };
  }, [enabled, lyricsUrl, resolvedUrl, syncHit]);

  if (!enabled) {
    return { lyricsData: null, loading: false };
  }
  if (syncHit) {
    return { lyricsData: syncHit, loading: false };
  }
  if (!resolvedUrl) {
    return { lyricsData: null, loading: false };
  }
  if (fetched && fetched.url === resolvedUrl) {
    return { lyricsData: fetched.data, loading: false };
  }
  return { lyricsData: null, loading: true };
}
