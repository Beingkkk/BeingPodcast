import { AnimatePresence, MotionConfig, motion, useReducedMotion, type Variants } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { PlayerProvider } from './context/PlayerContext';
import { SpatialTransitionProvider } from './context/SpatialTransitionContext';
import { CinemaEntrancePage } from './pages/CinemaEntrancePage';

const loadSpreadReaderPage = () => import('./pages/SpreadReaderPage');
const loadWorldsGalleryPage = () => import('./pages/WorldsGalleryPage');

const SpreadReaderPage = lazy(() =>
  loadSpreadReaderPage().then((m) => ({ default: m.SpreadReaderPage }))
);
const WorldsGalleryPage = lazy(() =>
  loadWorldsGalleryPage().then((m) => ({ default: m.WorldsGalleryPage }))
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

  // 首屏稳定后在空闲时段预拉取次页分包，兼顾首屏轻量解析与跨页瞬时切换
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefetchSecondaryRoutes = () => {
      void loadSpreadReaderPage();
      void loadWorldsGalleryPage();
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(prefetchSecondaryRoutes, { timeout: 2200 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetchSecondaryRoutes, 1200);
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
            <Suspense fallback={<div className="min-h-[100dvh] w-full bg-[#0A0B0E]" />}>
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
    </>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <PlayerProvider>
          <SpatialTransitionProvider>
            <AnimatedRoutes />
          </SpatialTransitionProvider>
        </PlayerProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
