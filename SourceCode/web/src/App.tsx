import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { PlayerProvider } from './context/PlayerContext';
import { SpatialTransitionProvider } from './context/SpatialTransitionContext';
import { CinemaEntrancePage } from './pages/CinemaEntrancePage';
import { SpreadReaderPage } from './pages/SpreadReaderPage';
import { WorldsGalleryPage } from './pages/WorldsGalleryPage';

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

function AnimatedRoutes() {
  const location = useLocation();
  const reduced = Boolean(useReducedMotion());
  const current = classifyRoute(location.pathname);

  const prevRouteRef = useRef<{ group: RouteGroup; key: string }>(current);
  const lockedSpecRef = useRef<{
    key: string;
    spec: ReturnType<typeof getTransitionSpec>;
    flashId: number;
  }>({
    key: current.key,
    spec: getTransitionSpec(current.group, current.group, false, reduced),
    flashId: 0,
  });

  if (lockedSpecRef.current.key !== current.key) {
    const nextSpec = getTransitionSpec(prevRouteRef.current.group, current.group, true, reduced);
    lockedSpecRef.current = {
      key: current.key,
      spec: nextSpec,
      flashId: lockedSpecRef.current.flashId + 1,
    };
  }

  useEffect(() => {
    prevRouteRef.current = current;
  }, [current.group, current.key]);

  const { spec, flashId } = lockedSpecRef.current;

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
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.key}
            data-route-group={current.group}
            initial={spec.initial}
            animate={spec.animate}
            exit={spec.exit}
            className="min-h-[100dvh] w-full"
          >
            <Routes location={location}>
              <Route path="/" element={<CinemaEntrancePage />} />
              <Route path="/worlds" element={<WorldsGalleryPage />} />
              <Route path="/column/:columnId" element={<WorldsGalleryPage />} />
              <Route path="/episode/:slug" element={<SpreadReaderPage />} />
              <Route path="/about" element={<CinemaEntrancePage openAboutOnMount />} />
            </Routes>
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
