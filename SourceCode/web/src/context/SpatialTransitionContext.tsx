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
import type { CoverPalette } from '../lib/coverPalette';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';
import { isCompactViewportOrTouch } from '../lib/perfProfile';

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
  sourceImage?: HTMLImageElement | null;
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

type VortexModule = typeof import('../components/VortexPortalCanvas');
let loadedVortexModule: VortexModule | null = null;
let loadingVortexPromise: Promise<VortexModule> | null = null;

function loadVortexPortalModule(): Promise<VortexModule> {
  if (loadedVortexModule) return Promise.resolve(loadedVortexModule);
  if (!loadingVortexPromise) {
    loadingVortexPromise = import('../components/VortexPortalCanvas')
      .then((mod) => {
        loadedVortexModule = mod;
        return mod;
      })
      .catch((err) => {
        loadingVortexPromise = null;
        throw err;
      });
  }
  return loadingVortexPromise;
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
 * 1. 桌面端：按需懒加载 `VortexPortalCanvas` 分包并在首屏空闲期热预热唯一 WebGL 上下文与着色器，
 *    保持首点 `< 350ms` 零冷启滞顿；
 * 2. 移动端：零 WebGL 分包下载、零片元着色器编译与零显存常驻，路由切换走极轻纯 GPU 暗房淡入淡出；
 * 3. pull-out-worlds / pull-in-cinema（首页 ↔ 展墙）：共享画幅平滑滑移落位；
 * 4. prefers-reduced-motion 下自动静音降级，零浮层残留。
 */
export function SpatialTransitionProvider({ children }: { children: React.ReactNode }) {
  const reduced = Boolean(useReducedMotion());
  const targetsRef = useRef<Map<string, HTMLElement>>(new Map());
  const [flight, setFlight] = useState<ActiveFlight | null>(null);
  const [VortexComponent, setVortexComponent] = useState<
    VortexModule['VortexPortalCanvas'] | null
  >(() => loadedVortexModule?.VortexPortalCanvas ?? null);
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

  // 仅在桌面宽屏空闲期懒加载并预热唯一 WebGL 星盘分包；移动端彻底跳过 WebGL 编译与下载
  useEffect(() => {
    if (reduced || typeof window === 'undefined' || isCompactViewportOrTouch()) return;
    let cancelled = false;
    const warmUp = () => {
      void loadVortexPortalModule()
        .then((mod) => {
          if (cancelled) return;
          setVortexComponent(() => mod.VortexPortalCanvas);
          mod.warmUpVortexPortal();
        })
        .catch(() => {});
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(warmUp, { timeout: 600 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
      };
    }
    const timerId = window.setTimeout(warmUp, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [reduced]);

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
      const isVortex =
        req.kind === 'dive-into-painting' || req.kind === 'emerge-from-painting';
      // 移动端跳过 WebGL 旋涡，交由纯 GPU 暗房路由溶入呈现，彻底消除首点编译卡顿与显存开销
      if (isVortex && isCompactViewportOrTouch()) return;

      clearTimers();
      const id = ++flightIdRef.current;
      if (isVortex && !loadedVortexModule) {
        void loadVortexPortalModule()
          .then((mod) => {
            setVortexComponent(() => mod.VortexPortalCanvas);
          })
          .catch(() => {
            setFlight((prev) => (prev?.id === id ? null : prev));
          });
      }
      setFlight({ ...req, id, toRect: null });

      // 硬安全熔断：无论快速连续点多少次跳转或弱网冷启等待，绝不滞留浮层
      const safetyMs = isVortex ? 2300 : 960;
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
  const ActiveVortex = VortexComponent || loadedVortexModule?.VortexPortalCanvas || null;

  return (
    <SpatialTransitionContext.Provider value={contextValue}>
      {children}

      {/* A. 桌面端 GPU WebGL 旋转扭曲漩涡传送门（独立懒分包 + 热复用池化） */}
      {flight && isVortexFlight && ActiveVortex && (
        <div
          key={`vortex-flight-${flight.id}`}
          data-testid="spatial-artwork-flight"
          data-flight-kind={flight.kind}
          className="pointer-events-none fixed inset-0 z-50"
        >
          <ActiveVortex
            coverUrl={flight.coverUrl}
            sourceImage={flight.sourceImage}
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

      {/* B. 首页 ↔ 全部小世界展墙：纯 GPU FLIP transform 共享画幅滑移（零布局重排） */}
      <AnimatePresence>
        {flight && !isVortexFlight && flight.fromRect && (() => {
          const from = flight.fromRect;
          const to = flight.toRect;
          const dx = to ? to.left - from.left : 0;
          const dy = to ? to.top - from.top : 0;
          const sx = to
            ? to.width / Math.max(1, from.width)
            : flight.kind === 'pull-out-worlds'
              ? 0.96
              : 1.035;
          const sy = to
            ? to.height / Math.max(1, from.height)
            : flight.kind === 'pull-out-worlds'
              ? 0.96
              : 1.035;
          const preX = to ? dx : (from.width * (1 - sx)) * 0.5;
          const preY = to ? dy : (from.height * (1 - sy)) * 0.5;

          return (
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
                animate={{ opacity: to ? 0 : 0.35 }}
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
                style={{
                  left: from.left,
                  top: from.top,
                  width: from.width,
                  height: from.height,
                  transformOrigin: 'top left',
                }}
                initial={{ x: 0, y: 0, scaleX: 1, scaleY: 1 }}
                animate={{ x: preX, y: preY, scaleX: sx, scaleY: sy }}
                transition={{
                  duration: to ? 0.5 : 0.2,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="fixed overflow-hidden rounded-[2px] border border-[#D4AF6A]/45 bg-[#121419] will-change-transform shadow-[0_38px_96px_-22px_rgba(0,0,0,0.92)]"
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
          );
        })()}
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
