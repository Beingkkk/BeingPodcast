import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type React from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { VortexPortalCanvas } from '../components/VortexPortalCanvas';
import type { CoverPalette } from '../lib/coverPalette';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';

export type SpatialFlightKind =
  | 'dive-into-painting'
  | 'emerge-from-painting'
  | 'pull-out-worlds'
  | 'pull-in-cinema';

export interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ArtworkFlightRequest {
  slug: string;
  targetKey?: string;
  coverUrl: string;
  palette?: CoverPalette;
  fromRect?: RectBox | null;
  kind: SpatialFlightKind;
}

interface ActiveFlight extends ArtworkFlightRequest {
  id: number;
  toRect: RectBox | null;
  landed?: boolean;
}

interface SpatialTransitionContextValue {
  activeTargetKey: string | null;
  launchArtworkFlight: (req: ArtworkFlightRequest) => void;
  registerArtworkTarget: (key: string, el: HTMLElement | null) => void;
  getElementRect: (el: HTMLElement | null) => RectBox | null;
}

const SpatialTransitionContext = createContext<SpatialTransitionContextValue | null>(null);

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

function measureRect(el: HTMLElement | null): RectBox | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 24 || r.height < 24) return null;
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

export function isRectVisibleInViewport(r: RectBox): boolean {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return r.left + r.width > 0 && r.left < vw && r.top + r.height > 0 && r.top < vh;
}

/**
 * 沉浸式「WebGL 旋转扭曲漩涡吸入画中 / 从画中解旋退出」空间转场引擎：
 * 1. dive-into-painting（进入单篇）：调用 60fps WebGL 极坐标旋转扭曲着色器，
 *    将当前满幅水彩卷成液态星云漩涡并急速吞没全屏，随即漩涡眼洞开落身画中书页；
 * 2. emerge-from-painting（退出单篇）：反向旋转漩涡先收拢裹住阅读页，
 *    紧接着一路解旋回缩并严丝合缝嵌回首页或展墙方寸画框；
 * 3. pull-out-worlds / pull-in-cinema（首页 ↔ 展墙）：共享画幅平滑滑移落位；
 * 4. prefers-reduced-motion 下自动静音降级，零浮层残留。
 */
export function SpatialTransitionProvider({ children }: { children: React.ReactNode }) {
  const reduced = Boolean(useReducedMotion());
  const targetsRef = useRef<Map<string, HTMLElement>>(new Map());
  const [flight, setFlight] = useState<ActiveFlight | null>(null);
  const flightIdRef = useRef(0);
  const cleanupTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (cleanupTimerRef.current) {
      window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const registerArtworkTarget = useCallback((key: string, el: HTMLElement | null) => {
    if (el) {
      targetsRef.current.set(key, el);
    } else {
      targetsRef.current.delete(key);
    }
  }, []);

  const launchArtworkFlight = useCallback(
    (req: ArtworkFlightRequest) => {
      if (reduced || !req.coverUrl) return;
      clearTimers();
      const id = ++flightIdRef.current;
      setFlight({ ...req, id, toRect: null });

      // 硬安全熔断：无论快速连续点多少次跳转，绝不滞留浮层
      const safetyMs =
        req.kind === 'dive-into-painting' || req.kind === 'emerge-from-painting' ? 1600 : 960;
      cleanupTimerRef.current = window.setTimeout(() => {
        setFlight((prev) => (prev?.id === id ? null : prev));
      }, safetyMs);
    },
    [reduced, clearTimers]
  );

  // 为 emerge-from-painting 与首页↔展墙滑移探测新页面目标画框像素坐标
  useLayoutEffect(() => {
    if (!flight) return;
    if (flight.kind === 'dive-into-painting') return;
    if (flight.toRect) return;

    const activeId = flight.id;
    const targetKey = flight.targetKey;
    const startTs = performance.now();

    const probe = () => {
      const targetEl = targetKey ? targetsRef.current.get(targetKey) || null : null;
      const rect = measureRect(targetEl);

      if (rect && isRectVisibleInViewport(rect)) {
        setFlight((prev) => (prev && prev.id === activeId ? { ...prev, toRect: rect } : prev));
        if (flight.kind !== 'emerge-from-painting') {
          if (cleanupTimerRef.current) window.clearTimeout(cleanupTimerRef.current);
          cleanupTimerRef.current = window.setTimeout(() => {
            setFlight((prev) => (prev?.id === activeId ? null : prev));
          }, 540);
        }
        return;
      }

      const probeLimitMs = flight.kind === 'emerge-from-painting' ? 500 : 240;
      if (performance.now() - startTs < probeLimitMs) {
        rafRef.current = window.requestAnimationFrame(probe);
      } else if (flight.kind !== 'emerge-from-painting') {
        setFlight((prev) => (prev?.id === activeId ? null : prev));
      }
    };

    rafRef.current = window.requestAnimationFrame(probe);
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [flight?.id, flight?.kind, flight?.targetKey, flight?.toRect]);

  const handleVortexLanded = useCallback((id: number) => {
    setFlight((prev) => (prev && prev.id === id ? { ...prev, landed: true } : prev));
  }, []);

  const handleVortexComplete = useCallback((id: number) => {
    setFlight((prev) => (prev?.id === id ? null : prev));
  }, []);

  // 退回方寸画框期间短暂隐藏目标静态图，在 t=0.90 落位瞬间先亮起静态图再淡出画布，零闪烁零透底
  const activeTargetKey =
    flight && !flight.landed && flight.kind !== 'dive-into-painting' && flight.targetKey
      ? flight.targetKey
      : null;

  const contextValue = useMemo<SpatialTransitionContextValue>(
    () => ({
      activeTargetKey,
      launchArtworkFlight,
      registerArtworkTarget,
      getElementRect: measureRect,
    }),
    [activeTargetKey, launchArtworkFlight, registerArtworkTarget]
  );

  const isVortexFlight = Boolean(
    flight && (flight.kind === 'dive-into-painting' || flight.kind === 'emerge-from-painting')
  );
  const pal = flight?.palette || DEFAULT_STUDY_PALETTE;

  return (
    <SpatialTransitionContext.Provider value={contextValue}>
      {children}

      {/* A. 60fps WebGL 旋转扭曲漩涡传送门（进入单篇吸入画中 / 离开单篇解旋退出） */}
      {flight && isVortexFlight && (
        <div
          key={`vortex-flight-${flight.id}`}
          data-testid="spatial-artwork-flight"
          data-flight-kind={flight.kind}
          className="pointer-events-none fixed inset-0 z-50"
        >
          <VortexPortalCanvas
            coverUrl={flight.coverUrl}
            direction={flight.kind === 'dive-into-painting' ? 'dive' : 'emerge'}
            fromRect={flight.fromRect}
            toRect={flight.toRect}
            palette={pal}
            durationMs={1020}
            onLanded={() => handleVortexLanded(flight.id)}
            onComplete={() => handleVortexComplete(flight.id)}
          />
        </div>
      )}

      {/* B. 首页 ↔ 全部小世界展墙：共享画幅空间滑移通道 */}
      <AnimatePresence>
        {flight && !isVortexFlight && flight.fromRect && (
          <motion.div
            key={`spatial-flight-${flight.id}`}
            aria-hidden="true"
            data-testid="spatial-artwork-flight"
            data-flight-kind={flight.kind}
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
          >
            <motion.div
              initial={{ opacity: 0.25 }}
              animate={{ opacity: flight.toRect ? 0 : 0.35 }}
              transition={{ duration: 0.48 }}
              className="absolute inset-0"
              style={{
                background: `radial-gradient(50% 50% at 45% 48%, ${rgbStr(
                  pal.primary,
                  0.22
                )} 0%, transparent 72%)`,
              }}
            />

            <motion.div
              initial={{
                left: flight.fromRect.left,
                top: flight.fromRect.top,
                width: flight.fromRect.width,
                height: flight.fromRect.height,
                scale: 1,
              }}
              animate={
                flight.toRect
                  ? {
                      left: flight.toRect.left,
                      top: flight.toRect.top,
                      width: flight.toRect.width,
                      height: flight.toRect.height,
                      scale: 1,
                    }
                  : {
                      left: flight.fromRect.left,
                      top: flight.fromRect.top,
                      width: flight.fromRect.width,
                      height: flight.fromRect.height,
                      scale: flight.kind === 'pull-out-worlds' ? 0.96 : 1.035,
                    }
              }
              transition={{
                duration: flight.toRect ? 0.5 : 0.2,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="fixed overflow-hidden rounded-[2px] border border-[#D4AF6A]/45 bg-[#121419] shadow-[0_38px_96px_-22px_rgba(0,0,0,0.92)]"
            >
              <img
                src={flight.coverUrl}
                alt=""
                aria-hidden="true"
                className="h-full w-full object-cover"
              />
              <motion.span
                initial={{ opacity: 0.7 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="pointer-events-none absolute inset-0 border border-[#E5C98B]/65"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </SpatialTransitionContext.Provider>
  );
}

export function useSpatialTransition() {
  const ctx = useContext(SpatialTransitionContext);
  if (!ctx) {
    throw new Error('useSpatialTransition must be used within SpatialTransitionProvider');
  }
  return ctx;
}
