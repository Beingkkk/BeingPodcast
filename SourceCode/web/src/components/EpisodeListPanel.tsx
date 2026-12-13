import { Play, Waveform } from '@phosphor-icons/react';
import { memo } from 'react';
import { formatEpisodeNumber, formatTime, resolveMediaUrl } from '../lib/media';
import type { Column, EpisodeItem } from '../types/podcast';

interface EpisodeListPanelProps {
  columns: Column[];
  episodes: EpisodeItem[];
  allEpisodeCount: number;
  episodeCountsByColumn: Record<string, number>;
  activeColumnId: string | null;
  selectedSlug: string | null;
  playingSlug: string | null;
  isPlaying: boolean;
  onSelectColumn: (columnId: string | null) => void;
  onSelectEpisode: (episode: EpisodeItem) => void;
}

export const EpisodeListPanel = memo(function EpisodeListPanel({
  columns,
  episodes,
  allEpisodeCount,
  episodeCountsByColumn,
  activeColumnId,
  selectedSlug,
  playingSlug,
  isPlaying,
  onSelectColumn,
  onSelectEpisode,
}: EpisodeListPanelProps) {
  const hasMultipleColumns = columns.length > 1;
  const columnsMap = new Map(columns.map((c) => [c.id, c]));

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* 极简下划线专栏筛选：仅配置 2 个及以上专栏时显示 */}
      <div
        className={`shrink-0 border-b border-white/[0.06] ${
          hasMultipleColumns ? 'px-5 pt-4 pb-0' : 'px-5 py-3.5'
        }`}
      >
        <div
          className={`flex items-center justify-between font-mono-tabular text-[10.5px] uppercase tracking-[0.18em] text-[#7B818E] ${
            hasMultipleColumns ? 'mb-2.5' : ''
          }`}
        >
          <span>PROGRAMS</span>
          <span>{episodes.length} EP</span>
        </div>

        {hasMultipleColumns && (
          <div className="flex items-center gap-5 overflow-x-auto" role="tablist" aria-label="专栏筛选">
            <button
              type="button"
              role="tab"
              aria-selected={!activeColumnId}
              onClick={() => onSelectColumn(null)}
              className={`whitespace-nowrap border-b-2 pb-2.5 text-xs font-medium transition-colors ${
                !activeColumnId
                  ? 'border-white text-[#F5F6F8]'
                  : 'border-transparent text-[#7B818E] hover:text-[#C9CDD6]'
              }`}
            >
              全部 ({allEpisodeCount})
            </button>

            {columns.map((col) => {
              const count = episodeCountsByColumn[col.id] ?? 0;
              const active = activeColumnId === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectColumn(col.id)}
                  className={`whitespace-nowrap border-b-2 pb-2.5 text-xs font-medium transition-colors ${
                    active
                      ? 'border-white text-[#F5F6F8]'
                      : 'border-transparent text-[#7B818E] hover:text-[#C9CDD6]'
                  }`}
                >
                  {col.name} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 通透独立滚动节目单：点击仅静默切换，不自动播放 */}
      <div className="flex-1 space-y-1 overflow-y-auto px-3 py-3 studio-scroll">
        {episodes.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[#7B818E]">
            {hasMultipleColumns && activeColumnId ? '该专栏暂时还没有已发布单集。' : '暂时还没有已发布单集。'}
          </div>
        ) : (
          episodes.map((ep) => {
            const col = hasMultipleColumns ? columnsMap.get(ep.column) : undefined;
            const isSelected = selectedSlug === ep.slug;
            const isThisPlaying = playingSlug === ep.slug && isPlaying;

            return (
              <button
                key={ep.slug}
                type="button"
                onClick={() => onSelectEpisode(ep)}
                className={`group relative flex w-full items-start gap-3.5 rounded-lg px-3 py-3 text-left transition-colors ${
                  isSelected
                    ? 'bg-white/[0.06]'
                    : 'bg-transparent hover:bg-white/[0.03]'
                }`}
              >
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-3 left-0 top-3 w-[2px] rounded-full bg-white"
                  />
                )}

                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-white/[0.04]">
                  {ep.coverUrl ? (
                    <img
                      src={resolveMediaUrl(ep.coverUrl)}
                      alt={ep.title}
                      width={48}
                      height={48}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#9AA3B5]">
                      <Waveform size={18} />
                    </div>
                  )}

                  {isThisPlaying ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                      <Waveform size={16} weight="bold" className="animate-pulse" />
                    </span>
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
                      <Play size={14} weight="fill" />
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular text-[11px] text-[#7B818E]">
                    <span className={isSelected ? 'font-semibold text-white' : 'text-[#9AA3B5]'}>
                      {formatEpisodeNumber(ep.episodeNumber)}
                    </span>
                    {col && (
                      <>
                        <span>·</span>
                        <span className="font-sans text-[#9AA3B5]">{col.name}</span>
                      </>
                    )}
                    <span>·</span>
                    <span>{formatTime(ep.durationSec)}</span>
                  </div>

                  <h3
                    className={`mt-1 line-clamp-2 text-[13.5px] leading-[1.55] tracking-[0.015em] ${
                      isSelected
                        ? 'font-medium text-[#F5F6F8]'
                        : 'font-normal text-[#C9CDD6] group-hover:text-white'
                    }`}
                  >
                    {ep.title}
                  </h3>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
});
