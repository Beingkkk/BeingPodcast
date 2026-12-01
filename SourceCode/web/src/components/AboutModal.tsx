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

        <div className="mt-5 space-y-4 font-editorial text-[16px] leading-[1.95] tracking-[0.03em] text-[#C9CDD6]">
          <p>
            懂业务、能拆解、会架构——用 AI 放大工程落地能力，交付可信、可靠的结果。这里是 Being 的个人声音播客与对齐文字稿档案库，把深度长文转化为可听、可检索、可实时跟随阅读的深夜声音现场。
          </p>
          <p className="text-[15px] text-[#9AA3B5]">
            每期内容源自一手沉淀的工程与思考长文，经听觉化口语打磨后，由个人克隆音色合成旁白并生成词级时间轴，搭配契合情绪的纯音乐 BGM 与侧链闪避混音输出，支持点击任意一句精准跳播。
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-start justify-between gap-5 border-t border-white/[0.08] pt-5">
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
