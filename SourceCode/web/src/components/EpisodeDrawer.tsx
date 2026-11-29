import { X } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect } from 'react';

interface EpisodeDrawerProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export function EpisodeDrawer({ open, onClose, children }: EpisodeDrawerProps) {
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="播客节目单"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-[86vw] max-w-[340px] flex-col border-r border-[#FFF8EE]/[0.08] bg-[#141313]/95 backdrop-blur-md shadow-2xl">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#FFF8EE]/[0.07] px-5">
          <span className="text-sm font-semibold tracking-tight text-[#F5F6F8]">节目单</span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#C9CDD6] transition-colors hover:border-white/30 hover:text-white"
            aria-label="关闭节目单"
          >
            <X size={15} weight="bold" />
          </button>
        </div>

        <div className="min-h-0 flex-1">{children}</div>
      </aside>
    </div>
  );
}
