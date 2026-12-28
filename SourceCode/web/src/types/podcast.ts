export interface SiteConfig {
  title: string;
  enTitle: string;
  imprint?: string;
  volumeLabel?: string;
  tagline: string;
  description: string;
  author: string;
  email: string;
  secondaryEmail?: string;
  siteUrl: string;
  mainSiteUrl: string;
  feishuWikiUrl?: string;
  cfProject: string;
  cfDomain: string;
  cfAnalyticsToken?: string;
  language: string;
}

export interface Column {
  id: string;
  name: string;
  enName: string;
  description: string;
  order: number;
}

export interface EpisodeLyricsData {
  slug: string;
  lyrics: string;
  lyricTimings?: [start: number, end: number][];
  styleTags?: string;
  sunoUrl?: string;
}

export interface ThemeSongInfo {
  title: string;
  audioUrl?: string;
  audioBytes?: number;
  durationSec: number;
  signatureLine?: string;
  tempoLabel?: string;
  hasLyrics?: boolean;
  hasTimedLyrics?: boolean;
  lyricsUrl?: string;
  styleTags?: string;
  lyrics?: string;
  lyricTimings?: [start: number, end: number][];
  sunoUrl?: string;
}

export type CoverSignatureCorner = 'bottom-right' | 'bottom-left';

export interface EpisodeItem {
  slug: string;
  episodeNumber: number;
  title: string;
  column: string;
  summary: string;
  publishedAt: string;
  createdAt?: string;
  durationSec: number;
  chapterCount: number;
  feishuUrl?: string;
  isDemo?: boolean;
  audioBytes?: number;
  audioUrl: string;
  coverUrl: string;
  coverSmUrl?: string;
  coverHdUrl?: string;
  ogImageUrl?: string;
  coverSignatureCorner?: CoverSignatureCorner;
  coverPalette?: {
    primary: [number, number, number];
    secondary: [number, number, number];
  };
  transcriptUrl: string;
  themeSong?: ThemeSongInfo;
}

export interface CatalogData {
  generatedAt: string;
  site: SiteConfig;
  columns: Column[];
  episodes: EpisodeItem[];
}

export interface WordToken {
  w: string;
  s: number;
  e: number;
}

export interface Sentence {
  id: string;
  text: string;
  start: number;
  end: number;
  words?: WordToken[];
}

export interface Paragraph {
  id: string;
  sentences: Sentence[];
  continuesPrevious?: boolean;
}

export interface Chapter {
  id: string;
  title: string;
  start: number;
  end: number;
  paragraphs: Paragraph[];
}

export interface TranscriptData {
  slug: string;
  durationSec: number;
  chapters: Chapter[];
}

export interface ActiveTranscriptPosition {
  chapterId: string | null;
  paragraphId: string | null;
  sentenceId: string | null;
  wordIndex: number;
}

export type TrackMode = 'narration' | 'music';

export type SpatialFlightKind =
  | 'dive-into-painting'
  | 'emerge-from-painting'
  | 'pull-out-worlds'
  | 'pull-in-cinema';

export interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}
