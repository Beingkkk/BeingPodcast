import { ArrowSquareOut, EnvelopeSimple, X } from '@phosphor-icons/react';
import { useEffect } from 'react';
import type { SiteConfig } from '../types/podcast';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  site?: SiteConfig;
}

export function AboutModal({ open, onClose, site }: AboutModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
    >
      <div
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-[#FFF8EE]/10 bg-[#161514]/95 p-5 text-[#F5F3EF] shadow-2xl studio-scroll sm:p-9"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#C9CDD6] transition-colors hover:border-white/30 hover:text-white"
          aria-label="关闭关于弹窗"
        >
          <X size={16} weight="bold" />
        </button>

        <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.22em] text-[#9AA3B5]">
          BEING SOUNDFIELD
        </p>
        <h2
          id="about-modal-title"
          className="mt-2.5 text-2xl font-medium tracking-[0.02em] text-[#F5F6F8]"
        >
          {site?.title || 'Being 声场'}
        </h2>

        <div className="mt-4 space-y-3 font-editorial text-[15px] leading-[1.85] tracking-[0.03em] text-[#C9CDD6] sm:mt-5 sm:space-y-4 sm:text-[16px] sm:leading-[1.95]">
          <p>
            AI 走得很快，让人兴奋，也偶尔让人找不到落脚点。这里不急着给时代下宏大结论，只是诚实记下我与 AI 并肩做事时的思考、微光、孤独与乐趣。
          </p>
          <p>
            每一期从一篇亲手写下的文字出发，用我的声音轻轻读出来，再配一首接住文字之外余韵的同情绪歌曲。你可以开着灯随文字慢慢看，也可以随时拉灭书房的灯，在安静的声场里听一会儿。
          </p>
          <p className="text-[14px] text-[#9AA3B5] sm:text-[15px]">
            我是 Being，平时写架构、做工程落地，空余时间在这里养着自己的表达世界。期待下篇再遇，一起探索 AI 时代的乐趣。
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-start justify-between gap-4 border-t border-white/[0.08] pt-4 sm:mt-6 sm:gap-5 sm:pt-5">
          <div className="flex flex-col items-start gap-2">
            <a
              href="https://www.being.net.ai/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#F5F3EF] px-5 text-xs font-semibold text-[#111010] transition-colors hover:bg-white"
            >
              <span>访问个人主站</span>
              <ArrowSquareOut size={15} weight="bold" />
            </a>

            <a
              href="mailto:15196392867@163.com"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-5 text-xs font-medium text-[#F5F6F8] transition-colors hover:border-white/35 hover:bg-white/[0.08]"
            >
              <EnvelopeSimple size={15} weight="bold" className="text-[#C9CDD6]" />
              <span>15196392867@163.com</span>
            </a>
          </div>
          <figure className="grid justify-items-start gap-2 text-xs text-[#C9CDD6]">
            <img src="/wx-qr.jpg" alt="Being 的微信公众号二维码" width={132} height={132} className="rounded-md" />
            <figcaption>微信扫码关注公众号</figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}
