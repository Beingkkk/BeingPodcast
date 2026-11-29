import { Info, Playlist, Rss } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import type { Column, SiteConfig } from '../types/podcast';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  site?: SiteConfig;
  columns?: Column[];
  episodeCount?: number;
  isPlaying?: boolean;
  onOpenDrawer?: () => void;
  onOpenAbout?: () => void;
}

export function Header({
  site,
  episodeCount = 0,
  isPlaying = false,
  onOpenDrawer,
  onOpenAbout,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-16 shrink-0 border-b border-[#FFF8EE]/[0.07] bg-[#111010]/80 backdrop-blur-md lg:hidden">
      <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {onOpenDrawer && (
            <button
              type="button"
              onClick={onOpenDrawer}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-[#F5F6F8] transition-colors hover:border-white/25 hover:bg-white/[0.08]"
              aria-label="打开节目单"
            >
              <Playlist size={15} weight="bold" className="text-[#C9CDD6]" />
              <span>节目单</span>
              {episodeCount > 0 && (
                <span className="font-mono-tabular text-[11px] text-[#7B818E]">
                  {episodeCount}
                </span>
              )}
              {isPlaying && (
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              )}
            </button>
          )}

          <Link
            to="/"
            className="min-w-0 transition-opacity hover:opacity-90"
            aria-label={site?.title || 'Being 声场'}
          >
            <BrandLogo
              size="md"
              title={site?.title || 'Being 声场'}
              subtitle="BEING SOUNDFIELD"
            />
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onOpenAbout ? (
            <button
              type="button"
              onClick={onOpenAbout}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 text-xs font-medium text-[#C9CDD6] transition-colors hover:border-white/25 hover:text-white"
            >
              <Info size={13} weight="bold" />
              <span>关于</span>
            </button>
          ) : (
            <Link
              to="/about"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 text-xs font-medium text-[#C9CDD6] transition-colors hover:border-white/25 hover:text-white"
            >
              <Info size={13} weight="bold" />
              <span>关于</span>
            </Link>
          )}

          <a
            href="/rss.xml"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 text-xs font-medium text-[#C9CDD6] transition-colors hover:border-white/25 hover:text-white"
            aria-label="RSS 订阅"
          >
            <Rss size={13} weight="bold" />
            <span>RSS</span>
          </a>
        </div>
      </div>
    </header>
  );
}
