import { useReducedMotion } from 'motion/react';
import { memo, useEffect, useId, useRef } from 'react';
import type { CoverPalette } from '../lib/coverPalette';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';

const TARGET_RPM_DEG_PER_SEC = 20; // 360° / 18s，与原 18s 优雅黑胶转速完全一致
const STOP_OMEGA_EPSILON = 0.08;

interface CraftVinylDiscProps {
  palette?: CoverPalette;
  isSpinning?: boolean;
  reactive?: boolean;
  hoverRotate?: boolean;
  episodeNumber?: number;
  className?: string;
}

function rgbStr(c: [number, number, number], a: number): string {
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * 暗房收藏级精工黑胶唱片（SVG + 高定光影）：
 * 专为深色暗房背景雕刻：
 * 1. 香槟银外缘倒角亮边 + 微彩边缘反光，使黑胶在深黑背景下轮廓清晰锐利；
 * 2. 深石墨黑曜石盘面 + 双对角蝶翼绸缎反光（模拟美术馆顶射灯在微音槽上的光学漫反射）；
 * 3. 真实感多组精密同心微音槽（含曲目分隔亮带与 lead-out 静音区）；
 * 4. 实体感印刷中心圆标（当集水彩双色温 + 细金内圈线 + 精密金属拉丝主轴孔）。
 */
export const CraftVinylDisc = memo(function CraftVinylDisc({
  palette = DEFAULT_STUDY_PALETTE,
  isSpinning = false,
  reactive = false,
  hoverRotate = true,
  episodeNumber = 1,
  className = '',
}: CraftVinylDiscProps) {
  const uid = useId().replace(/:/g, '');
  const reduced = Boolean(useReducedMotion());
  const rotorRef = useRef<HTMLDivElement | null>(null);
  const angleRef = useRef<number>(0);
  const omegaRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const lastNowRef = useRef<number>(0);
  const lastPhysicsStateRef = useRef<string>('');
  const spinningRef = useRef<boolean>(isSpinning);
  spinningRef.current = isSpinning;

  // 真实唱盘物理角速度惯性控制（零 React 高频重渲染）：
  // 起播经约 0.42s 电机扭矩平滑提速至 20°/s；暂停或切歌经约 0.55s 真实惯性滑行缓停并保留当前音槽停驻角度，彻底静止或切后台时自动停转 rAF。
  useEffect(() => {
    const el = rotorRef.current;
    if (!el) return;

    const setPhysicsAttr = (nextState: string) => {
      if (lastPhysicsStateRef.current === nextState) return;
      lastPhysicsStateRef.current = nextState;
      el.setAttribute('data-vinyl-physics', nextState);
    };

    if (reduced) {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      omegaRef.current = 0;
      el.style.transform = '';
      setPhysicsAttr('reduced');
      return;
    }

    const runStep = (nowMs: number) => {
      if (document.hidden) {
        rafRef.current = 0;
        lastNowRef.current = 0;
        return;
      }

      const dtSec =
        lastNowRef.current > 0
          ? Math.min(0.05, Math.max(0.004, (nowMs - lastNowRef.current) / 1000))
          : 0.0167;
      lastNowRef.current = nowMs;

      if (spinningRef.current) {
        const accel = 1 - Math.exp(-dtSec * 7.5);
        omegaRef.current += (TARGET_RPM_DEG_PER_SEC - omegaRef.current) * accel;
        setPhysicsAttr('spinning');
      } else {
        omegaRef.current *= Math.exp(-dtSec * 5.2);
        if (omegaRef.current <= STOP_OMEGA_EPSILON) {
          omegaRef.current = 0;
          setPhysicsAttr('idle');
          rafRef.current = 0;
          lastNowRef.current = 0;
          return;
        }
        setPhysicsAttr('coasting');
      }

      angleRef.current = (angleRef.current + omegaRef.current * dtSec) % 360;
      el.style.transform = `rotate(${angleRef.current.toFixed(3)}deg)`;
      rafRef.current = window.requestAnimationFrame(runStep);
    };

    const startIfNeeded = () => {
      if (document.hidden) return;
      if (spinningRef.current || omegaRef.current > STOP_OMEGA_EPSILON) {
        if (!rafRef.current) {
          lastNowRef.current = 0;
          setPhysicsAttr(spinningRef.current ? 'spinning' : 'coasting');
          rafRef.current = window.requestAnimationFrame(runStep);
        }
      } else {
        setPhysicsAttr('idle');
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafRef.current) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = 0;
        }
        lastNowRef.current = 0;
      } else {
        startIfNeeded();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    startIfNeeded();

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [isSpinning, reduced]);

  const p = palette.primary;
  const s = palette.secondary;
  const epLabel = `SIDE A · ${String(episodeNumber).padStart(2, '0')}`;

  return (
    <div
      className={`relative h-full w-full rounded-full ${className}`}
      style={{
        boxShadow: `0 0 0 1px rgba(245, 240, 228, 0.28), 0 0 28px -8px ${rgbStr(
          p,
          isSpinning ? 0.52 : 0.28
        )}, 0 18px 44px -14px rgba(0, 0, 0, 0.92)`,
      }}
    >
      {/* 外层微悬停轻偏（与物理惯性角速度层独立，互不打架） */}
      <div
        className={`relative h-full w-full overflow-hidden rounded-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          !isSpinning && hoverRotate ? 'group-hover:rotate-[16deg]' : ''
        }`}
      >
        {/* 物理唱盘惯性旋转层：黑曜石纹路盘面与实体印刷中心圆标 */}
        <div
          ref={rotorRef}
          data-vinyl-physics={reduced ? 'reduced' : isSpinning ? 'spinning' : 'idle'}
          style={!reduced ? { animation: 'none' } : undefined}
          className={`relative h-full w-full will-change-transform ${
            isSpinning ? 'vinyl-spinning' : ''
          }`}
        >
        <svg
          viewBox="0 0 400 400"
          className="h-full w-full"
          aria-hidden="true"
        >
          <defs>
            {/* 深石墨黑曜石基底（微提亮暗部，避免死黑吞没） */}
            <radialGradient id={`base-${uid}`} cx="44%" cy="38%" r="64%">
              <stop offset="0%" stopColor="#2A2D36" />
              <stop offset="48%" stopColor="#1A1C23" />
              <stop offset="86%" stopColor="#12141A" />
              <stop offset="100%" stopColor="#262932" />
            </radialGradient>

            {/* 香槟银外缘倒角高光渐变 */}
            <linearGradient id={`rim-${uid}`} x1="12%" y1="10%" x2="88%" y2="90%">
              <stop offset="0%" stopColor="rgba(255, 248, 232, 0.72)" />
              <stop offset="32%" stopColor={`rgba(${p[0]}, ${p[1]}, ${p[2]}, 0.55)`} />
              <stop offset="68%" stopColor="rgba(255, 255, 255, 0.16)" />
              <stop offset="100%" stopColor="rgba(245, 236, 214, 0.62)" />
            </linearGradient>

            {/* 唱片实体中心圆标渐变 */}
            <radialGradient id={`label-${uid}`} cx="35%" cy="32%" r="72%">
              <stop offset="0%" stopColor={rgbStr(p, 0.96)} />
              <stop offset="68%" stopColor={rgbStr(s, 0.92)} />
              <stop offset="100%" stopColor="#181A22" />
            </radialGradient>

            {/* 中心圆标金属主轴孔 */}
            <linearGradient id={`spindle-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F5EFE2" />
              <stop offset="50%" stopColor="#B8B09E" />
              <stop offset="100%" stopColor="#E8DFCD" />
            </linearGradient>

            {/* 唱片中心标弧形排字路径 */}
            <path
              id={`arc-${uid}`}
              d="M 200 156 A 44 44 0 1 1 199.9 156"
              fill="none"
            />
          </defs>

          {/* 黑曜石盘体 */}
          <circle cx="200" cy="200" r="198" fill={`url(#base-${uid})`} />

          {/* 精密多组微音槽（模拟真实黑胶曲目分组与静音亮槽） */}
          <g fill="none">
            {[
              191, 187, 183, 179, 175, 171, 167,
              159, 155, 151, 147, 143, 139, 135, 131,
              123, 119, 115, 111, 107, 103, 99,
              91, 87, 83,
            ].map((r, idx) => (
              <circle
                key={r}
                cx="200"
                cy="200"
                r={r}
                stroke={
                  idx % 3 === 0
                    ? 'rgba(248, 244, 236, 0.14)'
                    : 'rgba(255, 255, 255, 0.065)'
                }
                strokeWidth={idx % 5 === 0 ? 0.9 : 0.6}
              />
            ))}

            {/* 曲目分隔极细香槟亮槽 */}
            <circle cx="200" cy="200" r="163" stroke="rgba(245, 236, 214, 0.26)" strokeWidth="1" />
            <circle cx="200" cy="200" r="127" stroke="rgba(245, 236, 214, 0.22)" strokeWidth="0.9" />
            <circle cx="200" cy="200" r="95" stroke={`rgba(${p[0]}, ${p[1]}, ${p[2]}, 0.36)`} strokeWidth="0.9" />
          </g>

          {/* 外圈香槟银倒角亮边与内导槽细线 */}
          <circle cx="200" cy="200" r="197.5" fill="none" stroke={`url(#rim-${uid})`} strokeWidth="2.2" />
          <circle cx="200" cy="200" r="193.5" fill="none" stroke="rgba(255, 255, 255, 0.18)" strokeWidth="0.7" />

          {/* 实体印刷中心圆标（含金丝外框、弧形细字与金属孔环） */}
          <circle
            cx="200"
            cy="200"
            r="68"
            fill={`url(#label-${uid})`}
            stroke="rgba(245, 236, 214, 0.55)"
            strokeWidth="1.2"
          />
          <circle
            cx="200"
            cy="200"
            r="60"
            fill="none"
            stroke="rgba(255, 255, 255, 0.34)"
            strokeWidth="0.7"
            strokeDasharray="2 3"
          />
          <circle
            cx="200"
            cy="200"
            r="34"
            fill="none"
            stroke="rgba(255, 255, 255, 0.28)"
            strokeWidth="0.65"
          />

          {/* 微印刷中心标文字 */}
          <text
            fill="rgba(250, 247, 240, 0.86)"
            fontSize="7.2"
            letterSpacing="3.4"
            fontFamily="system-ui, sans-serif"
          >
            <textPath href={`#arc-${uid}`} startOffset="12%">
              {`BEING SMALL WORLD · ${epLabel}`}
            </textPath>
          </text>

          {/* 精密金属拉丝主轴孔 */}
          <circle
            cx="200"
            cy="200"
            r="11.5"
            fill="#0B0C10"
            stroke={`url(#spindle-${uid})`}
            strokeWidth="2.2"
          />
          <circle cx="200" cy="200" r="6.5" fill="#0A0B0E" />
        </svg>
        </div>
      </div>

      {/* 静止顶光层：真实黑胶在美术馆顶射灯下永恒稳定的「双蝶翼绸缎折射高光」（播歌态随音乐节奏轻摆呼吸） */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full will-change-transform"
        style={{
          transform: reactive && isSpinning ? 'rotate(var(--rhythm-sheen-deg, 0deg))' : undefined,
          opacity:
            reactive && isSpinning
              ? 'calc(0.78 + var(--rhythm-energy, 0) * 0.14 + var(--rhythm-beat, 0) * 0.08)'
              : 1,
          background: `conic-gradient(
            from 18deg,
            rgba(255, 250, 240, ${reactive && isSpinning ? '0.32' : '0.22'}) 0deg,
            rgba(${p[0]}, ${p[1]}, ${p[2]}, ${reactive && isSpinning ? '0.24' : '0.14'}) 18deg,
            transparent 46deg,
            transparent 156deg,
            rgba(255, 246, 224, ${reactive && isSpinning ? '0.28' : '0.18'}) 186deg,
            rgba(${s[0]}, ${s[1]}, ${s[2]}, ${reactive && isSpinning ? '0.2' : '0.12'}) 206deg,
            transparent 236deg,
            transparent 336deg,
            rgba(255, 250, 240, ${reactive && isSpinning ? '0.32' : '0.22'}) 360deg
          )`,
          mixBlendMode: 'screen',
        }}
      />

      {/* 音乐节拍响应层：微音槽光泽脉动 + 香槟金外缘倒角亮环（仅在播歌实时律动态激活） */}
      {reactive && isSpinning && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              opacity: 'calc(0.14 + var(--rhythm-beat, 0) * 0.62 + var(--rhythm-energy, 0) * 0.24)',
              background: `radial-gradient(
                circle at center,
                transparent 30%,
                rgba(245, 224, 178, 0.22) 34%,
                transparent 40%,
                rgba(${p[0]}, ${p[1]}, ${p[2]}, 0.16) 62%,
                transparent 74%,
                rgba(248, 232, 196, 0.28) 95%,
                rgba(${p[0]}, ${p[1]}, ${p[2]}, 0.44) 100%
              )`,
              mixBlendMode: 'screen',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-[2px] rounded-full"
            style={{
              opacity: 'calc(0.18 + var(--rhythm-beat, 0) * 0.68 + var(--rhythm-energy, 0) * 0.14)',
              boxShadow: `inset 0 0 10px 1px rgba(248, 232, 196, 0.55), 0 0 24px 2px ${rgbStr(
                p,
                0.55
              )}, 0 0 42px -4px rgba(245, 224, 178, 0.42)`,
            }}
          />
        </>
      )}
    </div>
  );
});
