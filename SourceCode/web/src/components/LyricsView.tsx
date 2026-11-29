import { MusicNotes, Waveform } from '@phosphor-icons/react';

interface LyricsViewProps {
  title?: string;
  lyrics?: string;
  hasAudio: boolean;
  lampOn?: boolean;
  onBackToNarration: () => void;
}

interface LyricSection {
  id: string;
  tag?: string;
  lines: string[];
}

function parseLyricSections(rawLyrics: string): LyricSection[] {
  const normalized = rawLyrics.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const sections: LyricSection[] = [];
  let current: LyricSection = { id: 'sec-0', lines: [] };
  let idx = 0;

  const pushCurrent = () => {
    if (current.tag || current.lines.length > 0) {
      sections.push(current);
    }
  };

  for (const rawLine of normalized.split('\n')) {
    const line = rawLine.trim();
    const tagMatch = line.match(/^\[([^\]]+)\]$/);
    if (tagMatch) {
      pushCurrent();
      idx += 1;
      current = { id: `sec-${idx}`, tag: tagMatch[1].trim(), lines: [] };
      continue;
    }

    if (!line) {
      if (!current.tag && current.lines.length > 0) {
        pushCurrent();
        idx += 1;
        current = { id: `sec-${idx}`, lines: [] };
      }
      continue;
    }

    current.lines.push(line);
  }

  pushCurrent();
  return sections;
}

export function LyricsView({
  title,
  lyrics,
  hasAudio,
  lampOn = true,
  onBackToNarration,
}: LyricsViewProps) {
  const sections = parseLyricSections(lyrics || '');

  if (sections.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-[#9AA3B5]">
          <MusicNotes size={20} />
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#DCE3EE]">这个节目暂没有音乐表达</p>
          {title && <p className="text-xs text-[#7B818E]">{title}</p>}
        </div>
        <button
          type="button"
          onClick={onBackToNarration}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-1.5 text-xs font-medium text-[#F5F6F8] transition-colors hover:border-white/35 hover:bg-white/[0.1]"
        >
          <Waveform size={14} weight="bold" />
          <span>切回朗读</span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="relative flex-1 overflow-y-auto pt-5 pb-10 pr-1 studio-scroll">
        {!hasAudio && (
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-1.5 text-xs text-[#9AA3B5]">
            <MusicNotes size={13} />
            <span>这个节目暂没有音乐表达</span>
          </div>
        )}

        <div
          className={`max-w-[66ch] space-y-7 transition-opacity duration-500 ${
            lampOn ? 'opacity-100' : 'opacity-45 hover:opacity-95'
          }`}
        >
          {sections.map((section) => (
            <div key={section.id} className="space-y-2">
              {section.tag && (
                <div className="font-mono-tabular text-[10.5px] uppercase tracking-[0.22em] text-[#6B7280]">
                  {section.tag}
                </div>
              )}
              <div className="space-y-1.5 font-editorial text-[17px] leading-[2.08] tracking-[0.035em] text-[#C9CDD6] sm:text-[17.5px]">
                {section.lines.map((line, lineIdx) => (
                  <p key={`${section.id}-${lineIdx}`}>{line}</p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
