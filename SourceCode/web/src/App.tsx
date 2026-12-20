import { AnimatePresence, MotionConfig, motion, useReducedMotion, type Variants } from 'motion/react';
import { Component, lazy, Suspense, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { PlayerProvider } from './context/PlayerContext';
import { SpatialTransitionProvider } from './context/SpatialTransitionContext';
import { BLUEPRINT_TOGGLE_EVENT } from './lib/blueprintTrigger';
import { isDynamicChunkError, recoverFromStaleChunkError } from './lib/chunkRecovery';
import { isCompactViewportOrTouch, shouldSaveData, useIsDesktopLg } from './lib/perfProfile';
import {
  preloadSpreadReaderPage,
  preloadWorldsGalleryPage,
  SpreadReaderPage,
  WorldsGalleryPage,
} from './lib/routePreload';
import { CinemaEntrancePage } from './pages/CinemaEntrancePage';

const BlueprintXRayOverlay = lazy(() =>
  import('./components/BlueprintXRayOverlay').then((m) => ({
    default: m.BlueprintXRayOverlay,
  }))
);

type RouteGroup = 'cinema' | 'worlds' | 'episode';

function classifyRoute(pathname: string): { group: RouteGroup; key: string } {
  if (pathname.startsWith('/episode/')) {
    return { group: 'episode', key: pathname };
  }
  if (pathname.startsWith('/worlds') || pathname.startsWith('/column/')) {
    return { group: 'worlds', key: 'worlds' };
  }
  return { group: 'cinema', key: 'cinema' };
}

/**
 * 路由过渡严格仅做纯透明度与时间节奏编排，绝不对包含 `fixed inset-0` 背景的整页容器
 * 施加 scale / rotate / x 变换：
 * 1. 彻底杜绝返回首页时因 transform 劫持 containing block 造成四周露黑边、画面未铺满；
 * 2. 保护单篇阅读页与展墙页原生 position: sticky 与像素级 toRect 测量；
 * 3. 空间纵深旋转吸入/拉出由满屏 WebGL VortexPortalCanvas 全权呈现。
 */
function getTransitionSpec(
  fromGroup: RouteGroup,
  toGroup: RouteGroup,
  routeChanged: boolean,
  reduced: boolean
) {
  if (reduced || !routeChanged) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.01 } },
      exit: { opacity: 0, transition: { duration: 0.01 } },
      showApertureFlash: false,
    };
  }

  const enterEase = [0.22, 1, 0.36, 1] as const;
  const exitEase = [0.4, 0, 1, 1] as const;

  // 吸入画中（配合 960ms WebGL 星盘光圈穿越）：旧页在漩涡合拢期间平滑退场，单篇在光圈洞开前就绪
  if (toGroup === 'episode' && fromGroup !== 'episode') {
    return {
      initial: { opacity: 0 },
      animate: {
        opacity: 1,
        transition: { duration: 0.28, delay: 0.04, ease: enterEase },
      },
      exit: {
        opacity: 0,
        transition: { duration: 0.26, ease: exitEase },
      },
      showApertureFlash: true,
    };
  }

  // 单篇之间翻页（上一篇 / 下一篇）：暗房柔和溶入
  if (toGroup === 'episode' && fromGroup === 'episode') {
    return {
      initial: { opacity: 0 },
      animate: {
        opacity: 1,
        transition: { duration: 0.3, ease: enterEase },
      },
      exit: {
        opacity: 0,
        transition: { duration: 0.16, ease: exitEase },
      },
      showApertureFlash: true,
    };
  }

  // 从画中退出回到首页或展墙（配合反向解旋星盘光圈）：漩涡合拢瞬间完成满屏切换，绝无缩边黑框
  if (fromGroup === 'episode') {
    return {
      initial: { opacity: 0 },
      animate: {
        opacity: 1,
        transition: { duration: 0.26, delay: 0.02, ease: enterEase },
      },
      exit: {
        opacity: 0,
        transition: { duration: 0.25, ease: exitEase },
      },
      showApertureFlash: true,
    };
  }

  // 首页 ↔ 全部小世界展墙：满屏暗房平滑溶入 + 共享画幅滑移
  return {
    initial: { opacity: 0 },
    animate: {
      opacity: 1,
      transition: { duration: 0.32, ease: enterEase },
    },
    exit: {
      opacity: 0,
      transition: { duration: 0.16, ease: exitEase },
    },
    showApertureFlash: true,
  };
}

type TransitionSpec = ReturnType<typeof getTransitionSpec>;

const ROUTE_VARIANTS: Variants = {
  initial: (spec: TransitionSpec) => spec.initial,
  animate: (spec: TransitionSpec) => spec.animate,
  exit: (spec: TransitionSpec) => spec.exit,
};

function AnimatedRoutes() {
  const location = useLocation();
  const reduced = Boolean(useReducedMotion());
  const current = classifyRoute(location.pathname);

  const [routeNav, setRouteNav] = useState<{
    key: string;
    group: RouteGroup;
    prevGroup: RouteGroup;
    changed: boolean;
    flashId: number;
  }>({
    key: current.key,
    group: current.group,
    prevGroup: current.group,
    changed: false,
    flashId: 0,
  });

  if (routeNav.key !== current.key) {
    setRouteNav({
      key: current.key,
      group: current.group,
      prevGroup: routeNav.group,
      changed: true,
      flashId: routeNav.flashId + 1,
    });
  }

  const spec = getTransitionSpec(routeNav.prevGroup, routeNav.group, routeNav.changed, reduced);
  const { flashId } = routeNav;
  const isDesktopLg = useIsDesktopLg();
  const [blueprintOpen, setBlueprintOpen] = useState(false);
  const archBufferRef = useRef<{ seq: string; ts: number }>({ seq: '', ts: 0 });

  // 小窗口 / 手机尺寸（< 1024px）自动收起并禁用透视层
  useEffect(() => {
    if (!isDesktopLg && blueprintOpen) {
      setBlueprintOpen(false);
    }
  }, [isDesktopLg, blueprintOpen]);

  // 桌面端（>= 1024px）暗房灵魂彩蛋：非输入态连续敲击 `arch` 或三击首页顶栏英文标开关「架构底稿透视」
  useEffect(() => {
    if (!isDesktopLg) return;
    const onToggleEvent = () => {
      if (window.innerWidth < 1024) return;
      setBlueprintOpen((prev) => !prev);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && blueprintOpen) {
        e.preventDefault();
        e.stopPropagation();
        setBlueprintOpen(false);
        return;
      }
      if (window.innerWidth < 1024) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      const ch = e.key.toLowerCase();
      if (ch < 'a' || ch > 'z') {
        archBufferRef.current = { seq: '', ts: 0 };
        return;
      }
      const now = performance.now();
      const prev = archBufferRef.current;
      const nextSeq = (now - prev.ts <= 1800 ? prev.seq + ch : ch).slice(-4);
      archBufferRef.current = { seq: nextSeq, ts: now };
      if (nextSeq === 'arch') {
        archBufferRef.current = { seq: '', ts: 0 };
        setBlueprintOpen((v) => !v);
      }
    };
    window.addEventListener(BLUEPRINT_TOGGLE_EVENT, onToggleEvent);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener(BLUEPRINT_TOGGLE_EVENT, onToggleEvent);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [blueprintOpen, isDesktopLg]);

  // 仅在桌面宽屏且非省流模式下于首屏空闲期预拉取次页分包；移动端优先把带宽让给首屏封面与音频缓冲
  useEffect(() => {
    if (typeof window === 'undefined' || isCompactViewportOrTouch() || shouldSaveData()) return;
    const prefetchSecondaryRoutes = () => {
      void preloadSpreadReaderPage();
      void preloadWorldsGalleryPage();
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(prefetchSecondaryRoutes, { timeout: 1200 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetchSecondaryRoutes, 500);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      {/* 穿画瞬间顶部掠过的 1.5px 香槟金光学定焦丝线 */}
      <AnimatePresence>
        {flashId > 0 && spec.showApertureFlash && (
          <motion.div
            key={`sweep-${flashId}`}
            aria-hidden="true"
            initial={{ scaleX: 0, opacity: 0.95 }}
            animate={{ scaleX: 1, opacity: [0.95, 0.78, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: 'left center' }}
            className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[1.5px] bg-gradient-to-r from-transparent via-[#D4AF6A] to-[#F5F2EB]/85"
          />
        )}
      </AnimatePresence>

      <div className="min-h-[100dvh] w-full overflow-x-clip">
        <AnimatePresence mode="wait" initial={false} custom={spec}>
          <motion.div
            key={current.key}
            data-route-group={current.group}
            custom={spec}
            variants={ROUTE_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            className="min-h-[100dvh] w-full"
          >
            <Suspense fallback={<div className="min-h-[100dvh] w-full bg-[#0B0A0C]" />}>
              <Routes location={location}>
                <Route path="/" element={<CinemaEntrancePage />} />
                <Route path="/worlds" element={<WorldsGalleryPage />} />
                <Route path="/column/:columnId" element={<WorldsGalleryPage />} />
                <Route path="/episode/:slug" element={<SpreadReaderPage />} />
                <Route path="/about" element={<CinemaEntrancePage openAboutOnMount />} />
              </Routes>
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </div>
      <Suspense fallback={null}>
        {isDesktopLg && blueprintOpen && (
          <BlueprintXRayOverlay
            open={blueprintOpen}
            onClose={() => setBlueprintOpen(false)}
          />
        )}
      </Suspense>
    </>
  );
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    if (isDynamicChunkError(error)) {
      recoverFromStaleChunkError();
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-[#0B0A0C] px-6 text-center text-[#F2EDE2]">
        <p className="font-num-tabular text-[10.5px] uppercase tracking-[0.24em] text-[#D4AF6A]/78">
          BEING&apos;S SMALL WORLD
        </p>
        <h1 className="mt-3 font-editorial text-xl font-normal text-[#F6F1E6]">
          页面刚刚更新，资源需要重新对齐
        </h1>
        <p className="mt-2 max-w-[36ch] font-editorial text-sm leading-relaxed text-[#E6DFD2]/62">
          轻点下方按钮重新加载最新版本，即可恢复完整暗房阅读与播放体验。
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex h-10 cursor-pointer items-center rounded-full bg-[#F5F2EB] px-5 text-xs font-medium text-[#0E0F12] transition-colors hover:bg-white"
        >
          重新加载
        </button>
      </div>
    );
  }
}

export function App() {
  return (
    <AppErrorBoundary>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <PlayerProvider>
            <SpatialTransitionProvider>
              <AnimatedRoutes />
            </SpatialTransitionProvider>
          </PlayerProvider>
        </BrowserRouter>
      </MotionConfig>
    </AppErrorBoundary>
  );
}

export default App;
