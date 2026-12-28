import type { Page } from '@playwright/test';

export interface CatalogEpisode {
  slug: string;
  episodeNumber: number;
  title: string;
  publishedAt: string;
  createdAt?: string;
  coverSignatureCorner?: 'bottom-right' | 'bottom-left';
  themeSong?: {
    title: string;
    audioUrl?: string;
    hasLyrics?: boolean;
    hasTimedLyrics?: boolean;
    lyricsUrl?: string;
    lyrics?: string;
    lyricTimings?: [number, number][];
  };
}

export interface CatalogPayload {
  episodes: CatalogEpisode[];
}

export async function resolveEpisodeLyricsForTest(
  page: Page,
  ep: CatalogEpisode
): Promise<{ lyrics?: string; lyricTimings?: [number, number][] }> {
  if (ep.themeSong?.lyrics || ep.themeSong?.lyricTimings?.length) {
    return {
      lyrics: ep.themeSong.lyrics,
      lyricTimings: ep.themeSong.lyricTimings,
    };
  }
  if (!ep.themeSong?.lyricsUrl) return {};
  const res = await page.request.get(ep.themeSong.lyricsUrl);
  if (!res.ok()) return {};
  return (await res.json()) as { lyrics?: string; lyricTimings?: [number, number][] };
}

export function formatExpectedDotDate(ep: Pick<CatalogEpisode, 'createdAt' | 'publishedAt'>): string {
  const m = String(ep.createdAt || ep.publishedAt || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : '';
}
