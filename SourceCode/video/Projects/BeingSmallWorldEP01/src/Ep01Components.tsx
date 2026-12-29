import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import {
  FONT_EDITORIAL_ITALIC,
  FONT_KAI,
  FONT_MONO,
  FONT_SERIF,
  FourPointStar,
  FrameSequenceLayer,
  clamp01,
  easeInOut,
  easeOut,
  mix,
  prog,
} from "../../../shared/remotion/small-world";

function cubicPt(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  t: number,
): [number, number] {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  return [
    uu * u * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + tt * t * p3[0],
    uu * u * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + tt * t * p3[1],
  ];
}

/**
 * ACT 1 专属（方向 1）：开篇暗底松节油薄涂 + 斜向冷雾微光 + 纵深光尘 + 极淡星轨残影
 * 挂在 OpeningOilBrushReveal 的 underwashLayer 底层，彻底消灭 0 -- 2.87s 纯黑平板空旷感：
 * - 第 0 秒即透出同源 exp01 极低明度柔焦冷普鲁士油画底色（骨稳 0px 对齐），让画布有真实油彩肌理；
 * - 左上顺书桌斜阳角度透出一缕冷青 × 淡琥珀斜光雾 + 7 粒远近双层缓漂光尘；
 * - 到 f86 刮刀起笔时，三层亮色油画笔触直接叠绘在薄涂暗底之上，像暗画被斜阳一笔笔点燃亮起。
 */
const UNDERWASH_DUST = [
  { x0: 255, y0: 118, dx: 96, dy: 72, r: 2.6, cool: false, op: 0.48 },
  { x0: 412, y0: 215, dx: 82, dy: 64, r: 1.7, cool: true, op: 0.42 },
  { x0: 540, y0: 286, dx: 108, dy: 82, r: 2.9, cool: false, op: 0.52 },
  { x0: 668, y0: 392, dx: 90, dy: 66, r: 1.5, cool: true, op: 0.36 },
  { x0: 334, y0: 356, dx: 76, dy: 58, r: 2.1, cool: true, op: 0.38 },
  { x0: 785, y0: 468, dx: 88, dy: 64, r: 2.3, cool: false, op: 0.44 },
  { x0: 1190, y0: 290, dx: 60, dy: 44, r: 1.6, cool: true, op: 0.30 },
] as const;

export const OpeningTurpentineUnderwash: React.FC<{
  frame: number;
  brushStart?: number;
  brushEnd?: number;
}> = ({ frame, brushStart = 86, brushEnd = 186 }) => {
  if (frame >= brushEnd) return null;

  const enterP = easeOut(prog(frame, 0, 26));
  const beamBreath = 0.88 + 0.16 * easeInOut(prog(frame, 0, brushStart));
  const preT = prog(frame, 0, brushEnd);
  const paintRevealFade = 1 - easeInOut(prog(frame, brushStart + 28, brushEnd - 8));

  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      {/* 1) 同源 exp01 冷普鲁士松节油薄涂底画（1:1 零错位锁定，低明度柔焦隐现油画笔触与书桌剪影） */}
      <AbsoluteFill
        style={{
          opacity: mix(0.28, 0.38, enterP),
          filter: "blur(3.2px) saturate(0.46) brightness(0.48) contrast(1.08)",
          transform: "scale(1.008)",
        }}
      >
        <FrameSequenceLayer
          dir="being-small-world-ep01/oil-ultrasmooth/exp01"
          totalFrames={234}
          sourceFps={30}
          compFps={30}
          startFrame={0}
          frame={frame}
          speed={1.0}
          loop
        />
      </AbsoluteFill>

      {/* 2) 深普鲁士夜幕轻罩染（稳住冷暗深邃基调，让中央霞鹜文楷手写句通透呼吸） */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 68% 64% at 48% 46%, rgba(11, 18, 32, 0.44) 0%, rgba(7, 11, 20, 0.72) 64%, rgba(5, 8, 15, 0.88) 100%)",
        }}
      />

      {/* 3) 顺书桌原光柱角度（左上 -> 画心书桌）的一缕冷雾琥珀微光束 + 远景淡星轨 + 7 粒纵深光尘 */}
      {paintRevealFade > 0.005 && (
        <svg
          viewBox="0 0 1920 1080"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            mixBlendMode: "screen",
            opacity: enterP * paintRevealFade,
          }}
        >
          <defs>
            <filter
              id="ep01-underwash-beam-soft"
              filterUnits="userSpaceOnUse"
              x="-120"
              y="-140"
              width="2160"
              height="1360"
            >
              <feGaussianBlur stdDeviation="56" />
            </filter>
            <linearGradient id="ep01-underwash-beam-grad" x1="16%" y1="0%" x2="72%" y2="86%">
              <stop offset="0%" stopColor="rgba(166, 198, 218, 0.20)" />
              <stop offset="38%" stopColor="rgba(226, 190, 134, 0.16)" />
              <stop offset="74%" stopColor="rgba(218, 174, 108, 0.09)" />
              <stop offset="100%" stopColor="rgba(218, 174, 108, 0)" />
            </linearGradient>
            <radialGradient id="ep01-underwash-desk-haze" cx="54%" cy="56%" r="36%">
              <stop offset="0%" stopColor="rgba(232, 188, 122, 0.12)" />
              <stop offset="55%" stopColor="rgba(116, 154, 182, 0.05)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
          </defs>

          {/* 极柔斜向空气光雾（与 f86 后真斜阳同角，预先注入空气与纵深） */}
          <polygon
            points="250,-80 570,-80 1240,1140 770,1140"
            fill="url(#ep01-underwash-beam-grad)"
            filter="url(#ep01-underwash-beam-soft)"
            opacity={beamBreath}
          />
          <rect width="1920" height="1080" fill="url(#ep01-underwash-desk-haze)" opacity={beamBreath} />

          {/* 远景一缕极淡 -17° 香槟星轨残影（遥遥预告 f86 展开的星璇） */}
          <ellipse
            cx={1260}
            cy={490}
            rx={690}
            ry={268}
            transform="rotate(-17 1260 490)"
            fill="none"
            stroke="rgba(226, 198, 146, 0.15)"
            strokeWidth={1.1}
          />

          {/* 7 粒在斜光中缓漂的纵深光尘 */}
          {UNDERWASH_DUST.map((d, idx) => {
            const x = d.x0 + d.dx * preT;
            const y = d.y0 + d.dy * preT;
            const pulse = 0.72 + 0.28 * Math.sin(preT * Math.PI * 1.6 + idx * 1.1);
            return (
              <g key={idx} opacity={d.op * pulse}>
                <circle
                  cx={x}
                  cy={y}
                  r={d.r * 3.4}
                  fill={d.cool ? "rgba(176, 208, 228, 0.26)" : "rgba(246, 214, 152, 0.28)"}
                />
                <circle cx={x} cy={y} r={d.r} fill={d.cool ? "#DCECF7" : "#FCEAC2"} />
              </g>
            );
          })}
        </svg>
      )}
    </AbsoluteFill>
  );
};

/**
 * ACT 1 专属：游移刻度 → 制动收束成斜向光轨（视觉翻译「刚量好的刻度，一抬头又往后退 → 找到此刻的落脚点」）
 * 严守「动一次到位，绝不做循环小玩具」纪律：
 * - f0..f86：香槟金细刻度尺缓缓向左后方漂移，微带景深失重感
 * - f86..f122：精准踩中「落脚点」原声，漂移平滑制动归零，刻度收敛为沿书桌斜阳角度的一道安静暖光参考线
 * - f150..f222：自然退入油画暗部，留待 ACT 3 尾段「此刻，我确实站在这里」再次以静止姿态闭环呼应
 */
export const DriftingScaleField: React.FC<{
  frame: number;
  brakeFrame?: number;
  exitFrame?: number;
}> = ({ frame, brakeFrame = 86, exitFrame = 216 }) => {
  if (frame > exitFrame + 6) return null;

  const enterOp = easeOut(prog(frame, 0, 20));
  const exitOp = 1 - easeInOut(prog(frame, exitFrame - 28, exitFrame));
  const globalOp = enterOp * exitOp;
  if (globalOp <= 0.004) return null;

  // f0..brakeFrame 匀速偏缓向左漂移，brakeFrame..+32 柔和制动至完全静止
  const driftPhase =
    frame <= brakeFrame
      ? frame * 1.45
      : brakeFrame * 1.45 + 24 * easeOut(prog(frame, brakeFrame, brakeFrame + 32));

  // 收束进度：水平游移刻度线在制动后轻柔隐退，转成一道指向书桌暖光中心的斜角光轨
  const lockP = easeInOut(prog(frame, brakeFrame + 2, brakeFrame + 44));
  const rulerOp = (1 - lockP * 0.72) * 0.64;
  const beamGuideOp = easeOut(prog(frame, brakeFrame + 4, brakeFrame + 30)) * (1 - prog(frame, brakeFrame + 68, brakeFrame + 108));

  const ticks: number[] = [];
  for (let i = -4; i <= 44; i++) {
    ticks.push(i);
  }

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        opacity: globalOp,
      }}
    >
      <defs>
        <linearGradient id="ep01-scale-line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(226, 198, 148, 0)" />
          <stop offset="18%" stopColor="rgba(226, 198, 148, 0.42)" />
          <stop offset="50%" stopColor="rgba(244, 218, 168, 0.68)" />
          <stop offset="82%" stopColor="rgba(226, 198, 148, 0.42)" />
          <stop offset="100%" stopColor="rgba(226, 198, 148, 0)" />
        </linearGradient>
        <linearGradient id="ep01-beam-guide-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(252, 228, 178, 0)" />
          <stop offset="35%" stopColor="rgba(248, 220, 166, 0.56)" />
          <stop offset="78%" stopColor="rgba(226, 182, 118, 0.24)" />
          <stop offset="100%" stopColor="rgba(226, 182, 118, 0)" />
        </linearGradient>
      </defs>

      {/* 上下两条极轻游移基准线（水平漂移、非 HUD 网格，保留纯粹美术馆空间留白） */}
      {rulerOp > 0.01 && (
        <g opacity={rulerOp}>
          <line x1={180} y1={650} x2={1740} y2={650} stroke="url(#ep01-scale-line-grad)" strokeWidth={1} />
          <g transform={`translate(${(-driftPhase % 48).toFixed(2)}, 0)`}>
            {ticks.map((i) => {
              const x = 180 + i * 48;
              const isMajor = ((i % 5) + 5) % 5 === 0;
              const distCenter = Math.abs(x - 960) / 820;
              const edgeFade = Math.max(0, 1 - distCenter * distCenter);
              if (edgeFade <= 0.02) return null;
              return (
                <g key={i} opacity={edgeFade}>
                  <line
                    x1={x}
                    y1={isMajor ? 639 : 645}
                    x2={x}
                    y2={isMajor ? 661 : 655}
                    stroke="#E8CCA0"
                    strokeWidth={isMajor ? 1.25 : 0.8}
                    opacity={isMajor ? 0.72 : 0.36}
                  />
                </g>
              );
            })}
          </g>
          {/* 极轻次级远景游移标尺（轻微不同步速度形成空间失重感） */}
          <g opacity={0.28} transform={`translate(${(-(driftPhase * 0.52) % 96).toFixed(2)}, 0)`}>
            {ticks.slice(0, 24).map((i) => {
              const x = 220 + i * 96;
              return (
                <line
                  key={`b-${i}`}
                  x1={x}
                  y1={410}
                  x2={x}
                  y2={424}
                  stroke="#BFD4E2"
                  strokeWidth={0.85}
                />
              );
            })}
          </g>
        </g>
      )}

      {/* 制动瞬间：沿书桌斜阳角度（左上 -> 画心书桌）凝出一道克制金光参考线，牵引刮刀油画起笔 */}
      {beamGuideOp > 0.008 && (
        <g opacity={beamGuideOp}>
          <path
            d="M 280 96 L 980 612"
            stroke="url(#ep01-beam-guide-grad)"
            strokeWidth={1.6}
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - easeOut(prog(frame, brakeFrame + 2, brakeFrame + 32))}
          />
          <circle cx={960} cy={597} r={mix(16, 4.5, easeOut(prog(frame, brakeFrame + 10, brakeFrame + 34)))} fill="none" stroke="#F6DCAA" strokeWidth={1.2} opacity={0.75} />
          <circle cx={960} cy={597} r={3.2} fill="#FCEAC2" />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// 彩蛋 1（ACT 1，约 5.5s）：书桌纸面落下一笔「眼前这一行」
// 经像素网格实测 exp01 摊开纸页透视四角 TL(960,566) TR(1100,600) BL(858,696) BR(1004,728)（斜角 +13.2°），
// 顺着纸面透视在中腹奶油纸面轻轻写下半行琥珀金手写微迹并停住一颗暖金句点，亮起 1 秒多后自然融进油画颜料。
// 背后暗号：《乐观那一步》原词「远处的刻度还在变，我先把眼前这一行写完」。
// ============================================================================
const DESK_INK_STROKES: Array<{
  id: string;
  d: string;
  t0: number;
  t1: number;
  pts: Array<[number, number]>;
}> = [
  // 四段沿纸面 +13.2° 透视轴线排布的微型行书笔迹（总跨度 (914,646) -> (992,664)，干净避开上下色点）
  {
    id: "s1",
    d: "M 914.5 645.8 C 918.2 642.4, 921.8 649.4, 925.4 646.2 C 928.6 643.8, 931.6 651.2, 935.2 649.8",
    t0: 0.0,
    t1: 0.27,
    pts: [
      [914.5, 645.8],
      [925.4, 646.2],
      [935.2, 649.8],
    ],
  },
  {
    id: "s2",
    d: "M 939.2 649.4 C 942.8 647.2, 945.4 655.6, 949.6 652.0 C 953.0 649.2, 956.4 656.8, 959.6 654.8",
    t0: 0.29,
    t1: 0.56,
    pts: [
      [939.2, 649.4],
      [949.6, 652.0],
      [959.6, 654.8],
    ],
  },
  {
    id: "s3",
    d: "M 963.6 656.8 C 967.2 654.6, 970.4 660.2, 974.8 658.4",
    t0: 0.59,
    t1: 0.76,
    pts: [
      [963.6, 656.8],
      [969.2, 657.6],
      [974.8, 658.4],
    ],
  },
  {
    id: "s4",
    d: "M 978.4 658.8 C 982.0 656.6, 985.2 664.4, 989.2 661.8 C 991.0 660.8, 992.4 662.8, 993.8 663.2",
    t0: 0.79,
    t1: 1.0,
    pts: [
      [978.4, 658.8],
      [986.2, 661.2],
      [993.8, 663.2],
    ],
  },
];

const DESK_INK_DOT: [number, number] = [1001.8, 665.6];

export const DeskBookInkLineEgg: React.FC<{
  frame: number;
  startFrame?: number;
  writeEndFrame?: number;
  fadeStartFrame?: number;
  fadeEndFrame?: number;
}> = ({
  frame,
  startFrame = 158,
  writeEndFrame = 186,
  fadeStartFrame = 202,
  fadeEndFrame = 222,
}) => {
  if (frame < startFrame || frame > fadeEndFrame + 2) return null;

  const meltOut = 1 - easeInOut(prog(frame, fadeStartFrame, fadeEndFrame));
  if (meltOut <= 0.004) return null;

  const writeP = easeInOut(prog(frame, startFrame, writeEndFrame));

  // 句点落笔瞬间：单次极轻暖金呼吸微光，随后定格并一起融进油画颜料
  const dotIn = easeOut(prog(frame, writeEndFrame - 2, writeEndFrame + 6));
  const dotSparkT = prog(frame, writeEndFrame - 2, writeEndFrame + 16);
  const dotSpark =
    dotSparkT > 0.002 && dotSparkT < 0.998 ? Math.sin(dotSparkT * Math.PI) : 0;

  // 书写进行中的笔尖微芒坐标
  let nibX = DESK_INK_DOT[0];
  let nibY = DESK_INK_DOT[1];
  let nibOp = 0;
  if (writeP > 0.02 && writeP < 0.995) {
    const active =
      DESK_INK_STROKES.find((s) => writeP >= s.t0 && writeP <= s.t1) ||
      DESK_INK_STROKES[DESK_INK_STROKES.length - 1];
    const segT = clamp01((writeP - active.t0) / Math.max(0.01, active.t1 - active.t0));
    const [p0, p1, p2] = active.pts;
    const u = 1 - segT;
    nibX = u * u * p0[0] + 2 * u * segT * p1[0] + segT * segT * p2[0];
    nibY = u * u * p0[1] + 2 * u * segT * p1[1] + segT * segT * p2[1];
    nibOp = Math.sin(writeP * Math.PI) * 0.82;
  }

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        opacity: meltOut,
      }}
    >
      <defs>
        <filter
          id="ep01-desk-ink-paper-flt"
          filterUnits="userSpaceOnUse"
          x="890"
          y="624"
          width="140"
          height="64"
        >
          <feTurbulence type="fractalNoise" baseFrequency="0.14 0.14" numOctaves="2" seed="11" result="p" />
          <feDisplacementMap in="SourceGraphic" in2="p" scale="1.6" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <radialGradient id="ep01-desk-ink-nib" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 248, 224, 0.95)" />
          <stop offset="42%" stopColor="rgba(246, 206, 128, 0.48)" />
          <stop offset="100%" stopColor="rgba(232, 174, 86, 0)" />
        </radialGradient>
      </defs>

      {/* 1) 嵌入奶油纸纹的焦琥珀手写底墨（保证在亮奶油纸面上清晰自然、如真油彩墨迹） */}
      <g filter="url(#ep01-desk-ink-paper-flt)" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {DESK_INK_STROKES.map((st) => {
          const p = easeOut(prog(writeP, st.t0, st.t1));
          if (p <= 0.005) return null;
          return (
            <g key={st.id}>
              {/* 底层柔墨影 */}
              <path
                d={st.d}
                stroke="rgba(124, 68, 20, 0.56)"
                strokeWidth={2.35}
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - p}
                transform="translate(0.5, 0.8)"
              />
              {/* 表层暖金琥珀墨脊 */}
              <path
                d={st.d}
                stroke="rgba(238, 176, 82, 0.84)"
                strokeWidth={1.45}
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - p}
              />
              {/* 顺斜阳微高光 */}
              <path
                d={st.d}
                stroke="rgba(255, 236, 184, 0.68)"
                strokeWidth={0.75}
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - p}
                transform="translate(-0.4, -0.5)"
              />
            </g>
          );
        })}
      </g>

      {/* 2) 书写进行中的暖金笔锋微芒 */}
      {nibOp > 0.01 && (
        <g opacity={nibOp} style={{ mixBlendMode: "screen" }}>
          <circle cx={nibX} cy={nibY} r={11} fill="url(#ep01-desk-ink-nib)" />
          <circle cx={nibX} cy={nibY} r={1.8} fill="#FFF7DE" />
        </g>
      )}

      {/* 3) 停笔落定：一颗温润暖金句点（单次轻闪即稳住，随后一起融进油画） */}
      {dotIn > 0.005 && (
        <g opacity={dotIn}>
          {dotSpark > 0.01 && (
            <g style={{ mixBlendMode: "screen" }} opacity={dotSpark}>
              <circle cx={DESK_INK_DOT[0]} cy={DESK_INK_DOT[1]} r={mix(6, 20, dotSpark)} fill="url(#ep01-desk-ink-nib)" />
              <FourPointStar
                x={DESK_INK_DOT[0]}
                y={DESK_INK_DOT[1]}
                r={7.2 * dotSpark}
                fill="#FFF4D0"
                opacity={0.92}
              />
            </g>
          )}
          <circle
            cx={DESK_INK_DOT[0] + 0.5}
            cy={DESK_INK_DOT[1] + 0.7}
            r={2.45}
            fill="rgba(124, 68, 20, 0.58)"
          />
          <circle cx={DESK_INK_DOT[0]} cy={DESK_INK_DOT[1]} r={2.05} fill="#F2BE68" />
          <circle cx={DESK_INK_DOT[0] - 0.5} cy={DESK_INK_DOT[1] - 0.5} r={0.95} fill="#FFF5D4" />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// 彩蛋 2（ACT 2B -> 3A，约 18.8s）：从「乐观那一步」文字飘出一缕金丝落上黑胶
// 经逐帧实测：comp f560..f574 期间「我把这称为『乐观那一步』。」琥珀高亮锁定在 y=518..548、右下尾 (1234, 548)；
// 丝线自高亮下尾 (1234, 548) 起飞，先贴着 y=562 无字行间暗槽平滑左滑（0px 穿字），f564 尾端即先离字
// （完美避开 f575 网页微滚），进左侧暗廊优雅上扬，f585 精准吻上黑胶外缘 (648, 406)，无缝接棒 f588 黑胶油彩涟漪！
// 背后暗号：官网页脚「读完这篇，听听它长出的那首歌」。
// ============================================================================
const THREAD_P0: [number, number] = [1234, 548];
const THREAD_P1: [number, number] = [1140, 570];
const THREAD_P2: [number, number] = [810, 562];
const THREAD_P3: [number, number] = [648, 406];
const THREAD_BEZIER_D = `M ${THREAD_P0[0]} ${THREAD_P0[1]} C ${THREAD_P1[0]} ${THREAD_P1[1]}, ${THREAD_P2[0]} ${THREAD_P2[1]}, ${THREAD_P3[0]} ${THREAD_P3[1]}`;

const THREAD_MOTES = [
  { triggerT: 0.24, dx: -14, dy: -18, r: 2.2 },
  { triggerT: 0.52, dx: 10, dy: -22, r: 2.6 },
  { triggerT: 0.78, dx: -16, dy: 14, r: 2.0 },
] as const;

export const OptimisticWordToVinylThread: React.FC<{
  frame: number;
  launchFrame?: number;
  arriveFrame?: number;
  fadeEndFrame?: number;
}> = ({
  frame,
  launchFrame = 560,
  arriveFrame = 585,
  fadeEndFrame = 596,
}) => {
  if (frame < launchFrame - 2 || frame > fadeEndFrame + 2) return null;

  // 起点「乐观那一步」尾端呼出一口极轻暖金微光（f558..f572，提前在 f575 滚动前收净）
  const originT = prog(frame, launchFrame - 2, launchFrame + 12);
  const originEnv =
    originT > 0.002 && originT < 0.998 ? Math.sin(originT * Math.PI) : 0;

  // 丝线头尾推进（尾端 f564 离字，确保 f574 时已彻底飞离文字行）
  const headT = easeInOut(prog(frame, launchFrame, arriveFrame));
  const tailT = easeInOut(prog(frame, launchFrame + 4, arriveFrame + 6));
  const segLen = Math.max(0, headT - tailT);
  const trailFade = 1 - easeInOut(prog(frame, arriveFrame + 2, fadeEndFrame));

  const [headX, headY] = cubicPt(THREAD_P0, THREAD_P1, THREAD_P2, THREAD_P3, headT);
  const headOp =
    easeOut(prog(frame, launchFrame, launchFrame + 4)) *
    (1 - easeInOut(prog(frame, arriveFrame + 1, arriveFrame + 7)));

  // 落上黑胶外缘瞬间（f583..f595）的一粒暖金落针星芒，直接点燃 f588 VinylClickOilRipple
  const kissT = prog(frame, arriveFrame - 2, fadeEndFrame - 1);
  const kissEnv = kissT > 0.002 && kissT < 0.998 ? Math.sin(kissT * Math.PI) : 0;

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        mixBlendMode: "screen",
        pointerEvents: "none",
      }}
    >
      <defs>
        <linearGradient id="ep01-gold-thread-grad" x1="100%" y1="60%" x2="0%" y2="20%">
          <stop offset="0%" stopColor="rgba(226, 170, 92, 0.36)" />
          <stop offset="48%" stopColor="rgba(246, 212, 144, 0.88)" />
          <stop offset="100%" stopColor="rgba(255, 246, 218, 0.98)" />
        </linearGradient>
        <radialGradient id="ep01-gold-thread-spark" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 232, 0.96)" />
          <stop offset="36%" stopColor="rgba(244, 206, 134, 0.52)" />
          <stop offset="100%" stopColor="rgba(244, 206, 134, 0)" />
        </radialGradient>
      </defs>

      {/* 1) 「乐观那一步」高亮尾端呼出的极轻起飞微芒 */}
      {originEnv > 0.005 && (
        <g opacity={originEnv * 0.72}>
          <circle cx={THREAD_P0[0]} cy={THREAD_P0[1]} r={24} fill="url(#ep01-gold-thread-spark)" />
          <circle cx={THREAD_P0[0]} cy={THREAD_P0[1]} r={2.2} fill="#FFF3D2" />
        </g>
      )}

      {/* 2) 极细暖金光丝弧线（柔晕底光 + 发丝金芯） */}
      {segLen > 0.002 && trailFade > 0.005 && (
        <g opacity={trailFade}>
          <path
            d={THREAD_BEZIER_D}
            fill="none"
            stroke="rgba(238, 192, 118, 0.34)"
            strokeWidth={6.5}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${segLen.toFixed(5)} 2`}
            strokeDashoffset={(-tailT).toFixed(5)}
            style={{ filter: "blur(3px)" }}
          />
          <path
            d={THREAD_BEZIER_D}
            fill="none"
            stroke="url(#ep01-gold-thread-grad)"
            strokeWidth={1.65}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${segLen.toFixed(5)} 2`}
            strokeDashoffset={(-tailT).toFixed(5)}
          />
        </g>
      )}

      {/* 3) 随丝线轻扬的 3 粒暖金微尘（一次飘散即止） */}
      {THREAD_MOTES.map((m, idx) => {
        const mt = prog(headT, m.triggerT, m.triggerT + 0.32);
        if (mt <= 0.002 || mt >= 0.998) return null;
        const [ox, oy] = cubicPt(THREAD_P0, THREAD_P1, THREAD_P2, THREAD_P3, m.triggerT);
        const mx = ox + m.dx * easeOut(mt);
        const my = oy + m.dy * easeOut(mt);
        const mop = Math.sin(mt * Math.PI) * 0.78 * trailFade;
        return (
          <g key={idx} opacity={mop}>
            <circle cx={mx} cy={my} r={m.r * 3.4} fill="rgba(248, 218, 152, 0.28)" />
            <circle cx={mx} cy={my} r={m.r} fill="#FFF4D4" />
          </g>
        );
      })}

      {/* 4) 飞驰光丝头端星点 */}
      {headOp > 0.01 && (
        <g opacity={headOp}>
          <circle cx={headX} cy={headY} r={22} fill="url(#ep01-gold-thread-spark)" />
          <FourPointStar x={headX} y={headY} r={7.5} fill="#FFF7DE" opacity={0.95} />
        </g>
      )}

      {/* 5) 精准亲吻左侧黑胶外缘的暖金落针星芒 */}
      {kissEnv > 0.008 && (
        <g opacity={kissEnv}>
          <circle cx={THREAD_P3[0]} cy={THREAD_P3[1]} r={mix(14, 34, kissEnv)} fill="url(#ep01-gold-thread-spark)" />
          <circle
            cx={THREAD_P3[0]}
            cy={THREAD_P3[1]}
            r={mix(6, 22, easeOut(kissT))}
            fill="none"
            stroke="#FCEAC0"
            strokeWidth={1.2}
            opacity={kissEnv * 0.75}
          />
          <FourPointStar
            x={THREAD_P3[0]}
            y={THREAD_P3[1]}
            r={10.5 * kissEnv}
            fill="#FFF7DE"
            opacity={0.96}
          />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// 彩蛋 3（ACT 3A，约 27.5s）：「熄灯听画」时顺斜阳飘过一片暖阳绿叶
// 经网格实测 lights-out 画面：居中油画 [712..1044, 282..612]、黑胶圆心 (1092,447) 暖光晕右缘 x~1240..1355、
// 底部同步歌词 [755..1165, 690..725]。绿叶严格沿油画斜阳光束方向（左上->右下）拂过黑胶暖光外缘飘出暗房，
// 全程 0px 遮挡油画中心、歌词与顶栏按钮，并与 20 秒后第四幕片尾顶叶真猫形成跨幕系列暗号闭环！
// ============================================================================
const LEAF_P0: [number, number] = [1048, 148];
const LEAF_P1: [number, number] = [1238, 232];
const LEAF_P2: [number, number] = [1328, 438];
const LEAF_P3: [number, number] = [1520, 678];

const LEAF_POLLEN = [
  { trigger: 0.34, dx: 24, dy: -16, r: 2.4 },
  { trigger: 0.48, dx: -16, dy: 24, r: 2.1 },
  { trigger: 0.62, dx: 22, dy: 16, r: 1.9 },
] as const;

export const LightsOutSunlitLeafEgg: React.FC<{
  frame: number;
  startFrame?: number;
  endFrame?: number;
}> = ({ frame, startFrame = 796, endFrame = 898 }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const rawT = prog(frame, startFrame, endFrame);
  const t = mix(rawT, easeInOut(rawT), 0.34);
  const [bx, by] = cubicPt(LEAF_P0, LEAF_P1, LEAF_P2, LEAF_P3, t);

  // 单程气流微摆，绝非周期循环小玩具
  const swayX = Math.sin(t * Math.PI * 2.1) * 12;
  const swayY = Math.sin(t * Math.PI * 2.8 + 0.45) * 10;
  const x = bx + swayX;
  const y = by + swayY;

  const rotZ = -34 + Math.sin(t * Math.PI * 2.1) * 22 + t * 26;
  const rotX = 16 + Math.sin(t * Math.PI * 1.9 + 0.3) * 20;
  const rotY = Math.cos(t * Math.PI * 1.7) * 26;

  // 经过黑胶暖光晕中段时被暖光点亮，两端柔入柔出暗房夜色
  const haloBell = Math.sin(t * Math.PI);
  const size = mix(52, 62, haloBell) - t * 4;
  const height = size * (512 / 350);

  const fadeIn = easeOut(prog(frame, startFrame, startFrame + 18));
  const fadeOut = 1 - easeInOut(prog(frame, endFrame - 22, endFrame));
  const opacity = Math.min(fadeIn, fadeOut) * 0.84;
  if (opacity <= 0.004) return null;

  const blurPx = mix(1.7, 0.55, haloBell);
  const bright = mix(0.72, 0.99, haloBell);
  const glowR = mix(6, 17, haloBell);
  const glowOp = 0.20 + haloBell * 0.34;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      {/* 叶片轻拂黑胶暖光外缘时扬起的 3 粒极轻暖金微尘 */}
      <svg
        viewBox="0 0 1920 1080"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          mixBlendMode: "screen",
        }}
      >
        {LEAF_POLLEN.map((sp, idx) => {
          const spT = prog(rawT, sp.trigger, sp.trigger + 0.24);
          if (spT <= 0.002 || spT >= 0.998) return null;
          const [ox, oy] = cubicPt(LEAF_P0, LEAF_P1, LEAF_P2, LEAF_P3, sp.trigger);
          const spOp = Math.sin(spT * Math.PI) * 0.64 * fadeOut;
          const px = ox + sp.dx * easeOut(spT);
          const py = oy + sp.dy * easeOut(spT);
          return (
            <g key={idx} opacity={spOp}>
              <circle cx={px} cy={py} r={sp.r * 3.4} fill="rgba(248, 214, 146, 0.28)" />
              <circle cx={px} cy={py} r={sp.r} fill="#FFF4D4" />
            </g>
          );
        })}
      </svg>

      {/* 与第四幕顶叶真猫同源的透光绿叶（暗房暖金黑胶侧逆光校色） */}
      <div
        style={{
          position: "absolute",
          left: x,
          top: y,
          width: size,
          height,
          opacity,
          transform: `translate(-50%, -50%) perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg)`,
          transformOrigin: "50% 50%",
          willChange: "transform, opacity",
        }}
      >
        <Img
          src={staticFile("being-small-world/brand/hero-leaf.png")}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            display: "block",
            filter: `sepia(0.25) saturate(0.86) brightness(${bright.toFixed(3)}) hue-rotate(-5deg) blur(${blurPx.toFixed(2)}px) drop-shadow(0 0 ${glowR.toFixed(1)}px rgba(242, 198, 126, ${glowOp.toFixed(2)})) drop-shadow(0 10px 18px rgba(4, 6, 12, 0.55))`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 2A 专属：暗房「三问留白」三道暖琥珀短笔刷电影预告快切（不剧透、勾起走进全文的冲动）
// ============================================================================
type QuestionBeat = {
  id: string;
  num: string;
  text: string;
  start: number;
  end: number;
  xOffset: number;
  yOffset: number;
  brushPath: string;
};

const THREE_QUESTIONS: QuestionBeat[] = [
  {
    id: "q1",
    num: "QUESTION · 01",
    text: "假如 AI 都能做，我究竟会失去什么？",
    start: 226,
    end: 268,
    xOffset: -90,
    yOffset: -64,
    brushPath: "M 420 492 Q 860 476 1320 494",
  },
  {
    id: "q2",
    num: "QUESTION · 02",
    text: "所谓「炮灰」，我没有理由把它排除。",
    start: 262,
    end: 304,
    xOffset: 0,
    yOffset: 4,
    brushPath: "M 500 562 Q 960 546 1420 564",
  },
  {
    id: "q3",
    num: "QUESTION · 03",
    text: "我也不再想反驳虚无。",
    start: 298,
    end: 344,
    xOffset: 84,
    yOffset: 58,
    brushPath: "M 640 614 Q 1040 600 1430 616",
  },
];

export const ThreeQuestionsBrushReel: React.FC<{
  frame: number;
  startFrame?: number;
  endFrame?: number;
}> = ({ frame, startFrame = 220, endFrame = 348 }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const bgIn = easeInOut(prog(frame, startFrame, startFrame + 12));
  const labelOut = 1 - easeInOut(prog(frame, endFrame - 16, endFrame - 2));
  if (bgIn <= 0.004) return null;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#080A10",
        opacity: bgIn,
        overflow: "hidden",
      }}
    >
      {/* 深曜暗房极柔暖影底池（与后续过门暗房同底色无缝衔接，退场零黑闪） */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 68% 62% at 50% 48%, rgba(162, 114, 72, 0.12) 0%, rgba(44, 62, 78, 0.08) 46%, rgba(8, 10, 16, 0.96) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* 顶部极轻索引标：交代这是本篇未解答的三重思考切面 */}
      <div
        style={{
          position: "absolute",
          top: 84,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 14,
          opacity: 0.56 * labelOut,
          pointerEvents: "none",
        }}
      >
        <div style={{ width: 28, height: 1, background: "rgba(226, 198, 148, 0.45)" }} />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 12,
            letterSpacing: "0.32em",
            color: "rgba(232, 206, 160, 0.84)",
          }}
        >
          EXCERPTS · EP.01
        </span>
        <div style={{ width: 28, height: 1, background: "rgba(226, 198, 148, 0.45)" }} />
      </div>

      {/* 三道琥珀油画短笔刷（固定画布滤镜零漂移，单次划亮即退暗） */}
      <svg
        viewBox="0 0 1920 1080"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
      >
        <defs>
          <filter
            id="ep01-q-brush-flt"
            filterUnits="userSpaceOnUse"
            x="160"
            y="340"
            width="1600"
            height="420"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.048" numOctaves="3" seed="17" result="qn" />
            <feDisplacementMap in="SourceGraphic" in2="qn" scale="28" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <linearGradient id="ep01-q-brush-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(182, 122, 68, 0)" />
            <stop offset="16%" stopColor="rgba(182, 122, 68, 0.24)" />
            <stop offset="56%" stopColor="rgba(222, 168, 102, 0.28)" />
            <stop offset="88%" stopColor="rgba(104, 148, 174, 0.16)" />
            <stop offset="100%" stopColor="rgba(104, 148, 174, 0)" />
          </linearGradient>
        </defs>

        {THREE_QUESTIONS.map((q) => {
          if (frame < q.start - 2 || frame > q.end + 2) return null;
          const drawP = easeOut(prog(frame, q.start, q.start + 13));
          const fadeOut = 1 - easeInOut(prog(frame, q.end - 10, q.end));
          return (
            <g key={`b-${q.id}`} opacity={fadeOut} filter="url(#ep01-q-brush-flt)">
              <path
                d={q.brushPath}
                fill="none"
                stroke="url(#ep01-q-brush-grad)"
                strokeWidth={74}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - drawP}
              />
            </g>
          );
        })}
      </svg>

      {/* 无框大号衬线三问（精准错帧，一镜一焦点，退场彻底归零） */}
      {THREE_QUESTIONS.map((q) => {
        if (frame < q.start || frame > q.end) return null;
        const inP = easeOut(prog(frame, q.start, q.start + 11));
        const outP = 1 - easeInOut(prog(frame, q.end - 9, q.end));
        const op = Math.min(inP, outP);
        if (op <= 0.004) return null;
        const shiftY = mix(14, 0, inP) - mix(0, 8, 1 - outP);
        const tracking = mix(0.16, 0.11, inP);

        return (
          <div
            key={q.id}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: "50%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 14,
              opacity: op,
              transform: `translate3d(${q.xOffset}px, calc(-50% + ${(q.yOffset + shiftY).toFixed(2)}px), 0)`,
              pointerEvents: "none",
            }}
          >
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 12,
                letterSpacing: "0.28em",
                color: "rgba(226, 186, 128, 0.72)",
              }}
            >
              {q.num}
            </span>
            <div
              style={{
                fontFamily: FONT_SERIF,
                fontSize: 46,
                fontWeight: 400,
                letterSpacing: `${tracking.toFixed(3)}em`,
                color: "rgba(250, 245, 236, 0.96)",
                textShadow: "0 4px 28px rgba(4, 6, 12, 0.94)",
              }}
            >
              {q.text}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 2B-入口 · 方案 A「暗房推门 · 暖光门缝展开」（扣题「还没把可能性提前关死的一个小出口」）
// - 第 1 拍（f340 -- f394 / 11.33 -- 13.13s）：三问退隐后顺原曲独奏提琴温柔落音与和弦余韵，
//   同底色深曜暗房中央悄然亮起一道竖向暖金细门缝与极轻暗室光雾，给耳朵与视线一口安静的呼吸；
// - 第 2 拍（f393 -- f452 / 13.10 -- 15.07s）：前奏彻底落净瞬间，饱满提气场的原声「欢迎收听 Being 的声场。」
//   稳立于门缝柔和暖晕前（上下两段细光缝优雅托轴、字区自动让位零穿字干扰），配 5 根呼吸声波与网址坐标；
// - 第 3 拍（f452 -- f482 / 15.07 -- 16.07s）：文字彻底归零后，伴随降 B 大调推门共鸣和弦与大提琴饱满推起，
//   中央暖金门缝如在暗室轻推两扇厚重木门向左右优雅敞开（210px 柔和光学羽化门边 + 琥珀暖光溢边 +
//   同角斜阳光幕 + 7 粒单次气流光尘 + 顶栏金线同步铺展），物理显影出 100% 锐利 1:1 锁稳的 2.8K 官网暗房！
// ============================================================================
const DOOR_BREEZE_DUST = [
  { side: -1, y0: 268, dx: 240, dy: -22, r: 2.3, delay: 0.04, op: 0.62 },
  { side: -1, y0: 452, dx: 340, dy: 18, r: 2.8, delay: 0.00, op: 0.72 },
  { side: -1, y0: 664, dx: 280, dy: 34, r: 1.9, delay: 0.08, op: 0.54 },
  { side: 1, y0: 310, dx: 290, dy: -16, r: 2.2, delay: 0.02, op: 0.58 },
  { side: 1, y0: 518, dx: 360, dy: 12, r: 2.9, delay: 0.05, op: 0.70 },
  { side: 1, y0: 724, dx: 255, dy: 28, r: 2.0, delay: 0.10, op: 0.52 },
  { side: -1, y0: 820, dx: 190, dy: 20, r: 1.6, delay: 0.12, op: 0.44 },
] as const;

export const FormalPodcastDoorway: React.FC<{
  frame: number;
  startFrame?: number;
  voiceStartFrame?: number;
  revealStartFrame?: number;
  endFrame?: number;
  voiceEnergy: number;
}> = ({
  frame,
  startFrame = 338,
  voiceStartFrame = 395,
  revealStartFrame = 452,
  endFrame = 482,
  voiceEnergy,
}) => {
  if (frame < startFrame || frame > endFrame + 2) return null;

  // 与 ThreeQuestionsBrushReel 完全同底色无缝衔接（零黑闪）
  const stageIn = easeInOut(prog(frame, startFrame, startFrame + 10));

  // 推门物理进度（f452..f482）：带实木暗房门的柔和惯性（丝滑启门 -> 优雅掠过油画与正文 -> 丝绒减速离屏）
  const openT = prog(frame, revealStartFrame, endFrame);
  const openEased = mix(easeInOut(openT), easeOut(openT), 0.32);
  const halfGap = mix(0, 1220, openEased); // 推至 1220px，连 210px 羽化门边亦 100% 离屏归零
  const leftEdge = 960 - halfGap;
  const rightEdge = 960 + halfGap;

  // 门边羽化宽随启门平滑展开（闭门时严丝合缝零透光，一推开即现 240px 电影柔光羽化边）
  const featherW = mix(0, 240, easeOut(prog(frame, revealStartFrame, revealStartFrame + 7)));
  // 让暗幕主体的柔光过渡精准压在门缘附近（不再像硬门框那样切出亮棍）
  const doorPanelW = Math.max(0, leftEdge + featherW * 0.45);

  // 第 1 拍（提琴下行落音）：中央竖向暖金细门缝悄然亮起
  const slitDrawIn = easeOut(prog(frame, startFrame + 12, voiceStartFrame - 4));
  const slitHeight = mix(0, 620, slitDrawIn);
  // 第 3 拍启门前瞬间（f444..f454），门缝上下合拢成柔光轴并优雅交棒门缘
  const slitUnite = easeInOut(prog(frame, revealStartFrame - 8, revealStartFrame + 1));
  const slitPreOpenOp = stageIn * slitDrawIn * (1 - easeOut(prog(frame, revealStartFrame + 1, revealStartFrame + 6)));

  // 第 2 拍（饱满人声「欢迎收听 Being 的声场」）：于 f452 启门前彻底归零（0 帧叠字重影）
  const welcomeIn = easeOut(prog(frame, voiceStartFrame - 4, voiceStartFrame + 15));
  const welcomeOut = 1 - easeInOut(prog(frame, revealStartFrame - 10, revealStartFrame));
  const welcomeOp = Math.min(welcomeIn, welcomeOut);

  const urlOp =
    easeOut(prog(frame, voiceStartFrame + 5, voiceStartFrame + 22)) *
    (1 - easeInOut(prog(frame, revealStartFrame - 10, revealStartFrame)));

  // 推门暖光边强度（克制电影光学晕边，绝非生硬亮柱）
  const rimGlowEnv =
    openT > 0.002 && openT < 0.998 ? Math.sin(Math.pow(openT, 0.82) * Math.PI) : 0;

  // 门缝展开时顺书桌斜阳角度洒入暗房的一缕极柔体积光幕
  const sunWashOp =
    openT > 0.02 && openT < 0.98 ? Math.sin(openT * Math.PI) * 0.22 : 0;

  // 顶栏金线（y=73）严格随推门宽度从画心向外铺开，自然点亮正式显露的官网顶栏
  const headerSweepW = Math.min(820, halfGap * 1.42);
  const headerSweepOp =
    openT > 0.03 && openT < 0.98 ? Math.sin(openT * Math.PI) * 0.84 : 0;

  const waveWeights = [0.54, 0.86, 1.0, 0.84, 0.50];
  const waveLevel = clamp01(voiceEnergy * 1.08);
  const closedAmbientOp = stageIn * (1 - easeOut(prog(frame, revealStartFrame, revealStartFrame + 14)));

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      {/* 1) 左右两扇物理暗房门扇（240px 丝绒光学暗房羽化边，让网页顺暗影自然浮明而非机械刀切） */}
      {doorPanelW > 0.5 && stageIn > 0.004 && (
        <>
          {/* 左暗房门扇 */}
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: Number(doorPanelW.toFixed(2)),
              opacity: stageIn,
              background:
                featherW > 2
                  ? `linear-gradient(90deg, #080A10 0%, #080A10 calc(100% - ${featherW.toFixed(1)}px), rgba(8, 10, 16, 0.92) calc(100% - ${(featherW * 0.68).toFixed(1)}px), rgba(11, 12, 18, 0.54) calc(100% - ${(featherW * 0.34).toFixed(1)}px), rgba(16, 15, 20, 0) 100%)`
                  : "#080A10",
            }}
          />
          {/* 右暗房门扇 */}
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              right: 0,
              width: Number(doorPanelW.toFixed(2)),
              opacity: stageIn,
              background:
                featherW > 2
                  ? `linear-gradient(270deg, #080A10 0%, #080A10 calc(100% - ${featherW.toFixed(1)}px), rgba(8, 10, 16, 0.92) calc(100% - ${(featherW * 0.68).toFixed(1)}px), rgba(11, 12, 18, 0.54) calc(100% - ${(featherW * 0.34).toFixed(1)}px), rgba(16, 15, 20, 0) 100%)`
                  : "#080A10",
            }}
          />
        </>
      )}

      {/* 2) 闭门期暗房柔暖底晕（与三问暗房同色温无缝承接，零亮度跳变） */}
      {closedAmbientOp > 0.004 && (
        <AbsoluteFill
          style={{
            opacity: closedAmbientOp,
            background:
              "radial-gradient(ellipse 68% 62% at 50% 48%, rgba(162, 114, 72, 0.12) 0%, rgba(44, 62, 78, 0.08) 46%, rgba(8, 10, 16, 0) 100%)",
          }}
        />
      )}

      {/* 3) 门缝启开瞬间：雾化斜阳体积光幕 + 克制发丝暖金门缘溢晕 + 仅限门缝光内的微尘 */}
      {(slitPreOpenOp > 0.004 || rimGlowEnv > 0.004) && (
        <svg
          viewBox="0 0 1920 1080"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            mixBlendMode: "screen",
          }}
        >
          <defs>
            <clipPath id="ep01-door-aperture-clip">
              <rect
                x={Math.max(0, leftEdge)}
                y={0}
                width={Math.max(0, Math.min(1920, rightEdge) - Math.max(0, leftEdge))}
                height={1080}
              />
            </clipPath>
            <filter
              id="ep01-door-sunwash-blur"
              filterUnits="userSpaceOnUse"
              x="-160"
              y="-140"
              width="2240"
              height="1360"
            >
              <feGaussianBlur stdDeviation="58" />
            </filter>
            <linearGradient id="ep01-slit-v-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(244, 206, 138, 0)" />
              <stop offset="18%" stopColor="rgba(246, 212, 148, 0.72)" />
              <stop offset="36%" stopColor={`rgba(246, 212, 148, ${mix(0.28, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="50%" stopColor={`rgba(255, 240, 202, ${mix(0.06, 0.94, slitUnite).toFixed(2)})`} />
              <stop offset="64%" stopColor={`rgba(246, 212, 148, ${mix(0.28, 0.88, slitUnite).toFixed(2)})`} />
              <stop offset="82%" stopColor="rgba(246, 212, 148, 0.72)" />
              <stop offset="100%" stopColor="rgba(244, 206, 138, 0)" />
            </linearGradient>
            <linearGradient id="ep01-rim-hairline-v" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(248, 214, 148, 0)" />
              <stop offset="16%" stopColor="rgba(250, 222, 166, 0.44)" />
              <stop offset="50%" stopColor="rgba(255, 238, 198, 0.56)" />
              <stop offset="84%" stopColor="rgba(250, 222, 166, 0.44)" />
              <stop offset="100%" stopColor="rgba(248, 214, 148, 0)" />
            </linearGradient>
            <radialGradient id="ep01-slit-mist" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(244, 200, 126, 0.24)" />
              <stop offset="48%" stopColor="rgba(216, 158, 92, 0.10)" />
              <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
            </radialGradient>
            {/* 极克制薄膜状暖金暗房溢晕（无刺眼粗亮柱，只如温暖灯光轻轻拂过打开的木门缝隙） */}
            <linearGradient id="ep01-rim-left-soft" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(232, 178, 98, 0)" />
              <stop offset="42%" stopColor="rgba(240, 194, 118, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 226, 172, 0.24)" />
              <stop offset="78%" stopColor="rgba(236, 192, 124, 0.08)" />
              <stop offset="100%" stopColor="rgba(128, 168, 194, 0)" />
            </linearGradient>
            <linearGradient id="ep01-rim-right-soft" x1="100%" y1="0%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="rgba(232, 178, 98, 0)" />
              <stop offset="42%" stopColor="rgba(240, 194, 118, 0.14)" />
              <stop offset="60%" stopColor="rgba(252, 226, 172, 0.24)" />
              <stop offset="78%" stopColor="rgba(236, 192, 124, 0.08)" />
              <stop offset="100%" stopColor="rgba(128, 168, 194, 0)" />
            </linearGradient>
            <linearGradient id="ep01-door-sunwash" x1="18%" y1="0%" x2="82%" y2="100%">
              <stop offset="0%" stopColor="rgba(252, 224, 168, 0.28)" />
              <stop offset="46%" stopColor="rgba(232, 182, 112, 0.14)" />
              <stop offset="100%" stopColor="rgba(104, 148, 176, 0)" />
            </linearGradient>
          </defs>

          {/* 3a) 提琴落音 -> 欢迎语期：中央竖向暖金暗房微缝（文字区自动柔化让位，启门前合拢轻亮） */}
          {slitPreOpenOp > 0.004 && (
            <g opacity={slitPreOpenOp}>
              <ellipse
                cx={960}
                cy={540}
                rx={mix(110, 190, slitUnite)}
                ry={mix(270, 480, slitUnite)}
                fill="url(#ep01-slit-mist)"
                opacity={0.78 + slitUnite * 0.32}
              />
              <rect
                x={960 - mix(12, 22, slitUnite)}
                y={540 - mix(slitHeight * 0.5, 490, slitUnite)}
                width={mix(24, 44, slitUnite)}
                height={mix(slitHeight, 980, slitUnite)}
                fill="url(#ep01-slit-v-grad)"
                opacity={0.28 + slitUnite * 0.26}
                style={{ filter: "blur(10px)" }}
              />
              <line
                x1={960}
                y1={540 - mix(slitHeight * 0.5, 490, slitUnite)}
                x2={960}
                y2={540 + mix(slitHeight * 0.5, 490, slitUnite)}
                stroke="url(#ep01-slit-v-grad)"
                strokeWidth={mix(1.35, 2.0, slitUnite)}
              />
            </g>
          )}

          {/* 3b) 推门过程：彻底雾化的斜阳体积光幕 + 丝缕状柔金门缘溢晕 + 仅限光缝内部漂浮的微尘 */}
          {rimGlowEnv > 0.004 && (
            <g>
              {sunWashOp > 0.004 && (
                <g clipPath="url(#ep01-door-aperture-clip)" opacity={sunWashOp}>
                  <polygon
                    points="260,-80 1280,-80 1660,1160 540,1160"
                    fill="url(#ep01-door-sunwash)"
                    filter="url(#ep01-door-sunwash-blur)"
                  />
                </g>
              )}

              {/* 左门缘：丝绒柔晕 + 上下自然淡隐的 1.4px 发丝金缘（彻底杜绝粗电梯灯管感） */}
              {leftEdge > -220 && (
                <g opacity={rimGlowEnv}>
                  <rect
                    x={leftEdge - 140}
                    y={0}
                    width={240}
                    height={1080}
                    fill="url(#ep01-rim-left-soft)"
                  />
                  <line
                    x1={leftEdge}
                    y1={40}
                    x2={leftEdge}
                    y2={1040}
                    stroke="url(#ep01-rim-hairline-v)"
                    strokeWidth={1.35}
                  />
                </g>
              )}

              {/* 右门缘：丝绒柔晕 + 上下自然淡隐的 1.4px 发丝金缘 */}
              {rightEdge < 2140 && (
                <g opacity={rimGlowEnv}>
                  <rect
                    x={rightEdge - 100}
                    y={0}
                    width={240}
                    height={1080}
                    fill="url(#ep01-rim-right-soft)"
                  />
                  <line
                    x1={rightEdge}
                    y1={40}
                    x2={rightEdge}
                    y2={1040}
                    stroke="url(#ep01-rim-hairline-v)"
                    strokeWidth={1.35}
                  />
                </g>
              )}

              {/* 7 粒暖金微尘严格裁剪在已敞开的暖光门缝内部，随门内气流轻扬（绝不浮在暗门板上） */}
              <g clipPath="url(#ep01-door-aperture-clip)">
                {DOOR_BREEZE_DUST.map((d, idx) => {
                  const dt = prog(openT, d.delay, Math.min(1, d.delay + 0.80));
                  if (dt <= 0.002 || dt >= 0.998) return null;
                  const px = 960 + d.side * (36 + (halfGap * 0.62 + d.dx * 0.25) * easeOut(dt));
                  const py = d.y0 + d.dy * easeOut(dt);
                  const dop = Math.sin(dt * Math.PI) * d.op * 0.82;
                  return (
                    <g key={idx} opacity={dop}>
                      <circle cx={px} cy={py} r={d.r * 3.4} fill="rgba(248, 214, 148, 0.24)" />
                      <circle cx={px} cy={py} r={d.r * 0.85} fill="#FFF4D8" />
                    </g>
                  );
                })}
              </g>
            </g>
          )}
        </svg>
      )}

      {/* 4) 居中单焦点播客开场主字（极净无重复大字标，配极柔文字暗托保证零穿线、强气场） */}
      {welcomeOp > 0.004 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "50%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            transform: "translate3d(0, -50%, 0)",
          }}
        >
          {/* 眉标 */}
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 11.5,
              letterSpacing: "0.34em",
              color: "rgba(232, 200, 148, 0.78)",
              marginBottom: 18,
              opacity: welcomeOp * 0.92,
              textShadow: "0 2px 16px rgba(6, 8, 14, 0.96)",
            }}
          >
            PODCAST SOUNDSCAPE
          </span>

          {/* 正式播客引导语（踩 13.18s 饱满人声起音，气场从容稳立） */}
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 10,
              opacity: welcomeOp,
              transform: `translate3d(0, ${mix(10, 0, welcomeIn).toFixed(2)}px, 0)`,
              textShadow: "0 8px 34px rgba(4, 6, 12, 0.98), 0 0 26px rgba(238, 196, 124, 0.20)",
            }}
          >
            <span
              style={{
                fontFamily: FONT_KAI,
                fontSize: 44,
                fontWeight: 400,
                letterSpacing: "0.20em",
                color: "rgba(250, 244, 232, 0.98)",
              }}
            >
              欢迎收听
            </span>
            <span
              style={{
                fontFamily: FONT_EDITORIAL_ITALIC,
                fontStyle: "italic",
                fontSize: 48,
                letterSpacing: "0.05em",
                color: "#F3CC86",
                textShadow:
                  "0 0 26px rgba(242, 196, 114, 0.42), 0 8px 34px rgba(4, 6, 12, 0.98)",
                marginLeft: -2,
                marginRight: 2,
              }}
            >
              Being
            </span>
            <span
              style={{
                fontFamily: FONT_KAI,
                fontSize: 44,
                fontWeight: 400,
                letterSpacing: "0.20em",
                color: "rgba(250, 244, 232, 0.98)",
              }}
            >
              的声场
            </span>
          </div>

          {/* 5 根随饱满原声呼吸的细金声波 + 极淡播客暗房坐标 */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 14,
              marginTop: 24,
              opacity: urlOp,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 5.5, height: 20 }}>
              {waveWeights.map((w, idx) => {
                const scaleY = 0.20 + waveLevel * w * 0.80;
                return (
                  <div
                    key={idx}
                    style={{
                      width: 2.3,
                      height: 20,
                      borderRadius: 2,
                      backgroundColor: idx === 2 ? "#F8DCA0" : "rgba(234, 200, 142, 0.84)",
                      transform: `scaleY(${scaleY.toFixed(3)})`,
                    }}
                  />
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: 0.78 }}>
              <div style={{ width: 28, height: 1, background: "rgba(226, 194, 138, 0.48)" }} />
              <span
                style={{
                  fontFamily: FONT_MONO,
                  fontSize: 12,
                  letterSpacing: "0.28em",
                  color: "rgba(234, 208, 160, 0.88)",
                }}
              >
                podcast.being.net.ai · EP.01
              </span>
              <div style={{ width: 28, height: 1, background: "rgba(226, 194, 138, 0.48)" }} />
            </div>
          </div>
        </div>
      )}

      {/* 5) 推门同步：顶栏真实金线（y=73）随门缝宽度从画心向外轻拂，自然交棒官网顶栏 */}
      {headerSweepOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            top: 73,
            left: "50%",
            width: Number(headerSweepW.toFixed(1)),
            height: 2,
            transform: "translateX(-50%)",
            opacity: headerSweepOp,
            background:
              "linear-gradient(90deg, rgba(246, 214, 148, 0) 0%, rgba(252, 232, 184, 0.94) 50%, rgba(246, 214, 148, 0) 100%)",
            boxShadow: "0 0 18px rgba(244, 206, 138, 0.58)",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3B 专属：破框高潮舞台组件（斜光门缝光尘 + 右侧实体画框半月黑胶实时频谱 + 左侧院线双行歌词落墨）
// ============================================================================
export const ClimaxBookVinylStage: React.FC<{
  frame: number;
  enterFrame: number;
  exitFrame: number;
  underlineStartFrame: number;
  energy: number;
  bands: number[];
}> = ({ frame, enterFrame, exitFrame, underlineStartFrame, energy, bands }) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 4) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 24));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 22, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  const coverSize = 310;
  const vinylSize = 290;
  const vinylReveal = easeOut(prog(frame, enterFrame + 6, enterFrame + 36));
  const vinylOffset = mix(24, 122, vinylReveal);
  const vinylAngle = (frame - enterFrame) * 0.95;

  const line1In = easeOut(prog(frame, enterFrame + 4, enterFrame + 24));
  const line2In = easeOut(prog(frame, underlineStartFrame - 8, underlineStartFrame + 14));
  const underlineP = easeOut(prog(frame, underlineStartFrame + 4, underlineStartFrame + 34));

  // 确定性斜向门缝光尘（极轻 6 粒，沿书桌光束方向缓慢下落呼吸，零闪烁）
  const dustSeeds = [
    { x0: 260, y0: 140, dx: 110, dy: 90, r: 2.2, phase: 0.1 },
    { x0: 440, y0: 220, dx: 95, dy: 75, r: 1.7, phase: 0.35 },
    { x0: 610, y0: 310, dx: 120, dy: 88, r: 2.6, phase: 0.6 },
    { x0: 340, y0: 380, dx: 85, dy: 64, r: 1.5, phase: 0.8 },
    { x0: 780, y0: 190, dx: 105, dy: 82, r: 2.0, phase: 0.22 },
    { x0: 520, y0: 470, dx: 90, dy: 70, r: 1.9, phase: 0.48 },
  ];
  const localT = prog(frame, enterFrame, exitFrame);

  return (
    <AbsoluteFill style={{ opacity: op, pointerEvents: "none" }}>
      {/* 左侧深曜丝绒羽化，托住无框大号院线歌词零干扰可读 */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(104deg, rgba(7, 10, 16, 0.84) 0%, rgba(7, 10, 16, 0.56) 44%, rgba(7, 10, 16, 0.14) 76%, rgba(7, 10, 16, 0.32) 100%)",
        }}
      />

      {/* 温暖斜向「门缝光隙」与微尘（经高斯柔羽化与油画原光柱自然融为一体，零生硬几何直边！） */}
      <svg
        viewBox="0 0 1920 1080"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "screen" }}
      >
        <defs>
          <filter id="ep01-door-crack-soft" filterUnits="userSpaceOnUse" x="0" y="-120" width="1920" height="1320">
            <feGaussianBlur stdDeviation="52" />
          </filter>
          <linearGradient id="ep01-door-crack" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255, 232, 178, 0)" />
            <stop offset="30%" stopColor={`rgba(255, 224, 164, ${(0.20 + energy * 0.14).toFixed(3)})`} />
            <stop offset="68%" stopColor={`rgba(226, 178, 108, ${(0.10 + energy * 0.08).toFixed(3)})`} />
            <stop offset="100%" stopColor="rgba(226, 178, 108, 0)" />
          </linearGradient>
        </defs>
        <polygon
          points="210,-60 500,-60 1120,1140 700,1140"
          fill="url(#ep01-door-crack)"
          filter="url(#ep01-door-crack-soft)"
        />
        {dustSeeds.map((d, i) => {
          const t = (localT + d.phase) % 1;
          const x = d.x0 + d.dx * t;
          const y = d.y0 + d.dy * t;
          const dustOp = Math.sin(t * Math.PI) * (0.34 + energy * 0.28);
          return <circle key={i} cx={x} cy={y} r={d.r} fill="#FCEAC2" opacity={dustOp} />;
        })}
      </svg>

      {/* 左侧院线级大号无框歌词排印 */}
      <div
        style={{
          position: "absolute",
          left: 136,
          top: 392,
          maxWidth: 920,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: 18,
        }}
      >
        {/* 极细歌曲眉标 + 5 根实时频谱细金声波 */}
        <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: line1In * 0.88 }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 18 }}>
            {bands.slice(0, 5).map((b, idx) => {
              const h = 0.22 + clamp01(b) * 0.78;
              return (
                <div
                  key={idx}
                  style={{
                    width: 2.5,
                    height: 18,
                    borderRadius: 2,
                    backgroundColor: idx % 2 === 0 ? "#E8BE78" : "#F5E2BC",
                    transformOrigin: "bottom center",
                    transform: `scaleY(${h.toFixed(3)})`,
                  }}
                />
              );
            })}
          </div>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 12,
              letterSpacing: "0.28em",
              color: "rgba(232, 200, 146, 0.84)",
            }}
          >
            TRACK 01 · 乐观那一步
          </span>
        </div>

        <div
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 52,
            fontWeight: 400,
            lineHeight: 1.38,
            letterSpacing: "0.10em",
            color: "rgba(252, 247, 238, 0.96)",
            opacity: line1In,
            transform: `translate3d(0, ${mix(14, 0, line1In).toFixed(2)}px, 0)`,
            textShadow: "0 4px 28px rgba(5, 8, 14, 0.95)",
          }}
        >
          趁手边这件事还有温度
        </div>

        <div
          style={{
            position: "relative",
            display: "inline-block",
            fontFamily: FONT_SERIF,
            fontSize: 52,
            fontWeight: 500,
            lineHeight: 1.38,
            letterSpacing: "0.12em",
            color: "#FBE9C4",
            opacity: line2In,
            transform: `translate3d(0, ${mix(12, 0, line2In).toFixed(2)}px, 0)`,
            textShadow: "0 4px 28px rgba(5, 8, 14, 0.95), 0 0 24px rgba(232, 182, 108, 0.24)",
          }}
        >
          先往前走这一步
          {/* 动一次就到位：唱到点题句时一笔温润琥珀金底线轻扫落定 */}
          {underlineP > 0.005 && (
            <div
              style={{
                position: "absolute",
                left: 0,
                bottom: -8,
                width: `${(underlineP * 100).toFixed(2)}%`,
                height: 2.2,
                background:
                  "linear-gradient(90deg, rgba(232, 180, 102, 0.92) 0%, rgba(250, 224, 170, 0.95) 75%, rgba(250, 224, 170, 0) 100%)",
                boxShadow: "0 0 14px rgba(244, 206, 138, 0.55)",
              }}
            />
          )}
        </div>
      </div>

      {/* 右侧双层景深展台：1:1 真实油画封面 + 四角香槟金取景角标 + 滑出四成半月缓旋黑胶 */}
      <div
        style={{
          position: "absolute",
          right: 224,
          top: 372,
          width: coverSize,
          height: coverSize,
          transform: `translate3d(${mix(26, 0, inP).toFixed(2)}px, 0, 0)`,
        }}
      >
        {/* 背后旋转黑胶 */}
        <div
          style={{
            position: "absolute",
            top: (coverSize - vinylSize) / 2,
            left: vinylOffset,
            width: vinylSize,
            height: vinylSize,
            borderRadius: 999,
            transform: `rotate(${vinylAngle.toFixed(2)}deg)`,
            background:
              "radial-gradient(circle at 50% 50%, #C68E4E 0%, #9E6838 17%, #1A1B20 18.5%, #0D0E12 40%, #1C1E24 41.5%, #0C0D11 64%, #1A1C22 65.5%, #0A0B0F 94%, #2B2D36 100%)",
            boxShadow:
              "0 22px 54px rgba(3, 5, 10, 0.84), 0 0 0 1px rgba(232, 202, 146, 0.24), 0 0 38px rgba(212, 152, 86, 0.20)",
          }}
        >
          {/* 细腻唱片高光十字反光 */}
          <div
            style={{
              position: "absolute",
              inset: 4,
              borderRadius: 999,
              background:
                "conic-gradient(from 20deg, rgba(255,244,220,0) 0deg, rgba(255,244,220,0.14) 24deg, rgba(255,244,220,0) 56deg, rgba(255,244,220,0) 180deg, rgba(255,244,220,0.12) 206deg, rgba(255,244,220,0) 240deg)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: 10,
              height: 10,
              borderRadius: 99,
              backgroundColor: "#0A0C12",
              transform: "translate(-50%, -50%)",
              border: "1px solid rgba(248, 224, 174, 0.55)",
            }}
          />
        </div>

        {/* 前景 1:1 真实油画封面 */}
        <div
          style={{
            position: "relative",
            width: coverSize,
            height: coverSize,
            boxShadow: "0 26px 64px rgba(3, 5, 10, 0.88), 0 0 0 1px rgba(245, 226, 190, 0.22)",
          }}
        >
          <Img
            src={staticFile("being-small-world/v8-oil/covers-1x1/ep01.webp")}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
          {/* 官网同源四角香槟金取景角标 */}
          {[
            { top: -8, left: -8, borderTop: "1.4px solid rgba(236, 206, 150, 0.72)", borderLeft: "1.4px solid rgba(236, 206, 150, 0.72)" },
            { top: -8, right: -8, borderTop: "1.4px solid rgba(236, 206, 150, 0.72)", borderRight: "1.4px solid rgba(236, 206, 150, 0.72)" },
            { bottom: -8, left: -8, borderBottom: "1.4px solid rgba(236, 206, 150, 0.72)", borderLeft: "1.4px solid rgba(236, 206, 150, 0.72)" },
            { bottom: -8, right: -8, borderBottom: "1.4px solid rgba(236, 206, 150, 0.72)", borderRight: "1.4px solid rgba(236, 206, 150, 0.72)" },
          ].map((st, idx) => (
            <div key={idx} style={{ position: "absolute", width: 14, height: 14, ...st }} />
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// ACT 3C 专属 + 彩蛋 4（约 42.0s）：归静点题「此刻，我确实站在这里」
// 远方刻度（2027 · 2028 · ? 与左侧模糊远景）先极轻闪现，随后由外向内柔焦淡隐消失，
// 唯独正中央那颗暖琥珀星点与「此刻 · FOOTHOLD」稳稳亮着，将第 0 秒游移刻度伏笔闭环到骨子里。
// ============================================================================
const DISTANT_HORIZON_MARKS: Array<{
  id: string;
  label: string;
  x: number;
  inOffset: number;
  outOffset: number;
  driftDir: number;
  peakOp: number;
}> = [
  { id: "l-q", label: "?", x: 158, inOffset: 24, outOffset: 58, driftDir: -1, peakOp: 0.54 },
  { id: "l-dots", label: "· · ·", x: 278, inOffset: 18, outOffset: 64, driftDir: -1, peakOp: 0.58 },
  { id: "r-2027", label: "2027", x: 530, inOffset: 16, outOffset: 70, driftDir: 1, peakOp: 0.72 },
  { id: "r-2028", label: "2028", x: 626, inOffset: 21, outOffset: 64, driftDir: 1, peakOp: 0.64 },
  { id: "r-q", label: "?", x: 710, inOffset: 26, outOffset: 58, driftDir: 1, peakOp: 0.56 },
];

export const FootholdCoordinateClosure: React.FC<{
  frame: number;
  enterFrame: number;
  exitFrame: number;
  badgeAppearFrame: number;
}> = ({ frame, enterFrame, exitFrame, badgeAppearFrame }) => {
  if (frame < enterFrame - 2 || frame > exitFrame + 6) return null;

  const inP = easeOut(prog(frame, enterFrame, enterFrame + 26));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 22, exitFrame));
  const op = Math.min(inP, outP);
  if (op <= 0.004) return null;

  // 单次扩散细金坐标光环（动一次即止，绝不循环）
  const ringT = prog(frame, enterFrame + 12, enterFrame + 56);
  const ringR = mix(7, 46, easeOut(ringT));
  const ringOp = ringT > 0.002 && ringT < 0.998 ? Math.sin(ringT * Math.PI) * 0.72 : 0;

  const rulerW = mix(0, 740, easeOut(prog(frame, enterFrame + 4, enterFrame + 38)));

  // 彩蛋 4 焦点收束进度（f1266..f1318 / 42.20s..43.93s）：远方刻度柔焦淡隐，外围标尺归静，中央「此刻」稳亮
  const distantRecede = easeInOut(prog(frame, enterFrame + 64, enterFrame + 112));
  const outerLineOp = mix(1.0, 0.28, distantRecede);
  const centerGlowR = mix(10, 15, distantRecede);
  const centerGlowOp = mix(0.22, 0.36, distantRecede);

  const badgeOp =
    easeOut(prog(frame, badgeAppearFrame, badgeAppearFrame + 16)) *
    (1 - easeInOut(prog(frame, exitFrame - 10, exitFrame + 2)));

  return (
    <AbsoluteFill style={{ opacity: op, pointerEvents: "none" }}>
      {/* 下半屏丝绒暗影羽化，烘托归静大字与单点坐标 */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(to top, rgba(6, 9, 15, 0.90) 0%, rgba(6, 9, 15, 0.56) 36%, rgba(6, 9, 15, 0.14) 68%, rgba(6, 9, 15, 0.34) 100%)",
        }}
      />

      {/* 居中归静点题句 + 彻底静止的刻度单点坐标（与 0.00s 游移刻度形成首尾闭环） */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 130,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 24,
        }}
      >
        <div
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 50,
            fontWeight: 400,
            letterSpacing: `${mix(0.18, 0.14, inP).toFixed(3)}em`,
            color: "rgba(252, 247, 236, 0.97)",
            textShadow: "0 4px 28px rgba(4, 6, 12, 0.96), 0 0 22px rgba(242, 206, 148, 0.24)",
            transform: `translate3d(0, ${mix(10, 0, inP).toFixed(2)}px, 0)`,
          }}
        >
          此刻，我确实站在这里
        </div>

        {/* 静止刻度尺 + 彩蛋 4 远方刻度柔焦淡隐 + 中央单点琥珀坐标（此刻 · FOOTHOLD） */}
        <div style={{ position: "relative", width: 820, height: 92 }}>
          {/* 彩蛋 4：标尺左右两侧模糊远方刻度（2027 · 2028 · ?），由外向内温柔淡隐消失 */}
          {DISTANT_HORIZON_MARKS.map((mk) => {
            const mIn = easeOut(prog(frame, enterFrame + mk.inOffset, enterFrame + mk.inOffset + 20));
            const mOut = 1 - easeInOut(prog(frame, enterFrame + mk.outOffset, enterFrame + mk.outOffset + 34));
            const mOp = Math.min(mIn, mOut) * mk.peakOp;
            if (mOp <= 0.004) return null;
            const fadeT = 1 - mOut;
            const blurPx = mix(0.75, 3.2, fadeT);
            const driftX = mk.driftDir * mix(0, 6, fadeT);
            return (
              <span
                key={mk.id}
                style={{
                  position: "absolute",
                  left: mk.x,
                  top: 4,
                  transform: `translate3d(calc(-50% + ${driftX.toFixed(2)}px), 0, 0)`,
                  fontFamily: FONT_MONO,
                  fontSize: 13.5,
                  letterSpacing: "0.22em",
                  color: "rgba(232, 218, 192, 0.96)",
                  textShadow: "0 2px 10px rgba(4, 6, 12, 0.94)",
                  opacity: mOp,
                  filter: `blur(${blurPx.toFixed(2)}px)`,
                  whiteSpace: "nowrap",
                }}
              >
                {mk.label}
              </span>
            );
          })}

          <svg viewBox="0 0 820 92" width={820} height={92} style={{ overflow: "visible", display: "block" }}>
            <defs>
              <linearGradient id="ep01-still-ruler" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(232, 200, 146, 0)" />
                <stop offset="22%" stopColor={`rgba(232, 200, 146, ${(0.54 * outerLineOp).toFixed(3)})`} />
                <stop offset="50%" stopColor="rgba(252, 232, 186, 0.92)" />
                <stop offset="78%" stopColor={`rgba(232, 200, 146, ${(0.54 * outerLineOp).toFixed(3)})`} />
                <stop offset="100%" stopColor="rgba(232, 200, 146, 0)" />
              </linearGradient>
            </defs>
            <line
              x1={410 - rulerW / 2}
              y1={42}
              x2={410 + rulerW / 2}
              y2={42}
              stroke="url(#ep01-still-ruler)"
              strokeWidth={1.1}
            />
            {[-7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const x = 410 + i * 44;
              const visible = Math.abs(i * 44) <= rulerW / 2;
              if (!visible) return null;
              const isMajor = Math.abs(i) % 3 === 0;
              const edge = 1 - Math.abs(i) / 8.5;
              // 远端刻度随 2027/2028/? 一起轻轻退入雾中，仅近心刻度留一丝微痕
              const distFade = Math.abs(i) >= 2 ? mix(1, 0.22, distantRecede) : mix(1, 0.52, distantRecede);
              return (
                <line
                  key={i}
                  x1={x}
                  y1={isMajor ? 34 : 38}
                  x2={x}
                  y2={isMajor ? 50 : 46}
                  stroke="#E8CCA0"
                  strokeWidth={isMajor ? 1.15 : 0.8}
                  opacity={edge * 0.65 * distFade}
                />
              );
            })}
            {/* 中央落定单点坐标与单次扩散光环 */}
            {ringOp > 0.005 && (
              <circle cx={410} cy={42} r={ringR} fill="none" stroke="#FAE4B4" strokeWidth={1.3} opacity={ringOp} />
            )}
            <circle cx={410} cy={42} r={centerGlowR} fill={`rgba(246, 210, 142, ${centerGlowOp.toFixed(3)})`} />
            <circle cx={410} cy={42} r={4.4} fill="#FCEAC2" />
            <FourPointStar x={410} y={42} r={mix(8.5, 10.2, distantRecede) * inP} fill="#FFF4D6" opacity={0.95} />
          </svg>

          {/* 唯独中央「此刻 · FOOTHOLD」稳稳亮起 */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 2,
              display: "flex",
              justifyContent: "center",
              alignItems: "baseline",
              gap: 10,
              opacity: mix(0.76, 0.96, distantRecede),
            }}
          >
            <span
              style={{
                fontFamily: FONT_SERIF,
                fontSize: 14,
                letterSpacing: "0.24em",
                color: "#FCEAC2",
                textShadow: "0 0 14px rgba(246, 208, 138, 0.45)",
              }}
            >
              此刻
            </span>
            <span
              style={{
                fontFamily: FONT_MONO,
                fontSize: 11,
                letterSpacing: "0.30em",
                color: "rgba(232, 204, 154, 0.80)",
              }}
            >
              · FOOTHOLD
            </span>
          </div>
        </div>
      </div>

      {/* 左上角实测 (138, 49) 极轻 TIASAILE 品牌角标：自然引出小猫紫金星芒唤醒与金星轨弧线接棒第四幕！ */}
      {badgeOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            left: 138 - 21,
            top: 49 - 21,
            width: 42,
            height: 42,
            borderRadius: 999,
            background: "radial-gradient(circle at 35% 30%, #FAF6EE 0%, #EADAC0 100%)",
            boxShadow: "0 6px 20px rgba(4, 7, 14, 0.65), 0 0 0 1px rgba(240, 214, 166, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: badgeOp,
          }}
        >
          <Img
            src={staticFile("being-small-world/brand/tiasaile-logo-icon.svg")}
            style={{ width: 34, height: 34, display: "block" }}
          />
        </div>
      )}
    </AbsoluteFill>
  );
};
