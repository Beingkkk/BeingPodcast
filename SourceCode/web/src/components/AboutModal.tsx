import {
  ArrowUpRight,
  BookOpenText,
  Check,
  Copy,
  EnvelopeSimple,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BEING_SIGNATURE_STROKES, BEING_SIGNATURE_VIEWBOX } from '../lib/artistSignaturePaths';
import { getLinenCanvasTexture } from '../lib/blurBackdrop';
import { copyTextToClipboard } from '../lib/clipboard';
import {
  DEFAULT_STUDY_PALETTE,
  type CoverPalette,
  type RgbTuple,
} from '../lib/coverPalette';
import type { SiteConfig } from '../types/podcast';
import { BeingWorldWordmark } from './BeingWorldWordmark';
import { BrandLogo } from './BrandLogo';
import { BrushStrokeBar, BrushStrokeRule } from './BrushStrokeAccent';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  site?: SiteConfig;
  /** 当前在展油画色盘，用于给扉页斜窗天光与刮刀笔锋柔和染色 */
  palette?: CoverPalette;
}

const DEFAULT_PRIMARY_EMAIL = 'being_xiong@outlook.com';
const DEFAULT_SECONDARY_EMAIL = '15196392867@163.com';
const DEFAULT_FEISHU_WIKI = 'https://feishu.cn/wiki/EPtjwHBCtiPUVmkoedIcbnVxnFN';
const DEFAULT_MAIN_SITE = 'https://www.being.net.ai';

function rgbStr(c: RgbTuple, a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * 暗房画册扉页式「关于」弹层：
 * - 与全站深暖墨炭 `#111013` 亚麻画布、画室斜窗天光洗墙及印象派刮刀笔锋完全同频；
 * - 清除旧版机械测绘四角 L 标与圆环星轨水印，以当集画作主次色轻染斜光与 `Being 的世界` 手写字标；
 * - 保持零二维码，呈现个人主站（原色猫耳星球 Logo）、公开工程笔记（飞书知识库）与双邮箱直邮／一键复制。
 */
export function AboutModal({
  open,
  onClose,
  site,
  palette = DEFAULT_STUDY_PALETTE,
}: AboutModalProps) {
  const reduced = Boolean(useReducedMotion());
  const [wordmarkSweepKey, setWordmarkSweepKey] = useState(0);
  const [copyFeedback, setCopyFeedback] = useState<{
    addr: string;
    status: 'copied' | 'failed';
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const linenTextureUrl = useMemo(() => getLinenCanvasTexture(), []);

  useEffect(() => {
    if (!open) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      const prev = prevFocusRef.current;
      if (prev && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const primaryEmail = site?.email || DEFAULT_PRIMARY_EMAIL;
  const secondaryEmail = site?.secondaryEmail || DEFAULT_SECONDARY_EMAIL;
  const emailList = Array.from(new Set([primaryEmail, secondaryEmail].filter(Boolean)));
  const mainSiteUrl = site?.mainSiteUrl || DEFAULT_MAIN_SITE;
  const mainSiteLabel = mainSiteUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const feishuWikiUrl = site?.feishuWikiUrl || DEFAULT_FEISHU_WIKI;

  const primary = palette.primary;
  const secondary = palette.secondary;

  const handleCopyEmail = useCallback((addr: string) => {
    void copyTextToClipboard(addr).then((ok) => {
      setCopyFeedback({ addr, status: ok ? 'copied' : 'failed' });
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopyFeedback((prev) => (prev?.addr === addr ? null : prev));
      }, 2000);
    });
  }, []);

  const staggerItem = (delaySec: number) => ({
    initial: reduced ? { opacity: 1 } : { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: reduced ? 0.01 : 0.34,
      delay: reduced ? 0 : delaySec,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-modal-title"
          data-testid="about-modal"
          data-about-theme="atelier-linen"
          data-no-canvas-dblclick="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.24 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060508]/80 p-4 backdrop-blur-xl focus:outline-none sm:p-6"
        >
          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.968 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.978 }}
            transition={{ duration: reduced ? 0.01 : 0.36, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[608px] overflow-hidden rounded-[14px] border border-[#F2EDE2]/[0.11] bg-[#111013]/96 text-[#F2EDE2] shadow-[0_42px_110px_-24px_rgba(0,0,0,0.96)]"
          >
            {/* Layer 1：无缝深暖亚麻画布微织纹（与全站暗房画墙同源） */}
            {linenTextureUrl && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.26] mix-blend-soft-light"
                style={{
                  backgroundImage: `url(${linenTextureUrl})`,
                  backgroundRepeat: 'repeat',
                  backgroundSize: '128px 128px',
                }}
              />
            )}

            {/* Layer 2：画室斜窗暖意柔光洗墙（随当集油画主色轻染，替代旧圆环星轨水印） */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `linear-gradient(126deg, rgba(246, 224, 178, 0.13) 0%, ${rgbStr(
                  primary,
                  0.13
                )} 30%, transparent 62%)`,
              }}
            />

            {/* Layer 3：右下角极淡暖色反光尾晕 */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(58% 54% at 92% 96%, ${rgbStr(
                  secondary,
                  0.14
                )} 0%, rgba(212, 175, 106, 0.06) 46%, transparent 100%)`,
              }}
            />

            {/* 顶部 1px 暖阳斜切微亮边 */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#E5C98E]/48 to-transparent"
            />

            {/* 可滚动扉页内容容器 */}
            <div className="gallery-scroll relative z-10 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain p-6 sm:p-9">
              {/* 右上极轻暗房关闭钮 */}
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭关于弹窗"
                data-testid="about-modal-close"
                className="absolute top-5 right-5 z-20 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#F2EDE2]/12 bg-[#F2EDE2]/[0.03] text-[#F2EDE2]/64 transition-all hover:border-[#D4AF6A]/48 hover:bg-[#F2EDE2]/[0.09] hover:text-[#FAF6EC] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/65 sm:top-6 sm:right-6"
              >
                <X size={14} weight="bold" />
              </button>

              <h2 id="about-modal-title" className="sr-only">
                关于 {site?.title || 'Being 的世界'}
              </h2>

              {/* 扉页眉区：月瓷星盘原色圆徽 + 可点重绘的手写白墨「Being 的世界」 */}
              <motion.div {...staggerItem(0.04)} className="pr-10">
                <div className="flex items-center gap-3.5">
                  <BrandLogo size="md" tone="dark" compact interactive={false} />
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setWordmarkSweepKey((k) => k + 1)}
                      aria-label={site?.title || 'Being 的世界'}
                      title="点击重落暖金笔锋"
                      className="group/wordmark -ml-0.5 inline-block cursor-pointer border-0 bg-transparent p-0 text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A]/65"
                    >
                      <BeingWorldWordmark
                        palette={palette}
                        sweepKey={wordmarkSweepKey}
                        size="modal"
                      />
                    </button>
                    <div className="mt-1.5 flex flex-col gap-0.5 text-[11px] sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
                      <span className="font-editorial uppercase tracking-[0.2em] text-[#F2EDE2]/52">
                        {site?.enTitle || "BEING'S SMALL WORLD"}
                      </span>
                      <span aria-hidden="true" className="hidden text-[#F2EDE2]/24 sm:inline">
                        ·
                      </span>
                      <span className="font-editorial tracking-[0.08em] text-[#DFC186]/82">
                        {site?.imprint || 'Being 声场出品'}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* 同源印象派油画刮刀分割笔锋 */}
              <motion.div
                {...staggerItem(0.08)}
                className="my-5 flex items-center gap-2.5 sm:my-6"
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: rgbStr(primary, 0.92),
                    boxShadow: `0 0 10px ${rgbStr(primary, 0.7)}`,
                  }}
                />
                <BrushStrokeRule
                  color={primary}
                  secondaryColor={[212, 175, 106]}
                  opacity={0.6}
                  className="h-[5.5px] flex-1"
                />
              </motion.div>

              {/* 扉页叙事自白：油画刮刀竖抹引语 + 暖纸墨思源宋体 × 高对比拉丁衬线 */}
              <motion.div {...staggerItem(0.11)} className="space-y-4">
                <p className="relative pl-4 font-editorial text-[16.5px] font-medium leading-[1.8] tracking-[0.024em] text-[#F6F1E6] sm:text-[17.5px]">
                  <BrushStrokeBar
                    color={primary}
                    secondaryColor={[212, 175, 106]}
                    opacity={0.86}
                    className="absolute top-0.5 bottom-0.5 left-0 h-[calc(100%-0.25rem)] w-[5px]"
                  />
                  左手给 AI 搭严肃的工作环境，右手在这里养着自己的小世界。
                </p>

                <p className="font-editorial text-[14.5px] leading-[2.02] tracking-[0.025em] text-[#DBD5C8] sm:text-[15.2px]">
                  这里放着一些没写进架构图里的念头与心绪 -- 不急着下宏大结论，只诚实记下与 AI 并肩做事时的清醒、微光、孤独与乐趣。每一篇都是一份切片：亲手写下的文字、我的声音朗读、一幅满幅印象派油画，以及一首接住文字之外余韵的同情绪原创歌曲。
                </p>

                <p className="font-editorial font-light text-[13.5px] leading-[1.92] tracking-[0.024em] text-[#DDD6C8]/66 sm:text-[14px]">
                  我是 Being，平时在复杂业务系统与真实交付一线做 Agentic Engineering；工程间隙留一块自留地，慢慢养着文字、画与声音。
                </p>
              </motion.div>

              {/* 画册索引入口区：个人主站（原色 Logo）· 公开工程笔记 · 双邮箱（零二维码） */}
              <motion.div {...staggerItem(0.16)} className="mt-7 pt-6">
                <div
                  aria-hidden="true"
                  className="mb-5 h-[1px] w-full bg-gradient-to-r from-[#F2EDE2]/12 via-[#F2EDE2]/[0.06] to-transparent"
                />

                <div className="mb-3.5 flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-1 w-1 rounded-full bg-[#D4AF6A]/75"
                  />
                  <p className="font-editorial text-[11px] uppercase tracking-[0.24em] text-[#D4AF6A]/72">
                    CONNECT & ARCHIVE
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {/* 个人主站：保留原色 TIASAILE 紫金猫耳星球 Logo */}
                  <a
                    href={mainSiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    data-testid="about-main-site-link"
                    className="group flex items-center justify-between gap-3 rounded-[10px] border border-[#F2EDE2]/[0.09] bg-[#F2EDE2]/[0.024] px-4 py-3.5 shadow-[inset_0_1px_0_rgba(248,242,228,0.05)] transition-all hover:border-[#D4AF6A]/45 hover:bg-[#F2EDE2]/[0.055]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <BrandLogo size="sm" tone="dark" compact interactive={false} />
                      <div className="min-w-0">
                        <p className="font-editorial text-[13.5px] font-medium text-[#F5EFE2]">
                          个人主站
                        </p>
                        <p className="truncate font-num-tabular text-[11px] tracking-[0.04em] text-[#F2EDE2]/48">
                          {mainSiteLabel}
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight
                      size={14}
                      weight="bold"
                      className="shrink-0 text-[#F2EDE2]/38 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F0D59A]"
                    />
                  </a>

                  {/* 公开工程笔记（飞书知识库） */}
                  <a
                    href={feishuWikiUrl}
                    target="_blank"
                    rel="noreferrer"
                    data-testid="about-feishu-link"
                    className="group flex items-center justify-between gap-3 rounded-[10px] border border-[#F2EDE2]/[0.09] bg-[#F2EDE2]/[0.024] px-4 py-3.5 shadow-[inset_0_1px_0_rgba(248,242,228,0.05)] transition-all hover:border-[#D4AF6A]/45 hover:bg-[#F2EDE2]/[0.055]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#F2EDE2]/12 bg-[#F2EDE2]/[0.04] text-[#DFC186] transition-colors group-hover:border-[#D4AF6A]/55 group-hover:bg-[#D4AF6A]/14">
                        <BookOpenText size={15} weight="regular" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-editorial text-[13.5px] font-medium text-[#F5EFE2]">
                          公开工程笔记
                        </p>
                        <p className="truncate text-[11px] text-[#F2EDE2]/48">
                          这里的起点 · 飞书知识库
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight
                      size={14}
                      weight="bold"
                      className="shrink-0 text-[#F2EDE2]/38 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F0D59A]"
                    />
                  </a>
                </div>

                {/* 双邮箱画册联结卡：Outlook + 163 均支持直邮与各自一键复制 */}
                <div className="mt-2.5 divide-y divide-[#F2EDE2]/[0.06] rounded-[10px] border border-[#F2EDE2]/[0.09] bg-[#F2EDE2]/[0.024] shadow-[inset_0_1px_0_rgba(248,242,228,0.05)]">
                  {emailList.map((addr, idx) => {
                    const isCopied =
                      copyFeedback?.addr === addr && copyFeedback.status === 'copied';
                    const isCopyFailed =
                      copyFeedback?.addr === addr && copyFeedback.status === 'failed';
                    return (
                      <div
                        key={addr}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 transition-colors first:rounded-t-[10px] last:rounded-b-[10px] hover:bg-[#F2EDE2]/[0.03] sm:gap-3 sm:px-4"
                      >
                        <a
                          href={`mailto:${addr}`}
                          data-testid={
                            idx === 0 ? 'about-email-link' : 'about-secondary-email-link'
                          }
                          className="group flex min-w-0 flex-1 items-center gap-2.5 focus:outline-none sm:gap-3"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#F2EDE2]/12 bg-[#F2EDE2]/[0.04] text-[#DFC186] transition-colors group-hover:border-[#D4AF6A]/55">
                            <EnvelopeSimple size={14} weight="regular" />
                          </span>
                          <div className="min-w-0">
                            {idx === 0 && (
                              <p className="font-num-tabular text-[9.5px] uppercase tracking-[0.18em] text-[#F2EDE2]/38">
                                EMAIL
                              </p>
                            )}
                            <p className="truncate font-num-tabular text-[12px] font-medium tracking-[0.01em] text-[#F5EFE2] transition-colors group-hover:text-white sm:text-[12.5px] sm:tracking-[0.02em]">
                              {addr}
                            </p>
                          </div>
                        </a>

                        <button
                          type="button"
                          onClick={() => handleCopyEmail(addr)}
                          data-testid={
                            idx === 0
                              ? 'about-copy-email-btn'
                              : 'about-copy-secondary-email-btn'
                          }
                          className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#F2EDE2]/14 bg-[#F2EDE2]/[0.035] px-2.5 text-[11px] font-medium text-[#F2EDE2]/72 transition-all hover:border-[#D4AF6A]/55 hover:bg-[#F2EDE2]/[0.09] hover:text-[#FAF6EC] active:scale-95"
                        >
                          {isCopied ? (
                            <>
                              <Check size={11} weight="bold" className="text-[#E2C282]" />
                              <span className="text-[#E2C282]">已复制</span>
                            </>
                          ) : isCopyFailed ? (
                            <span className="text-[#E68A8A]">请手动复制</span>
                          ) : (
                            <>
                              <Copy size={11} weight="regular" />
                              <span>复制</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </motion.div>

              {/* 画室扉页极克制手稿落款注脚 */}
              <div className="mt-6 flex items-center justify-between pt-1">
                <div className="flex items-center gap-2.5 text-[#F2EDE2]/36">
                  <svg
                    aria-hidden="true"
                    viewBox={`0 0 ${BEING_SIGNATURE_VIEWBOX.width} ${BEING_SIGNATURE_VIEWBOX.height}`}
                    fill="none"
                    className="h-[15px] w-auto overflow-visible opacity-65"
                  >
                    {BEING_SIGNATURE_STROKES.map((st, idx) => (
                      <path
                        key={idx}
                        d={st.d}
                        stroke="#DFC186"
                        strokeWidth={Number((3.4 * (st.weightScale ?? 1)).toFixed(2))}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  </svg>
                  <span aria-hidden="true" className="text-[#F2EDE2]/20">
                    ·
                  </span>
                  <span className="font-editorial text-[11px] uppercase tracking-[0.2em]">
                    ATELIER COLOPHON
                  </span>
                </div>
                <span className="font-num-tabular text-[10px] tracking-[0.16em] text-[#F2EDE2]/30">
                  ESC 关闭
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
