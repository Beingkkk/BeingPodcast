import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import tiasaileLogoIcon from '../assets/brand/tiasaile-logo-icon.svg';
import type { CoverPalette } from '../lib/coverPalette';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';

export interface CoinOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface CoinOracleOverlayProps {
  open: boolean;
  tossId: number;
  originRect?: CoinOriginRect | null;
  slogan?: string;
  palette?: CoverPalette;
  onComplete: () => void;
}

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * 纯炫技「上帝掷硬币 · 立体紫金星盘硬币原位弹出回正 + BEING'S SMALL WORLD 标语打出」彩蛋：
 * 双击首页左上角猫耳星球 Logo 触发 -- 带 5 层金属厚度的 3D 紫金硬币直接从 Logo 原位弹起，
 * 空中双面翻滚至画面正中刹车回正，随即在币面下方逐字打出「BEING'S SMALL WORLD」，
 * 展示一瞬后收起标语并优雅飞回左上角归位；绝不切篇、绝不跳页、绝不打断音乐。
 */
export function CoinOracleOverlay({
  open,
  tossId,
  originRect,
  slogan = "BEING'S SMALL WORLD",
  palette = DEFAULT_STUDY_PALETTE,
  onComplete,
}: CoinOracleOverlayProps) {
  const reduced = useReducedMotion();
  const completedRef = useRef<number>(-1);

  useEffect(() => {
    if (!open) return;
    completedRef.current = -1;
    const totalMs = reduced ? 1050 : 2850;
    const timer = window.setTimeout(() => {
      if (completedRef.current !== tossId) {
        completedRef.current = tossId;
        onComplete();
      }
    }, totalMs);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (completedRef.current !== tossId) {
          completedRef.current = tossId;
          onComplete();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, tossId, reduced, onComplete]);

  const handleEarlyDismiss = () => {
    if (!open) return;
    if (completedRef.current !== tossId) {
      completedRef.current = tossId;
      onComplete();
    }
  };

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const coinDiameter = vw >= 640 ? 184 : 144;

  const originX = originRect
    ? originRect.left + originRect.width / 2 - vw / 2
    : -vw * 0.42;
  const originY = originRect
    ? originRect.top + originRect.height / 2 - vh / 2
    : -vh * 0.43;
  const originScale = originRect
    ? Math.max(0.16, Math.min(0.42, originRect.width / coinDiameter))
    : 0.2;

  const milledTicks = Array.from({ length: 40 }, (_, i) => i * 9);
  const rimSlices = [-4, -2, 0, 2, 4];
  const sloganChars = Array.from(slogan);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key={`coin-oracle-${tossId}`}
          role="status"
          aria-live="polite"
          aria-label={`紫金星盘硬币翻转回正：${slogan}`}
          data-testid="coin-oracle-overlay"
          data-no-canvas-dblclick="true"
          onClick={handleEarlyDismiss}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0] }}
          exit={{
            opacity: 0,
            pointerEvents: 'none',
            transition: { duration: reduced ? 0.01 : 0.2, ease: 'easeOut' },
          }}
          transition={
            reduced
              ? { duration: 0.2 }
              : { duration: 2.85, times: [0, 0.08, 0.86, 1], ease: 'easeInOut' }
          }
          className="coin-stage-perspective fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#06070B]/68 backdrop-blur-[7px] select-none"
        >
          {/* 画面中央极克制的暗房定焦天文圆环（硬币回正瞬间点亮） */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <motion.circle
              cx="720"
              cy="432"
              r="146"
              fill="none"
              stroke="rgba(227, 198, 133, 0.34)"
              strokeWidth="0.9"
              strokeDasharray="3 8"
              initial={{ scale: 0.6, opacity: 0, rotate: -40 }}
              animate={
                reduced
                  ? { scale: 1, opacity: 0.5 }
                  : {
                      scale: [0.6, 1, 1.04, 0.84],
                      opacity: [0, 0.88, 0.64, 0],
                      rotate: [-40, 0, 14, 28],
                    }
              }
              transition={{ duration: reduced ? 0.01 : 2.75, times: [0, 0.38, 0.8, 1] }}
              style={{ transformOrigin: '720px 432px' }}
            />
            <motion.circle
              cx="720"
              cy="432"
              r="188"
              fill="none"
              stroke="rgba(245, 242, 235, 0.14)"
              strokeWidth="0.7"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={
                reduced
                  ? { scale: 1, opacity: 0.35 }
                  : { scale: [0.8, 1, 1.06], opacity: [0, 0.58, 0] }
              }
              transition={{ delay: reduced ? 0 : 0.78, duration: reduced ? 0.01 : 1.7 }}
              style={{ transformOrigin: '720px 432px' }}
            />
          </svg>

          {/* 回正瞬间的香槟金光学冲击涟漪 */}
          {!reduced && (
            <motion.div
              aria-hidden="true"
              initial={{ scale: 0.44, opacity: 0 }}
              animate={{ scale: [0.44, 1.9, 2.6], opacity: [0, 0.76, 0] }}
              transition={{ delay: 1.0, duration: 0.88, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute -mt-8 h-48 w-48 rounded-full border border-[#E7CB8C]/75"
              style={{
                boxShadow: `0 0 54px 3px ${rgbStr(palette.primary, 0.44)}`,
              }}
            />
          )}

          {/* 中央主光晕 */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={
              reduced
                ? { opacity: 0.85, scale: 1 }
                : { opacity: [0, 0.96, 0.88, 0], scale: [0.5, 1.1, 1, 0.65] }
            }
            transition={{ duration: reduced ? 0.2 : 2.75, times: [0, 0.38, 0.8, 1] }}
            className="pointer-events-none absolute -mt-8 h-96 w-96 rounded-full blur-3xl"
            style={{
              background: `radial-gradient(circle, ${rgbStr(palette.primary, 0.36)} 0%, rgba(212, 175, 106, 0.18) 46%, transparent 72%)`,
            }}
          />

          {/* 从左上角 Logo 真实位置弹出 → 3D 掷币翻转 → 画面正中精准回正展示 → 优雅归回左上角 */}
          <motion.div
            initial={
              reduced
                ? { opacity: 0, scale: 0.9 }
                : {
                    x: originX,
                    y: originY,
                    scale: originScale,
                    rotateY: 0,
                    rotateX: 22,
                    rotateZ: -16,
                  }
            }
            animate={
              reduced
                ? { opacity: 1, scale: 1 }
                : {
                    x: [originX, originX * 0.25, 20, 0, 0, originX],
                    y: [originY, Math.min(originY - 36, -vh * 0.28), -28, -14, -14, originY],
                    scale: [originScale, 1.26, 1.06, 1, 1, originScale],
                    rotateY: [0, 540, 1080, 1440, 1440, 1800],
                    rotateX: [22, -26, 14, 0, 0, 14],
                    rotateZ: [-16, 14, -5, 0, 0, -10],
                  }
            }
            transition={
              reduced
                ? { duration: 0.22 }
                : {
                    duration: 2.78,
                    times: [0, 0.18, 0.3, 0.38, 0.79, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }
            }
            style={{
              width: `${coinDiameter}px`,
              height: `${coinDiameter}px`,
              transformStyle: 'preserve-3d',
            }}
            className="relative"
          >
            {/* 立体硬币金属厚边切片 */}
            {!reduced &&
              rimSlices.map((z) => (
                <div
                  key={z}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full border-[2px] border-[#C9A358]/90"
                  style={{
                    transform: `translateZ(${z}px)`,
                    background:
                      'linear-gradient(135deg, #F4DC9D 0%, #B78E3D 48%, #73541C 100%)',
                  }}
                />
              ))}

            {/* 硬币正面（Obverse）：原色 TIASAILE 猫耳星球 + 精雕滚花金边 + 回正流光扫面 */}
            <div
              className="coin-face absolute inset-0 flex items-center justify-center overflow-hidden rounded-full border-[3px] border-[#EED397] shadow-[0_34px_88px_-14px_rgba(0,0,0,0.95),0_0_48px_-6px_rgba(212,175,106,0.62)]"
              style={{
                transform: 'translateZ(5px)',
                background:
                  'radial-gradient(circle at 38% 34%, rgba(248, 245, 239, 0.99) 0%, rgba(226, 220, 239, 0.92) 58%, rgba(75, 60, 130, 0.66) 100%)',
              }}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="54.5"
                  fill="none"
                  stroke="rgba(138, 104, 42, 0.56)"
                  strokeWidth="0.95"
                />
                {milledTicks.map((deg) => (
                  <line
                    key={deg}
                    x1="60"
                    y1="2.2"
                    x2="60"
                    y2="5.8"
                    stroke="rgba(250, 235, 190, 0.9)"
                    strokeWidth="1"
                    transform={`rotate(${deg} 60 60)`}
                  />
                ))}
              </svg>

              <div className="relative h-[82%] w-[82%] overflow-hidden rounded-full">
                <img
                  src={tiasaileLogoIcon}
                  alt=""
                  aria-hidden="true"
                  width={160}
                  height={160}
                  className="h-full w-full scale-[1.45] object-contain contrast-[1.12]"
                />
              </div>

              {/* 回正展示一瞬掠过币面的香槟金镜面扫光 */}
              {!reduced && (
                <motion.span
                  aria-hidden="true"
                  initial={{ x: '-140%', opacity: 0 }}
                  animate={{ x: ['-140%', '170%'], opacity: [0, 0.92, 0] }}
                  transition={{ delay: 1.06, duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/80 to-transparent"
                />
              )}
            </div>

            {/* 硬币背面（Reverse）：空中高速翻滚半周时闪现的暗房香槟金星盘罗盘 */}
            <div
              className="coin-face absolute inset-0 flex items-center justify-center rounded-full border-[3px] border-[#D9B56F] shadow-[0_34px_88px_-14px_rgba(0,0,0,0.95)]"
              style={{
                transform: 'rotateY(180deg) translateZ(5px)',
                background:
                  'radial-gradient(circle at 35% 32%, #252836 0%, #14161F 58%, #0B0C11 100%)',
              }}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {milledTicks.map((deg) => (
                  <line
                    key={deg}
                    x1="60"
                    y1="2.2"
                    x2="60"
                    y2="5.8"
                    stroke="rgba(212, 175, 106, 0.62)"
                    strokeWidth="0.9"
                    transform={`rotate(${deg} 60 60)`}
                  />
                ))}
                <circle
                  cx="60"
                  cy="60"
                  r="49"
                  fill="none"
                  stroke="rgba(212, 175, 106, 0.58)"
                  strokeWidth="0.95"
                  strokeDasharray="2 4"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="34"
                  fill="none"
                  stroke="rgba(245, 242, 235, 0.24)"
                  strokeWidth="0.75"
                />
                <line x1="60" y1="15" x2="60" y2="105" stroke="rgba(212, 175, 106, 0.34)" strokeWidth="0.75" />
                <line x1="15" y1="60" x2="105" y2="60" stroke="rgba(212, 175, 106, 0.34)" strokeWidth="0.75" />
                <path
                  d="M 60 32 L 65 55 L 88 60 L 65 65 L 60 88 L 55 65 L 32 60 L 55 55 Z"
                  fill="rgba(232, 204, 140, 0.92)"
                />
                <circle cx="60" cy="60" r="3.6" fill="#12141C" />
              </svg>
            </div>
          </motion.div>

          {/* 硬币回正定格后，逐字打出的优雅铭文标语：BEING'S SMALL WORLD */}
          <motion.div
            data-testid="coin-oracle-slogan"
            initial={{ opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { opacity: [0, 1, 1, 0] }}
            transition={
              reduced
                ? { duration: 0.15 }
                : { duration: 2.75, times: [0, 0.39, 0.77, 0.87], ease: 'easeInOut' }
            }
            className="relative z-10 mt-8 flex items-center gap-3.5 px-6"
          >
            <motion.span
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: reduced ? 0 : 1.04, duration: reduced ? 0.01 : 0.36 }}
              style={{ transformOrigin: 'right center' }}
              className="hidden h-[1px] w-8 bg-gradient-to-r from-transparent to-[#D4AF6A]/75 sm:block"
            />

            <p className="inline-flex flex-wrap items-center justify-center font-num-tabular text-[12px] font-medium uppercase tracking-[0.34em] text-[#F5F2EB] sm:text-[13.5px]">
              {sloganChars.map((ch, idx) => (
                <motion.span
                  key={`${idx}-${ch}`}
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: reduced ? 0 : 1.05 + idx * 0.028,
                    duration: reduced ? 0.01 : 0.22,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={ch === ' ' ? 'w-2.5' : 'inline-block'}
                >
                  {ch === ' ' ? '\u00A0' : ch}
                </motion.span>
              ))}
            </p>

            <motion.span
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: reduced ? 0 : 1.04, duration: reduced ? 0.01 : 0.36 }}
              style={{ transformOrigin: 'left center' }}
              className="hidden h-[1px] w-8 bg-gradient-to-l from-transparent to-[#D4AF6A]/75 sm:block"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
