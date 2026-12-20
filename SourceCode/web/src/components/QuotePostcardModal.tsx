import { Check, Copy, DownloadSimple, X } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { CoverPalette } from '../lib/coverPalette';
import {
  copyPostcardImageToClipboard,
  renderQuotePostcard,
  type QuotePostcardResult,
} from '../lib/quotePostcard';
import type { EpisodeItem } from '../types/podcast';

interface QuotePostcardModalProps {
  open: boolean;
  quote: string;
  episode: EpisodeItem | null;
  coverUrl?: string;
  palette?: CoverPalette;
  siteTitle?: string;
  onClose: () => void;
}

/**
 * 暗房油画金句画签预览弹层：
 * 仅在用户点击双击金句轻提示中的「存为画签」后按需懒加载渲染 `1080×1440` PNG 画签，
 * 支持一键下载原图或复制图片到剪贴板。
 */
export const QuotePostcardModal = memo(function QuotePostcardModal({
  open,
  quote,
  episode,
  coverUrl,
  palette,
  siteTitle,
  onClose,
}: QuotePostcardModalProps) {
  const reduced = Boolean(useReducedMotion());
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [result, setResult] = useState<QuotePostcardResult | null>(null);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'fallback'>('idle');

  useEffect(() => {
    if (!open || !episode || !quote.trim()) {
      setResult(null);
      setError(null);
      setCopyStatus('idle');
      return;
    }

    let cancelled = false;
    setRendering(true);
    setError(null);
    setCopyStatus('idle');

    void renderQuotePostcard({
      quote,
      episode,
      coverUrl,
      palette,
      siteTitle,
    })
      .then((res) => {
        if (!cancelled) {
          setResult(res);
          setRendering(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message || '画签生成失败，请重试');
          setRendering(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, quote, episode, coverUrl, palette, siteTitle]);

  useEffect(() => {
    if (!open) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      const prev = prevFocusRef.current;
      if (prev && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [open]);

  const handleDownload = useCallback(() => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = result.dataUrl;
    link.download = result.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, [result]);

  const handleCopyImage = useCallback(() => {
    if (!result) return;
    void copyPostcardImageToClipboard(result.blob).then((ok) => {
      setCopyStatus(ok ? 'copied' : 'fallback');
      window.setTimeout(() => setCopyStatus('idle'), 2400);
    });
  }, [result]);

  return (
    <AnimatePresence>
      {open && episode && (
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="暗房油画金句画签"
          data-testid="quote-postcard-modal"
          data-no-canvas-dblclick="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.24 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050609]/84 p-4 backdrop-blur-xl focus:outline-none sm:p-6"
        >
          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: reduced ? 0.01 : 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92dvh] w-full max-w-[440px] flex-col items-center rounded-2xl border border-white/14 bg-[#0D0F14]/96 p-5 shadow-[0_36px_100px_-24px_rgba(0,0,0,0.95)]"
          >
            <div className="flex w-full items-center justify-between gap-2 pb-3.5">
              <div>
                <p className="font-num-tabular text-[9.5px] uppercase tracking-[0.22em] text-[#D4AF6A]/85">
                  DARKROOM POSTCARD · 1080×1440
                </p>
                <p className="mt-0.5 font-editorial text-sm text-[#F5F2EB]/90">
                  带走这一枚暗房油画画签
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭画签预览"
                data-testid="quote-postcard-close"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/14 bg-white/[0.04] text-[#F5F2EB]/72 transition-colors hover:border-white/45 hover:text-white"
              >
                <X size={14} weight="bold" />
              </button>
            </div>

            <div className="relative flex w-full items-center justify-center overflow-hidden rounded-lg border border-white/12 bg-[#08090C]">
              {rendering ? (
                <div className="flex aspect-[3/4] w-full max-h-[62dvh] flex-col items-center justify-center gap-2.5 text-xs text-[#F5F2EB]/55">
                  <span className="h-4 w-4 animate-pulse rounded-full bg-[#D4AF6A]/65" />
                  <span>正在暗房显影油画画签...</span>
                </div>
              ) : error ? (
                <div className="flex aspect-[3/4] w-full max-h-[62dvh] items-center justify-center px-6 text-center text-xs text-rose-300/85">
                  {error}
                </div>
              ) : result ? (
                <img
                  src={result.dataUrl}
                  alt={`暗房画签：${quote}`}
                  data-testid="quote-postcard-preview"
                  className="max-h-[62dvh] w-auto object-contain select-none"
                />
              ) : null}
            </div>

            <div className="mt-4 flex w-full flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={!result || rendering}
                onClick={handleDownload}
                data-testid="download-postcard-btn"
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#F5F2EB] px-4 text-xs font-medium text-[#0E0F12] transition-all hover:bg-white active:scale-[0.98] disabled:opacity-45"
              >
                <DownloadSimple size={14} weight="bold" />
                <span>下载画签 PNG</span>
              </button>

              <button
                type="button"
                disabled={!result || rendering}
                onClick={handleCopyImage}
                data-testid="copy-postcard-btn"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-white/18 bg-white/[0.05] px-4 text-xs font-medium text-[#F5F2EB] transition-all hover:border-[#D4AF6A]/65 hover:bg-white/[0.11] disabled:opacity-45"
              >
                {copyStatus === 'copied' ? (
                  <>
                    <Check size={13} weight="bold" className="text-[#D4AF6A]" />
                    <span>已复制图片</span>
                  </>
                ) : (
                  <>
                    <Copy size={13} />
                    <span>{copyStatus === 'fallback' ? '请点下载保存' : '复制图片'}</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
