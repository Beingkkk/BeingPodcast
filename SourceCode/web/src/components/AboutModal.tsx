import {
  ArrowUpRight,
  BookOpenText,
  Check,
  Copy,
  EnvelopeSimple,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import beingWorldWordmarkLight from '../assets/brand/being-world-wordmark-light.webp';
import { copyTextToClipboard } from '../lib/clipboard';
import type { SiteConfig } from '../types/podcast';
import { BrandLogo } from './BrandLogo';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  site?: SiteConfig;
}

const DEFAULT_PRIMARY_EMAIL = 'being_xiong@outlook.com';
const DEFAULT_SECONDARY_EMAIL = '15196392867@163.com';
const DEFAULT_FEISHU_WIKI = 'https://feishu.cn/wiki/EPtjwHBCtiPUVmkoedIcbnVxnFN';
const DEFAULT_MAIN_SITE = 'https://being.net.ai';

/**
 * 暗房美术馆扉页式「关于」弹层：
 * - 带景深弹簧弹出与微错落排印入场动效；
 * - 统一暗房建筑测绘 L 角标、白墨艺术字与双节点分割丝线语言；
 * - 去除二维码，提供个人主站（原色猫耳星球 Logo）、公开工程笔记（飞书知识库）与双邮箱（直邮 + 各自一键复制）。
 */
export function AboutModal({ open, onClose, site }: AboutModalProps) {
  const reduced = useReducedMotion();
  const [copyFeedback, setCopyFeedback] = useState<{
    addr: string;
    status: 'copied' | 'failed';
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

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
  const feishuWikiUrl = site?.feishuWikiUrl || DEFAULT_FEISHU_WIKI;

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
          data-no-canvas-dblclick="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.24 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050609]/76 p-4 backdrop-blur-xl focus:outline-none sm:p-6"
        >
          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.962 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.975 }}
            transition={{ duration: reduced ? 0.01 : 0.36, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="gallery-scroll relative max-h-[calc(100dvh-2rem)] w-full max-w-[616px] overflow-y-auto overscroll-contain rounded-[12px] border border-white/14 bg-[#0E1016]/96 p-6 text-[#F5F2EB] shadow-[0_38px_100px_-24px_rgba(0,0,0,0.96)] sm:p-9"
          >
            {/* 顶部 1px 香槟金渐隐折页光丝 */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#D4AF6A]/65 to-transparent"
            />

            {/* 内侧极细建筑测绘四角 L 标 */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-3.5 left-3.5 h-3 w-3 border-t border-l border-[#D4AF6A]/35"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-3.5 right-3.5 h-3 w-3 border-t border-r border-[#D4AF6A]/24"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3.5 left-3.5 h-3 w-3 border-b border-l border-[#D4AF6A]/24"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3.5 bottom-3.5 h-3 w-3 border-r border-b border-[#D4AF6A]/35"
            />

            {/* 右上角极淡建筑星轨水印 */}
            <svg
              aria-hidden="true"
              viewBox="0 0 220 220"
              className="pointer-events-none absolute -top-10 -right-10 h-56 w-56 opacity-[0.14]"
            >
              <circle
                cx="110"
                cy="110"
                r="88"
                fill="none"
                stroke="#D4AF6A"
                strokeWidth="0.7"
                strokeDasharray="3 7"
              />
              <circle cx="110" cy="110" r="58" fill="none" stroke="#F5F2EB" strokeWidth="0.6" />
              <line x1="22" y1="110" x2="198" y2="110" stroke="#F5F2EB" strokeWidth="0.5" />
              <line x1="110" y1="22" x2="110" y2="198" stroke="#F5F2EB" strokeWidth="0.5" />
            </svg>

            {/* 右上精密圆形关闭钮 */}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭关于弹窗"
              data-testid="about-modal-close"
              className="absolute top-5 right-5 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/16 bg-white/[0.04] text-[#F5F2EB]/68 transition-all hover:border-[#F5F2EB]/55 hover:bg-white/[0.1] hover:text-white focus:outline-none focus-visible:ring-1 focus-visible:ring-white/50 sm:top-6 sm:right-6"
            >
              <X size={14} weight="bold" />
            </button>

            <h2 id="about-modal-title" className="sr-only">
              关于 {site?.title || 'Being 的世界'}
            </h2>

            {/* 扉页眉区：月光星盘圆徽 + 手写白墨题字 */}
            <motion.div {...staggerItem(0.04)} className="relative z-10 pr-10">
              <div className="flex items-center gap-3.5">
                <BrandLogo size="md" tone="dark" compact interactive={false} />
                <div className="min-w-0">
                  <img
                    src={beingWorldWordmarkLight}
                    alt={site?.title || 'Being 的世界'}
                    width={960}
                    height={325}
                    className="-ml-0.5 h-auto w-[132px] max-w-full select-none sm:w-[148px]"
                  />
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-num-tabular text-[9.5px] uppercase tracking-[0.22em] text-[#F5F2EB]/46">
                    <span>{site?.enTitle || "BEING'S SMALL WORLD"}</span>
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <span className="font-sans tracking-[0.12em] normal-case text-[#D4AF6A]/78">
                      {site?.imprint || 'Being 声场出品'}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* 同源测绘双节点几何分割丝线 */}
            <motion.div
              {...staggerItem(0.08)}
              className="relative z-10 my-5 flex items-center gap-2.5 sm:my-6"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF6A] shadow-[0_0_10px_rgba(212,175,106,0.75)]"
              />
              <span className="h-[1px] flex-1 bg-gradient-to-r from-white/24 via-white/10 to-white/20" />
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rotate-45 border border-[#D4AF6A]/65"
              />
            </motion.div>

            {/* 扉页叙事正文：暖金引语 + 舒展思源宋体自白 */}
            <motion.div {...staggerItem(0.11)} className="relative z-10 space-y-4">
              <p className="border-l-2 border-[#D4AF6A]/70 pl-4 font-editorial text-[16px] font-medium leading-[1.75] tracking-[0.02em] text-[#F8F6F0] sm:text-[17px]">
                左手给 AI 搭严肃的工作环境，右手在这里养着自己的小世界。
              </p>

              <p className="font-editorial text-[14.5px] leading-[1.95] tracking-[0.02em] text-[#DDDAD1] sm:text-[15px]">
                这里放着一些没写进架构图里的念头与心绪 -- 不急着下宏大结论，只诚实记下与 AI 并肩做事时的清醒、微光、孤独与乐趣。每一颗小行星都是一份切片：亲手写下的文字、我的声音朗读、一幅满幅水彩小行星，以及一首接住文字之外余韵的同情绪原创歌曲。
              </p>

              <p className="font-sans text-[13px] leading-[1.85] text-[#F5F2EB]/56">
                我是 Being，平时在复杂业务系统与真实交付一线做 Agentic Engineering；工程间隙留一块自留地，慢慢养着文字、画与声音。
              </p>
            </motion.div>

            {/* 建筑卡片入口区：个人主站（含原色 Logo）· 公开工程笔记 · 双邮箱（零二维码） */}
            <motion.div
              {...staggerItem(0.16)}
              className="relative z-10 mt-7 border-t border-white/[0.08] pt-6"
            >
              <p className="mb-3 font-num-tabular text-[10px] uppercase tracking-[0.24em] text-[#F5F2EB]/42">
                CONNECT & ARCHIVE
              </p>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {/* 个人主站：保留原色 TIASAILE 紫金猫耳星球 Logo */}
                <a
                  href={mainSiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  data-testid="about-main-site-link"
                  className="group flex items-center justify-between gap-3 rounded-[10px] border border-white/12 bg-white/[0.03] px-4 py-3.5 transition-all hover:border-[#D4AF6A]/50 hover:bg-white/[0.07]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <BrandLogo size="sm" tone="dark" compact interactive={false} />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#F6F4EE]">个人主站</p>
                      <p className="truncate font-num-tabular text-[11px] tracking-[0.04em] text-[#F5F2EB]/50">
                        being.net.ai
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight
                    size={14}
                    weight="bold"
                    className="shrink-0 text-[#F5F2EB]/40 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F6F4EE]"
                  />
                </a>

                {/* 公开工程笔记（飞书知识库） */}
                <a
                  href={feishuWikiUrl}
                  target="_blank"
                  rel="noreferrer"
                  data-testid="about-feishu-link"
                  className="group flex items-center justify-between gap-3 rounded-[10px] border border-white/12 bg-white/[0.03] px-4 py-3.5 transition-all hover:border-[#D4AF6A]/50 hover:bg-white/[0.07]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/14 bg-white/[0.05] text-[#D4AF6A] transition-colors group-hover:border-[#D4AF6A]/60 group-hover:bg-[#D4AF6A]/15">
                      <BookOpenText size={15} weight="regular" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#F6F4EE]">公开工程笔记</p>
                      <p className="truncate text-[11px] text-[#F5F2EB]/50">
                        这里的起点 · 飞书知识库
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight
                    size={14}
                    weight="bold"
                    className="shrink-0 text-[#F5F2EB]/40 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F6F4EE]"
                  />
                </a>
              </div>

              {/* 双邮箱建筑卡：Outlook + 163 均支持直邮与各自一键复制 */}
              <div className="mt-2.5 divide-y divide-white/[0.07] rounded-[10px] border border-white/12 bg-white/[0.03]">
                {emailList.map((addr, idx) => {
                  const isCopied = copyFeedback?.addr === addr && copyFeedback.status === 'copied';
                  const isCopyFailed =
                    copyFeedback?.addr === addr && copyFeedback.status === 'failed';
                  return (
                    <div
                      key={addr}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 transition-colors first:rounded-t-[10px] last:rounded-b-[10px] hover:bg-white/[0.03]"
                    >
                      <a
                        href={`mailto:${addr}`}
                        data-testid={idx === 0 ? 'about-email-link' : 'about-secondary-email-link'}
                        className="group flex min-w-0 flex-1 items-center gap-3 focus:outline-none"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/14 bg-white/[0.05] text-[#D4AF6A] transition-colors group-hover:border-[#D4AF6A]/60">
                          <EnvelopeSimple size={14} weight="regular" />
                        </span>
                        <div className="min-w-0">
                          {idx === 0 && (
                            <p className="font-num-tabular text-[9.5px] uppercase tracking-[0.18em] text-[#F5F2EB]/40">
                              EMAIL
                            </p>
                          )}
                          <p className="truncate font-num-tabular text-[12.5px] font-medium tracking-[0.02em] text-[#F6F4EE] transition-colors group-hover:text-white">
                            {addr}
                          </p>
                        </div>
                      </a>

                      <button
                        type="button"
                        onClick={() => handleCopyEmail(addr)}
                        data-testid={
                          idx === 0 ? 'about-copy-email-btn' : 'about-copy-secondary-email-btn'
                        }
                        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-white/16 bg-white/[0.04] px-2.5 text-[11px] font-medium text-[#F5F2EB]/74 transition-all hover:border-[#D4AF6A]/60 hover:bg-white/[0.1] hover:text-[#F8F6F0] active:scale-95"
                      >
                        {isCopied ? (
                          <>
                            <Check size={11} weight="bold" className="text-[#D4AF6A]" />
                            <span className="text-[#D4AF6A]">已复制</span>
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

            {/* 极克制扉页落款注脚 */}
            <div className="relative z-10 mt-6 flex items-center justify-between font-num-tabular text-[10px] tracking-[0.2em] text-[#F5F2EB]/32">
              <span>ARCHIVE COLOPHON</span>
              <span>ESC TO CLOSE</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
