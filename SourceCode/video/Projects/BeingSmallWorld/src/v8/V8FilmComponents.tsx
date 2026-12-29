import React from "react";
import { AbsoluteFill, Easing, Img, staticFile } from "remotion";
import { FONT_MONO, FONT_SERIF } from "../../../../shared/remotion/small-world";

export const EASE_EDITORIAL = Easing.bezier(0.16, 1, 0.3, 1);

export function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function prog(frame: number, start: number, end: number): number {
  if (end <= start) return frame >= end ? 1 : 0;
  return clamp01((frame - start) / (end - start));
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

export function easeOut(t: number): number {
  return EASE_EDITORIAL(clamp01(t));
}

export function easeInOut(t: number): number {
  return Easing.inOut(Easing.cubic)(clamp01(t));
}

/** 全片统一极轻静态编织亚麻肌理（零逐帧 CPU feTurbulence 重算，彻底杜绝颗粒频闪与 Studio 掉帧） */
export const LinenAtmosphereOverlay: React.FC<{
  opacity?: number;
}> = ({ opacity = 0.042 }) => (
  <svg
    style={{
      position: "absolute",
      inset: 0,
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      opacity,
      mixBlendMode: "overlay",
    }}
  >
    <defs>
      <pattern
        id="v8-film-linen"
        width="8"
        height="8"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M 0 2 H 8 M 0 6 H 8"
          stroke="#F7EFE0"
          strokeWidth="0.6"
          strokeOpacity="0.45"
        />
        <path
          d="M 2 0 V 8 M 6 0 V 8"
          stroke="#E8DBC4"
          strokeWidth="0.5"
          strokeOpacity="0.32"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#v8-film-linen)" />
  </svg>
);

/**
 * 第二乐章方向 A 专属：「画布即容器」美术馆级无框思维切片 + 极细香槟金声波丝线
 * 不加卡片、不加黑盒、不贴篇号，仅在油画自然暗部留白处轻浮「微光展签 + 呼吸声波 + 一句真实思绪」，
 * 让观众瞬间读懂：每一幅活态油画背后，都是一篇随笔、一段原声与一首写给它的歌。
 */
export const GalleryThoughtSlice: React.FC<{
  frame: number;
  tag: string;
  line: string;
  align: "left" | "right";
  top?: number;
  enterFrame: number;
  exitFrame: number;
  energy?: number;
}> = ({
  frame,
  tag,
  line,
  align,
  top = 104,
  enterFrame,
  exitFrame,
  energy = 0.25,
}) => {
  if (frame < enterFrame || frame > exitFrame) return null;
  const inP = easeOut(prog(frame, enterFrame, enterFrame + 24));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 20, exitFrame));
  const opacity = Math.min(inP, outP);
  if (opacity <= 0.004) return null;

  const liftY = mix(10, 0, inP);
  const ruleW = mix(0, 56, inP);
  const isRight = align === "right";

  // 7 根极细香槟金音频丝线（随低通滤波后的平滑音乐能量轻柔呼吸，绝不刺眼抽动）
  const bars = [0.42, 0.85, 0.62, 1.0, 0.72, 0.9, 0.48];
  const smoothBreath = 0.72 + Math.min(0.42, energy * 0.48);

  return (
    <div
      style={{
        position: "absolute",
        top,
        left: isRight ? undefined : 88,
        right: isRight ? 88 : undefined,
        maxWidth: 660,
        display: "flex",
        flexDirection: "column",
        alignItems: isRight ? "flex-end" : "flex-start",
        textAlign: isRight ? "right" : "left",
        opacity,
        transform: `translate3d(0, ${liftY.toFixed(3)}px, 0)`,
        pointerEvents: "none",
      }}
    >
      {/* 极柔完全无边界光学暗晕衬字（64% 即完全归零且大幅外扩，绝对零矩形框感） */}
      <div
        style={{
          position: "absolute",
          inset: "-110px -150px",
          background:
            "radial-gradient(ellipse 58% 54% at 50% 50%, rgba(6, 9, 16, 0.42) 0%, rgba(6, 9, 16, 0.16) 36%, rgba(6, 9, 16, 0) 64%)",
          pointerEvents: "none",
        }}
      />

      {/* 顶部微标：极细声波丝线 + 媒体形态英文/中文展签 */}
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          alignItems: "center",
          gap: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 3,
            height: 18,
          }}
        >
          {bars.map((amp, i) => {
            const wave =
              0.55 + 0.45 * Math.sin(frame * 0.11 + i * 0.95);
            const scaleY = Math.max(0.22, amp * wave * smoothBreath);
            return (
              <div
                key={i}
                style={{
                  width: 2.2,
                  height: 16,
                  borderRadius: 2,
                  backgroundColor: "rgba(238, 208, 150, 0.92)",
                  boxShadow: "0 0 8px rgba(238, 208, 150, 0.35)",
                  transform: `scaleY(${scaleY.toFixed(4)})`,
                  transformOrigin: "center center",
                }}
              />
            );
          })}
        </div>

        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 14,
            letterSpacing: "0.26em",
            color: "rgba(242, 216, 166, 0.92)",
            textShadow: "0 2px 16px rgba(4, 6, 12, 0.96)",
          }}
        >
          {tag}
        </span>
      </div>

      {/* 极细香槟金展签短横线 */}
      <div
        style={{
          position: "relative",
          width: Number(ruleW.toFixed(2)),
          height: 1,
          marginTop: 12,
          marginBottom: 14,
          background: isRight
            ? "linear-gradient(to left, rgba(232, 200, 140, 0.78), rgba(232, 200, 140, 0))"
            : "linear-gradient(to right, rgba(232, 200, 140, 0.78), rgba(232, 200, 140, 0))",
        }}
      />

      {/* 主思想切片（无框暖象牙衬线体） */}
      <div
        style={{
          position: "relative",
          fontFamily: FONT_SERIF,
          fontSize: 30,
          fontWeight: 400,
          lineHeight: 1.55,
          letterSpacing: "0.10em",
          color: "rgba(250, 245, 234, 0.96)",
          textShadow:
            "0 2px 22px rgba(4, 6, 12, 0.96), 0 0 12px rgba(4, 6, 12, 0.78)",
        }}
      >
        {line}
      </div>
    </div>
  );
};

export type PigmentStop = {
  id: string;
  color: string;
  moodEn: string;
  start: number;
  end: number;
};

/**
 * 第二乐章方向 1 专属：顶部极细「7 色颜料光谱线（PIGMENT RIVER）」
 * 7 枚由各幅印象派原画真实取色的油彩笔触色块沿细金丝线铺展，走到哪一幅便如颜料晕开点亮，
 * 不标篇号保持永恒总序气质，同时为第三乐章官网「PIGMENT INDEX · 按画色入场」埋下视觉伏笔。
 */
export const PigmentRiverRail: React.FC<{
  frame: number;
  stops: PigmentStop[];
  enterFrame: number;
  exitFrame: number;
}> = ({ frame, stops, enterFrame, exitFrame }) => {
  if (frame < enterFrame || frame > exitFrame) return null;
  const inP = easeOut(prog(frame, enterFrame, enterFrame + 26));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 24, exitFrame));
  const opacity = Math.min(inP, outP);
  if (opacity <= 0.004) return null;

  let activeIdx = 0;
  for (let i = 0; i < stops.length; i++) {
    if (frame >= stops[i].start + 12) activeIdx = i;
  }
  const activeStop = stops[activeIdx] || stops[0];

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 118,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        paddingTop: 36,
        opacity,
        background:
          "linear-gradient(to bottom, rgba(6, 9, 16, 0.80) 0%, rgba(6, 9, 16, 0.46) 56%, rgba(6, 9, 16, 0) 100%)",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 24,
        }}
      >
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: "0.30em",
            color: "rgba(232, 206, 158, 0.74)",
            textShadow: "0 1px 10px rgba(4, 6, 12, 0.9)",
          }}
        >
          PIGMENT RIVER
        </span>

        {/* 7 色印象派油彩光谱 */}
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            gap: 14,
            padding: "0 10px",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: "50%",
              height: 1,
              background:
                "linear-gradient(to right, rgba(232, 200, 140, 0), rgba(232, 200, 140, 0.34) 15%, rgba(232, 200, 140, 0.34) 85%, rgba(232, 200, 140, 0))",
            }}
          />
          {stops.map((st, idx) => {
            const act = easeInOut(prog(frame, st.start + 6, st.start + 28)) *
              (idx < stops.length - 1
                ? 1 - easeInOut(prog(frame, stops[idx + 1].start + 6, stops[idx + 1].start + 26))
                : 1);
            const visited = frame >= st.start + 14;
            const w = mix(18, 42, act);
            const h = mix(6, 8, act);
            const dabOp = act > 0.05 ? mix(0.55, 1.0, act) : visited ? 0.56 : 0.28;
            return (
              <div
                key={st.id}
                style={{
                  position: "relative",
                  width: Number(w.toFixed(2)),
                  height: Number(h.toFixed(2)),
                  borderRadius: 99,
                  backgroundColor: st.color,
                  opacity: dabOp,
                  boxShadow:
                    act > 0.05
                      ? `0 0 ${(16 * act).toFixed(1)}px ${st.color}, 0 0 0 1px rgba(250, 244, 232, ${(0.58 * act).toFixed(2)})`
                      : "0 0 0 1px rgba(250, 244, 232, 0.16)",
                }}
              />
            );
          })}
        </div>

        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: "0.28em",
            minWidth: 132,
            color: "rgba(242, 224, 188, 0.78)",
            textShadow: "0 1px 10px rgba(4, 6, 12, 0.9)",
          }}
        >
          {activeStop.moodEn}
        </span>
      </div>
    </div>
  );
};

/**
 * 第二乐章方向 1 核心组件：「流动画境 × 实体方形 EP 封面微露黑胶」双层景深舞台
 * 全幅稳像活态油画做流动底境；中景按左右交替浮起官网同源 1:1 方形油画封面 + 四角香槟金取景角标 +
 * 缓旋黑胶唱片半月，另一侧在极柔光学暗晕里落出大号衬线诗意题眼、细金声波丝线与一句心绪副题。
 * 零塑料硬卡片框、零篇号绑定，让观众一眼看见「画、文字、原声与歌」四位一体的小世界质感。
 */
export const ImpressionistEpShowcase: React.FC<{
  frame: number;
  coverSrc: string;
  pigmentColor: string;
  tag: string;
  line: string;
  subline: string;
  side: "left" | "right";
  enterFrame: number;
  exitFrame: number;
  energy?: number;
}> = ({
  frame,
  coverSrc,
  pigmentColor,
  tag,
  line,
  subline,
  side,
  enterFrame,
  exitFrame,
  energy = 0.25,
}) => {
  if (frame < enterFrame || frame > exitFrame) return null;
  const inP = easeOut(prog(frame, enterFrame, enterFrame + 24));
  const vinylP = easeOut(prog(frame, enterFrame + 4, enterFrame + 34));
  const textP = easeOut(prog(frame, enterFrame + 6, enterFrame + 28));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 18, exitFrame));
  const masterOp = Math.min(inP, outP);
  if (masterOp <= 0.004) return null;

  const isCoverLeft = side === "left";
  const coverSize = 352;
  const vinylSize = 328;
  // 黑胶从封面内侧优雅滑出约四成半月（严格呼应新版官网展墙黑胶形态，一眼看见唱片纹理与颜料圆标）
  const vinylPeek = mix(46, 148, vinylP);
  const vinylSpinDeg = (frame - enterFrame) * 0.78;
  const coverShiftX = mix(isCoverLeft ? -22 : 22, 0, inP);
  const textShiftY = mix(12, 0, textP);
  const ruleW = mix(0, 76, textP);

  // 7 根极细香槟金音频丝线（使用 GPU scaleY，彻底杜绝亚像素布局跳动）
  const bars = [0.42, 0.85, 0.62, 1.0, 0.72, 0.9, 0.48];
  const smoothBreath = 0.72 + Math.min(0.42, energy * 0.48);

  const cornerStyle = (
    v: "top" | "bottom",
    h: "left" | "right",
  ): React.CSSProperties => ({
    position: "absolute",
    [v]: -11,
    [h]: -11,
    width: 15,
    height: 15,
    borderTop: v === "top" ? "1.3px solid rgba(238, 210, 156, 0.78)" : undefined,
    borderBottom: v === "bottom" ? "1.3px solid rgba(238, 210, 156, 0.78)" : undefined,
    borderLeft: h === "left" ? "1.3px solid rgba(238, 210, 156, 0.78)" : undefined,
    borderRight: h === "right" ? "1.3px solid rgba(238, 210, 156, 0.78)" : undefined,
  });

  const coverBlock = (
    <div
      style={{
        position: "relative",
        width: coverSize + 148,
        height: coverSize,
        flexShrink: 0,
        opacity: masterOp,
        transform: `translate3d(${coverShiftX.toFixed(3)}px, 0, 0)`,
      }}
    >
      {/* 微旋黑胶唱片（与新版官网展墙黑胶 1:1 同源：哑黑细纹 + 清晰暖象牙微光圈 + 颜料色中心贴标） */}
      <div
        style={{
          position: "absolute",
          top: (coverSize - vinylSize) / 2,
          left: isCoverLeft ? vinylPeek : coverSize + 148 - vinylSize - vinylPeek,
          width: vinylSize,
          height: vinylSize,
          opacity: Math.min(vinylP, outP),
        }}
      >
        <svg
          viewBox="0 0 328 328"
          width={vinylSize}
          height={vinylSize}
          style={{
            display: "block",
            filter: "drop-shadow(0 18px 38px rgba(3, 5, 10, 0.82))",
          }}
        >
          <defs>
            <radialGradient id={`v8-vinyl-body-${side}`} cx="48%" cy="44%" r="54%">
              <stop offset="0%" stopColor="#262832" />
              <stop offset="56%" stopColor="#12141B" />
              <stop offset="100%" stopColor="#08090E" />
            </radialGradient>
            <linearGradient id={`v8-vinyl-sheen-${side}`} x1="10%" y1="8%" x2="90%" y2="92%">
              <stop offset="0%" stopColor="rgba(255,255,255,0)" />
              <stop offset="38%" stopColor="rgba(248, 228, 188, 0.22)" />
              <stop offset="52%" stopColor="rgba(255,255,255,0.04)" />
              <stop offset="70%" stopColor="rgba(248, 228, 188, 0.14)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>
          <g transform={`rotate(${vinylSpinDeg.toFixed(2)} 164 164)`}>
            <circle cx="164" cy="164" r="161" fill={`url(#v8-vinyl-body-${side})`} stroke="rgba(242, 220, 178, 0.34)" strokeWidth="1.2" />
            {[150, 140, 130, 120, 110, 100, 90, 80, 70].map((r, idx) => (
              <circle
                key={r}
                cx="164"
                cy="164"
                r={r}
                fill="none"
                stroke={idx % 2 === 0 ? "rgba(255, 250, 240, 0.13)" : "rgba(255, 250, 240, 0.075)"}
                strokeWidth="0.95"
              />
            ))}
            {/* 颜料主题色黑胶中心圆标 */}
            <circle cx="164" cy="164" r="52" fill={pigmentColor} opacity="0.92" />
            <circle cx="164" cy="164" r="45" fill="none" stroke="rgba(250, 244, 232, 0.52)" strokeWidth="0.9" strokeDasharray="3 5" />
            <circle cx="164" cy="164" r="8" fill="#0A0C12" stroke="rgba(245, 232, 206, 0.58)" strokeWidth="1.1" />
          </g>
          {/* 静止光学反光（不随唱片旋转，真实还原光线斜射黑胶质感） */}
          <circle cx="164" cy="164" r="160" fill={`url(#v8-vinyl-sheen-${side})`} />
        </svg>
      </div>

      {/* 1:1 真实油画 EP 封面主体 + 官网同源四角取景角标 */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: isCoverLeft ? 0 : 148,
          width: coverSize,
          height: coverSize,
          boxShadow: `0 26px 64px rgba(4, 6, 12, 0.80), 0 0 44px ${pigmentColor}2E`,
        }}
      >
        <div style={cornerStyle("top", "left")} />
        <div style={cornerStyle("top", "right")} />
        <div style={cornerStyle("bottom", "left")} />
        <div style={cornerStyle("bottom", "right")} />

        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            overflow: "hidden",
            border: "1px solid rgba(248, 240, 224, 0.30)",
            backgroundColor: "#0B0E16",
          }}
        >
          <Img
            src={staticFile(coverSrc)}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
          {/* 极轻画布光釉与暗角托出实体厚涂质感 */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(132deg, rgba(255, 246, 228, 0.12) 0%, rgba(255, 246, 228, 0) 38%, rgba(6, 9, 16, 0.16) 100%)",
              pointerEvents: "none",
            }}
          />
        </div>
      </div>
    </div>
  );

  const copyBlock = (
    <div
      style={{
        position: "relative",
        maxWidth: 660,
        display: "flex",
        flexDirection: "column",
        alignItems: isCoverLeft ? "flex-start" : "flex-end",
        textAlign: isCoverLeft ? "left" : "right",
        opacity: Math.min(textP, outP),
        transform: `translate3d(0, ${textShiftY.toFixed(3)}px, 0)`,
      }}
    >
      {/* 颜料微点 + 媒体形态展签 + 细金声波 */}
      <div
        style={{
          display: "flex",
          flexDirection: isCoverLeft ? "row" : "row-reverse",
          alignItems: "center",
          gap: 14,
        }}
      >
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: 99,
            backgroundColor: pigmentColor,
            boxShadow: `0 0 12px ${pigmentColor}`,
          }}
        />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 14,
            letterSpacing: "0.26em",
            color: "rgba(244, 220, 174, 0.94)",
            textShadow: "0 2px 16px rgba(4, 6, 12, 0.96)",
          }}
        >
          {tag}
        </span>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 3,
            height: 18,
          }}
        >
          {bars.map((amp, i) => {
            const wave = 0.55 + 0.45 * Math.sin(frame * 0.11 + i * 0.95);
            const scaleY = Math.max(0.22, amp * wave * smoothBreath);
            return (
              <div
                key={i}
                style={{
                  width: 2.2,
                  height: 16,
                  borderRadius: 2,
                  backgroundColor: "rgba(238, 208, 150, 0.90)",
                  boxShadow: "0 0 8px rgba(238, 208, 150, 0.32)",
                  transform: `scaleY(${scaleY.toFixed(4)})`,
                  transformOrigin: "center center",
                }}
              />
            );
          })}
        </div>
      </div>

      {/* 颜料渐隐短横线 */}
      <div
        style={{
          width: Number(ruleW.toFixed(2)),
          height: 1.2,
          marginTop: 16,
          marginBottom: 18,
          background: isCoverLeft
            ? `linear-gradient(to right, ${pigmentColor}, rgba(232, 200, 140, 0.55), rgba(232, 200, 140, 0))`
            : `linear-gradient(to left, ${pigmentColor}, rgba(232, 200, 140, 0.55), rgba(232, 200, 140, 0))`,
        }}
      />

      {/* 主诗意切面（支持显式诗行断句，彻底杜绝单字孤行换行！） */}
      <div
        style={{
          fontFamily: FONT_SERIF,
          fontSize: 36,
          fontWeight: 400,
          lineHeight: 1.54,
          letterSpacing: "0.09em",
          whiteSpace: "pre-line",
          color: "rgba(252, 247, 236, 0.98)",
          textShadow:
            "0 3px 26px rgba(4, 6, 12, 0.96), 0 1px 12px rgba(4, 6, 12, 0.85)",
        }}
      >
        {line}
      </div>

      {/* 心绪微注 */}
      <div
        style={{
          fontFamily: FONT_SERIF,
          fontSize: 18,
          fontWeight: 400,
          lineHeight: 1.65,
          letterSpacing: "0.11em",
          color: "rgba(234, 222, 198, 0.82)",
          marginTop: 14,
          textShadow: "0 2px 18px rgba(4, 6, 12, 0.96)",
        }}
      >
        {subline}
      </div>
    </div>
  );

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* 无边界非对称画廊景深暗晕：仅在画框与文案区轻沉暮光，另一侧充沛透出活态油画阳光笔触 */}
      <AbsoluteFill
        style={{
          opacity: masterOp,
          background: isCoverLeft
            ? "linear-gradient(96deg, rgba(6, 9, 16, 0.50) 0%, rgba(6, 9, 16, 0.62) 48%, rgba(6, 9, 16, 0.38) 78%, rgba(6, 9, 16, 0.04) 100%)"
            : "linear-gradient(264deg, rgba(6, 9, 16, 0.50) 0%, rgba(6, 9, 16, 0.62) 48%, rgba(6, 9, 16, 0.38) 78%, rgba(6, 9, 16, 0.04) 100%)",
        }}
      />

      {/* 居中微提黄金视窗（y=486，严丝合缝避开顶部光谱线与底部独白字幕） */}
      <div
        style={{
          position: "absolute",
          left: 164,
          right: 164,
          top: 486 - coverSize / 2,
          height: coverSize,
          display: "flex",
          flexDirection: isCoverLeft ? "row" : "row-reverse",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 84,
        }}
      >
        {coverBlock}
        {copyBlock}
      </div>
    </AbsoluteFill>
  );
};

/**
 * 第三乐章方案 1 专属：暗房画廊极轻美术馆展签（无卡片、不挡官网任何 UI，仅轻点三大沉浸体验递进线）
 */
export const DarkroomExhibitTag: React.FC<{
  frame: number;
  indexLabel: string;
  title: string;
  enterFrame: number;
  exitFrame: number;
  position: { top: number; left?: number; right?: number };
}> = ({ frame, indexLabel, title, enterFrame, exitFrame, position }) => {
  if (frame < enterFrame || frame > exitFrame) return null;
  const inP = easeOut(prog(frame, enterFrame, enterFrame + 22));
  const outP = 1 - easeInOut(prog(frame, exitFrame - 18, exitFrame));
  const opacity = Math.min(inP, outP);
  if (opacity <= 0.004) return null;

  const isRight = position.right !== undefined;
  const shiftY = mix(6, 0, inP);
  const lineW = mix(0, 34, inP);

  return (
    <div
      style={{
        position: "absolute",
        top: position.top,
        left: position.left,
        right: position.right,
        display: "flex",
        flexDirection: "column",
        alignItems: isRight ? "flex-end" : "flex-start",
        gap: 6,
        opacity,
        transform: `translate3d(0, ${shiftY.toFixed(3)}px, 0)`,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: isRight ? "row-reverse" : "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            width: 5,
            height: 5,
            borderRadius: 99,
            backgroundColor: "rgba(232, 200, 140, 0.9)",
            boxShadow: "0 0 10px rgba(232, 200, 140, 0.55)",
          }}
        />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 12,
            letterSpacing: "0.26em",
            color: "rgba(228, 200, 148, 0.78)",
          }}
        >
          {indexLabel}
        </span>
        <div
          style={{
            width: Number(lineW.toFixed(2)),
            height: 1,
            background: "rgba(228, 200, 148, 0.42)",
          }}
        />
        <span
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 19,
            fontWeight: 400,
            letterSpacing: "0.14em",
            color: "rgba(248, 242, 230, 0.92)",
            textShadow: "0 2px 16px rgba(4, 6, 12, 0.92)",
          }}
        >
          {title}
        </span>
      </div>
    </div>
  );
};

/** 美术馆级极克制底部羽化字幕条（无框无黑盒，仅随原声独白温柔浮现与消散） */
export const MuseumWhisperCaption: React.FC<{
  text: string;
  opacity: number;
  sub?: string;
}> = ({ text, opacity, sub }) => {
  if (opacity <= 0.004 || !text) return null;
  const liftY = mix(8, 0, opacity);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: 176,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-end",
        paddingBottom: 36,
        gap: 6,
        opacity,
        background:
          "linear-gradient(to top, rgba(7, 8, 12, 0.95) 0%, rgba(7, 8, 12, 0.78) 46%, rgba(7, 8, 12, 0) 100%)",
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          fontFamily: FONT_SERIF,
          fontSize: 27,
          fontWeight: 400,
          letterSpacing: "0.14em",
          color: "rgba(250, 245, 234, 0.97)",
          textShadow:
            "0 2px 22px rgba(4, 6, 12, 0.98), 0 0 12px rgba(4, 6, 12, 0.85)",
          transform: `translate3d(0, ${liftY.toFixed(2)}px, 0)`,
        }}
      >
        {text}
      </span>
      {sub && (
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 11,
            letterSpacing: "0.26em",
            color: "rgba(226, 206, 170, 0.56)",
          }}
        >
          {sub}
        </span>
      )}
    </div>
  );
};

const FourPointStar: React.FC<{
  x: number;
  y: number;
  r?: number;
  fill?: string;
  opacity?: number;
}> = ({ x, y, r = 9, fill = "#DFC184", opacity = 0.85 }) => (
  <path
    transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
    d={`M 0 ${-r} Q ${r * 0.14} ${-r * 0.14} ${r} 0 Q ${r * 0.14} ${r * 0.14} 0 ${r} Q ${-r * 0.14} ${r * 0.14} ${-r} 0 Q ${-r * 0.14} ${-r * 0.14} 0 ${-r} Z`}
    fill={fill}
    opacity={opacity}
  />
);

/**
 * 第一乐章专属：www.being.net.ai 同源「建筑师星璇结构」动态层
 * 严格帧驱动：随帧优雅描亮与极缓公转（0.07°/帧），绝不做生硬方框分割，
 * 左侧向左融进厚涂暖金油画光斑，右侧托起新版矢量字标。
 */
export const CelestialSpiralLayer: React.FC<{
  frame: number;
  traceProgress: number;
  opacity: number;
  energy?: number;
  cx?: number;
  cy?: number;
}> = ({ frame, traceProgress, opacity, energy = 0, cx = 1120, cy = 530 }) => {
  if (opacity <= 0.004) return null;
  const p = clamp01(traceProgress);
  const driftDeg = frame * 0.055;
  const counterDeg = -frame * 0.038;
  const shimmer = 1.0;

  const orbitPt = (rx: number, ry: number, rotDeg: number, angleDeg: number) => {
    const a = (angleDeg * Math.PI) / 180;
    const t = (rotDeg * Math.PI) / 180;
    const lx = rx * Math.cos(a);
    const ly = ry * Math.sin(a);
    return {
      x: cx + lx * Math.cos(t) - ly * Math.sin(t),
      y: cy + lx * Math.sin(t) + ly * Math.cos(t),
    };
  };

  const starPts = [
    { ...orbitPt(690, 268, -17, -142 + driftDeg * 1.2), r: 10, op: 0.9 },
    { ...orbitPt(690, 268, -17, -42 + driftDeg * 1.2), r: 11, op: 0.92 },
    { ...orbitPt(690, 268, -17, 18 + driftDeg * 1.2), r: 8.5, op: 0.78 },
    { ...orbitPt(690, 268, -17, 128 + driftDeg * 1.2), r: 9.5, op: 0.85 },
    { ...orbitPt(520, 445, 11, -74 + counterDeg * 1.4), r: 8, op: 0.72 },
    { ...orbitPt(520, 445, 11, 66 + counterDeg * 1.4), r: 7.5, op: 0.68 },
  ];

  const beadPts = [
    orbitPt(690, 268, -17, -110 + driftDeg),
    orbitPt(690, 268, -17, -76 + driftDeg),
    orbitPt(690, 268, -17, -12 + driftDeg),
    orbitPt(690, 268, -17, 56 + driftDeg),
    orbitPt(690, 268, -17, 94 + driftDeg),
    orbitPt(690, 268, -17, 165 + driftDeg),
    orbitPt(520, 445, 11, -135 + counterDeg),
    orbitPt(520, 445, 11, -24 + counterDeg),
    orbitPt(520, 445, 11, 112 + counterDeg),
    orbitPt(365, 365, 0, -52 + driftDeg * 0.9),
    orbitPt(365, 365, 0, 148 + driftDeg * 0.9),
  ];

  const beadOp = easeOut(prog(p, 0.35, 0.9));

  return (
    <svg
      viewBox="0 0 1920 1080"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        opacity: opacity * shimmer,
      }}
    >
      <defs>
        <linearGradient id="m1-spiral-gold" x1="18%" y1="35%" x2="96%" y2="55%">
          <stop offset="0%" stopColor="rgba(248, 224, 174, 0.22)" />
          <stop offset="42%" stopColor="rgba(226, 194, 132, 0.56)" />
          <stop offset="100%" stopColor="rgba(218, 182, 116, 0.74)" />
        </linearGradient>
        <linearGradient id="m1-spiral-ivory" x1="15%" y1="50%" x2="95%" y2="50%">
          <stop offset="0%" stopColor="rgba(232, 226, 212, 0.10)" />
          <stop offset="48%" stopColor="rgba(224, 218, 204, 0.26)" />
          <stop offset="100%" stopColor="rgba(218, 214, 204, 0.34)" />
        </linearGradient>
        <radialGradient id="m1-spiral-glow" cx="58%" cy="49%" r="42%">
          <stop offset="0%" stopColor="rgba(232, 198, 136, 0.10)" />
          <stop offset="65%" stopColor="rgba(128, 162, 198, 0.03)" />
          <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
        </radialGradient>
      </defs>

      <rect width="1920" height="1080" fill="url(#m1-spiral-glow)" />

      <g fill="none">
        <circle
          cx={cx}
          cy={cy}
          r={365}
          stroke="url(#m1-spiral-ivory)"
          strokeWidth="1.05"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - easeOut(prog(p, 0.0, 0.65))}
        />
        <circle
          cx={cx}
          cy={cy}
          r={478}
          stroke="url(#m1-spiral-ivory)"
          strokeWidth="0.85"
          strokeDasharray="2 10"
          opacity={0.72 * easeOut(prog(p, 0.15, 0.85))}
          transform={`rotate(${(driftDeg * 0.5).toFixed(2)} ${cx} ${cy})`}
        />
        <ellipse
          cx={cx}
          cy={cy}
          rx={690}
          ry={268}
          transform={`rotate(-17 ${cx} ${cy})`}
          stroke="url(#m1-spiral-gold)"
          strokeWidth="1.45"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - easeOut(prog(p, 0.05, 0.78))}
        />
        <ellipse
          cx={cx}
          cy={cy}
          rx={732}
          ry={292}
          transform={`rotate(-17 ${cx} ${cy})`}
          stroke="url(#m1-spiral-gold)"
          strokeWidth="0.75"
          strokeDasharray="3 12"
          opacity={0.58 * easeOut(prog(p, 0.22, 0.92))}
        />
        <ellipse
          cx={cx}
          cy={cy}
          rx={520}
          ry={445}
          transform={`rotate(11 ${cx} ${cy})`}
          stroke="url(#m1-spiral-ivory)"
          strokeWidth="0.95"
          opacity="0.82"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - easeOut(prog(p, 0.12, 0.88))}
        />
        <path
          d={`M ${cx - 560} ${cy + 260} C ${cx - 320} ${cy - 360}, ${cx + 420} ${cy - 390}, ${cx + 580} ${cy - 40}`}
          stroke="url(#m1-spiral-gold)"
          strokeWidth="0.9"
          opacity="0.48"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - easeOut(prog(p, 0.25, 0.95))}
        />
        <path
          d={`M ${cx + 540} ${cy + 280} C ${cx + 210} ${cy + 420}, ${cx - 420} ${cy + 220}, ${cx - 610} ${cy - 180}`}
          stroke="url(#m1-spiral-ivory)"
          strokeWidth="0.85"
          opacity="0.38"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - easeOut(prog(p, 0.3, 1.0))}
        />
      </g>

      {beadOp > 0.01 && (
        <g opacity={beadOp}>
          {beadPts.map((pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={idx % 3 === 0 ? 3.2 : 2.1}
              fill={idx % 2 === 0 ? "#DFC184" : "#E8E2D4"}
              opacity={idx % 2 === 0 ? 0.78 : 0.45}
            />
          ))}
          {starPts.map((s, idx) => (
            <FourPointStar key={idx} x={s.x} y={s.y} r={s.r} opacity={s.op} />
          ))}
        </g>
      )}
    </svg>
  );
};

/**
 * 「高光刮刀笔触溶流」动态遮罩容器（零廉价淡出重影！）
 * progress: 0 = 完全未抹入，1 = 完全覆满全画布。
 * 通过可配置方向（right-to-left / left-to-right / diag-tl / bottom-up）与真实 SVG 刮刀拉丝噪点，
 * 让下一幅活态油画沿着印象派厚涂笔触与阳光空气感丝滑抹入上一幅画！
 */
export const ImpastoRevealWrapper: React.FC<{
  id: string;
  progress: number;
  direction?: "rtl" | "ltr" | "diag" | "up";
  seed?: number;
  glowColor?: string;
  children: React.ReactNode;
}> = ({
  id,
  progress,
  direction = "rtl",
  seed = 29,
  glowColor = "rgba(255, 232, 188, 0.28)",
  children,
}) => {
  const p = clamp01(progress);
  if (p <= 0.001) return null;
  // Progress === 1: bypass SVG mask completely for zero overhead & pixel-perfect crispness
  if (p >= 0.999) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  const eased = easeInOut(p);
  // Compute advancing front coordinates across 1920x1080 with generous bleed for 180px displacement
  let frontX = 0;
  let frontY = 0;
  let shape: React.ReactNode = null;
  let glowStyle: React.CSSProperties = {};

  if (direction === "rtl") {
    frontX = mix(2280, -340, eased);
    shape = (
      <>
        <polygon
          points={`${frontX + 60},-180 2320,-180 2320,1260 ${frontX - 110},1260 ${frontX + 10},680 ${frontX + 120},340`}
          fill="white"
        />
        <path
          d={`M ${frontX + 340} 330 L ${frontX - 240} 420`}
          stroke="white"
          strokeWidth="104"
          strokeLinecap="round"
        />
        <path
          d={`M ${frontX + 310} 670 L ${frontX - 290} 730`}
          stroke="white"
          strokeWidth="136"
          strokeLinecap="round"
        />
      </>
    );
    const glowPct = (frontX / 1920) * 100;
    glowStyle = {
      background: `radial-gradient(ellipse 30% 76% at ${glowPct.toFixed(1)}% 50%, ${glowColor} 0%, rgba(0,0,0,0) 76%)`,
    };
  } else if (direction === "ltr") {
    frontX = mix(-360, 2280, eased);
    shape = (
      <>
        <polygon
          points={`-360,-180 ${frontX + 110},-180 ${frontX - 20},420 ${frontX + 90},760 ${frontX - 80},1260 -360,1260`}
          fill="white"
        />
        <path
          d={`M ${frontX - 320} 340 L ${frontX + 260} 410`}
          stroke="white"
          strokeWidth="108"
          strokeLinecap="round"
        />
        <path
          d={`M ${frontX - 290} 700 L ${frontX + 280} 650`}
          stroke="white"
          strokeWidth="128"
          strokeLinecap="round"
        />
      </>
    );
    const glowPct = (frontX / 1920) * 100;
    glowStyle = {
      background: `radial-gradient(ellipse 30% 76% at ${glowPct.toFixed(1)}% 50%, ${glowColor} 0%, rgba(0,0,0,0) 76%)`,
    };
  } else if (direction === "diag") {
    const t = mix(-420, 2440, eased);
    shape = (
      <>
        <polygon
          points={`-400,-300 ${t},-300 ${t - 520},1380 -400,1380`}
          fill="white"
        />
        <path
          d={`M ${t - 260} 260 L ${t + 260} 120`}
          stroke="white"
          strokeWidth="112"
          strokeLinecap="round"
        />
        <path
          d={`M ${t - 480} 760 L ${t + 90} 640`}
          stroke="white"
          strokeWidth="128"
          strokeLinecap="round"
        />
      </>
    );
    const glowPct = ((t - 240) / 1920) * 100;
    glowStyle = {
      background: `radial-gradient(ellipse 34% 78% at ${glowPct.toFixed(1)}% 48%, ${glowColor} 0%, rgba(0,0,0,0) 76%)`,
    };
  } else {
    // bottom-up warm light swell
    frontY = mix(1380, -340, eased);
    shape = (
      <>
        <polygon
          points={`-200,${frontY + 40} 680,${frontY - 80} 1340,${frontY + 20} 2120,${frontY - 60} 2120,1380 -200,1380`}
          fill="white"
        />
        <path
          d={`M 380 ${frontY + 180} L 860 ${frontY - 190}`}
          stroke="white"
          strokeWidth="120"
          strokeLinecap="round"
        />
        <path
          d={`M 1180 ${frontY + 200} L 1560 ${frontY - 170}`}
          stroke="white"
          strokeWidth="120"
          strokeLinecap="round"
        />
      </>
    );
    const glowPctY = (frontY / 1080) * 100;
    glowStyle = {
      background: `radial-gradient(ellipse 76% 32% at 50% ${glowPctY.toFixed(1)}%, ${glowColor} 0%, rgba(0,0,0,0) 76%)`,
    };
  }

  const glowOp = Math.sin(p * Math.PI);

  return (
    <AbsoluteFill>
      {/* Inline defs-only SVG matching exact 1920x1080 viewport so Chrome resolves maskUnits=userSpaceOnUse 100% reliably */}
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
            id={`${id}-knife-flt`}
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency={direction === "up" ? "0.028 0.010" : "0.008 0.042"}
              numOctaves="4"
              seed={seed}
              result="streak"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="streak"
              scale="180"
              xChannelSelector="R"
              yChannelSelector="G"
              result="knifeEdge"
            />
            <feGaussianBlur in="knifeEdge" stdDeviation="3.4" />
          </filter>
          <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080">
            <rect width="1920" height="1080" fill="black" />
            <g filter={`url(#${id}-knife-flt)`}>{shape}</g>
          </mask>
        </defs>
      </svg>

      <AbsoluteFill
        style={{
          WebkitMask: `url(#${id}-mask)`,
          mask: `url(#${id}-mask)`,
        }}
      >
        {children}
      </AbsoluteFill>

      {/* 笔触边界随行的印象派空气光晕 */}
      {glowOp > 0.02 && (
        <AbsoluteFill
          style={{
            ...glowStyle,
            opacity: glowOp * 0.88,
            mixBlendMode: "screen",
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

const CAT_HEAD_PATH =
  "M322.9 218.1 L315 162.8 L359 197.2 A120 120 0 0 1 441 197.2 L485 162.8 L477.1 218.1 A120 120 0 1 1 322.9 218.1 Z";
const CAT_PATH_LEN = 980;

/**
 * 第四乐章方案 1 专属：莫奈夜水碎金油画光环画窗 × 破壁顶叶真猫 → 精准踩点 f2412 化笔触变身 TIASAILE 紫金徽章
 * 1:1 承接 sf04_cat_halo_finale.png 已核准的圆心 (960, 436.1)、窗径 344px 与暖阳校色，
 * 变身时香槟金 + 皇家紫油画笔锋紧贴真猫耳廓与圆脸一笔勾亮，优雅收束为被油画光环托举的暖象牙 TIASAILE 徽章！
 */
export const V8CatToTiasaileHalo: React.FC<{
  frame: number;
  catEnterFrame: number;
  blinkBeatFrame?: number; // 精准踩中「感谢收听」中点 (f2128 / 70.93s) 的小猫慢眨眼峰 (f051)
  morphFrame: number;      // 精准踩中「我是 Being。」后天然 0.45s 呼吸气口变身徽章
  closingTwinkleFrame?: number; // 彩蛋 C：话音落净后三颗原生四点星错帧最后轻眨一下眼
  ringCx?: number;
  ringCy?: number;
}> = ({
  frame,
  catEnterFrame,
  blinkBeatFrame = 2128,
  morphFrame,
  closingTwinkleFrame,
  ringCx = 960,
  ringCy = 436.1,
}) => {
  const appearP = easeInOut(prog(frame, catEnterFrame - 8, catEnterFrame + 16));
  const peekLiftP = easeOut(prog(frame, catEnterFrame, catEnterFrame + 32));
  // 变身三拍（以 morphFrame 为精准起点）
  const traceP = easeInOut(prog(frame, morphFrame, morphFrame + 24));
  const morphP = easeInOut(prog(frame, morphFrame + 10, morphFrame + 36));
  const dockP = easeInOut(prog(frame, morphFrame + 26, morphFrame + 56));

  // 三锚点精准卡节奏曲线：
  //   1) catEnterFrame -> blinkBeatFrame - 12: 探头竖耳、睁圆眼直视镜头 (0 -> 40)
  //   2) blinkBeatFrame - 12 -> blinkBeatFrame + 10（「感谢收听」正拍！）: 慢眨眼峰 f051 精准踩中 blinkBeatFrame (40 -> 60)
  //   3) blinkBeatFrame + 10 -> morphFrame（「我是 Being。」）: 俏皮歪头回正至正面定格，严丝合缝接住 1:1 变身 (60 -> 122)
  //   4) morphFrame 之后: 轻呼吸微动至溶光收尾 (122 -> 149)
  const bStart = blinkBeatFrame - 12;
  const bEnd = blinkBeatFrame + 10;
  let exactCatIdx = 0;
  if (frame <= catEnterFrame) {
    exactCatIdx = 0;
  } else if (frame <= bStart) {
    exactCatIdx = mix(0, 40, prog(frame, catEnterFrame, bStart));
  } else if (frame <= bEnd) {
    exactCatIdx = mix(40, 60, prog(frame, bStart, bEnd));
  } else if (frame <= morphFrame) {
    exactCatIdx = mix(60, 122, prog(frame, bEnd, morphFrame));
  } else {
    exactCatIdx = mix(122, 149, prog(frame, morphFrame, morphFrame + 36));
  }
  const catFrameIdx = Math.max(0, Math.min(149, Math.round(exactCatIdx)));
  const catFile = `being-small-world/cat-cameo-v1/f${String(catFrameIdx + 1).padStart(3, "0")}.png`;

  // 圆窗直径：探头期 344px（严丝合缝嵌于 finale_halo 内圈 r=265），变身后正中落定为 202px 满月暖象牙徽章居于油画光环正圆心！
  const curD = mix(344, 202, dockP);
  const curR = curD / 2;
  const curY = ringCy;

  // 真猫 1:1 标定几何（normCx=0.502, normCy=0.525, normR=0.312）
  const catHeadRadiusRatio = 0.42;
  const catHeadR = curD * catHeadRadiusRatio;
  const catBoxSize = catHeadR / 0.312;
  const peekBreakOffset = -curD * 0.03 * peekLiftP * (1 - morphP * 0.65);
  const catImgLeft = curR - catBoxSize * 0.502;
  const catImgTop = curR + peekBreakOffset - catBoxSize * 0.525;

  const catInOp = easeOut(prog(frame, catEnterFrame, catEnterFrame + 14));
  const catOutOp = 1 - easeInOut(prog(frame, morphFrame + 14, morphFrame + 38));
  const catOpacity = catInOp * catOutOp;
  const catGlowLift = prog(frame, morphFrame + 8, morphFrame + 34);

  // 描边矢量猫头 1:1 对齐真猫 → 丝滑收敛进标准暖象牙徽章内部比例（满盘饱满居中）
  const logoSvgSizeMatch = curD * (catHeadRadiusRatio / 0.15);
  const logoSvgSizeStd = curD * 1.12;
  const logoScaleT = easeInOut(prog(frame, morphFrame + 14, morphFrame + 42));
  const curLogoSvgSize = mix(logoSvgSizeMatch, logoSvgSizeStd, logoScaleT);
  const svgCenterYOffset = mix(
    peekBreakOffset - curLogoSvgSize * 0.01875,
    0,
    logoScaleT,
  );

  const morphFlash = Math.sin(prog(frame, morphFrame + 12, morphFrame + 40) * Math.PI);
  const ivoryOp = easeInOut(prog(frame, morphFrame + 18, morphFrame + 44));
  const ringStageOp = appearP * (1 - easeInOut(prog(frame, morphFrame + 20, morphFrame + 42)));
  const finalLogoOp = easeOut(prog(frame, morphFrame + 18, morphFrame + 38));
  const traceGlowOp =
    easeOut(prog(frame, morphFrame, morphFrame + 10)) *
    (1 - easeInOut(prog(frame, morphFrame + 28, morphFrame + 44)));

  const outerHaloRot = (frame - catEnterFrame) * 0.16;

  // 下半圆沿油画深潭柔和羽化收束、上半圆敞开让尖耳与暖阳绿叶立体破窗而出
  const maskBox = curD * 2.2;
  const maskCx = curD * 1.1;
  const maskCy = curD * 1.25;
  const catMaskSvg = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 220 220'><defs><filter id='f'><feGaussianBlur stdDeviation='2.4'/></filter></defs><rect x='0' y='0' width='220' height='126' fill='white'/><circle cx='110' cy='125' r='47.2' fill='white' filter='url(#f)'/></svg>`,
  )}")`;

  if (appearP <= 0.004) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: ringCx,
        top: curY,
        width: curD,
        height: curD,
        transform: "translate(-50%, -50%)",
        opacity: appearP,
        pointerEvents: "none",
      }}
    >
      {/* 变身后暖象牙金羊皮纸圆盘（嵌在莫奈油画厚涂光环中央，形成「油画花环托徽章」的绝佳视觉重心） */}
      {ivoryOp > 0.005 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 999,
            background:
              "radial-gradient(circle at 34% 28%, #FAF6EE 0%, #EFE5D4 78%, #DFCEB4 100%)",
            boxShadow:
              "0 18px 54px rgba(4, 7, 14, 0.72), 0 0 42px rgba(236, 198, 138, 0.28), 0 0 0 1.2px rgba(255, 248, 236, 0.62), 0 0 0 12px rgba(238, 210, 168, 0.08)",
            opacity: ivoryOp,
            transform: `scale(${mix(0.84, 1.0, ivoryOp).toFixed(4)})`,
          }}
        />
      )}

      {/* 探头期极细发丝圆环 + 金色土星后半弧 */}
      {ringStageOp > 0.01 && (
        <svg
          viewBox="0 0 360 360"
          style={{
            position: "absolute",
            inset: -36,
            width: curD + 72,
            height: curD + 72,
            overflow: "visible",
            opacity: ringStageOp,
          }}
        >
          <g transform={`rotate(${outerHaloRot.toFixed(2)} 180 180)`}>
            <circle
              cx="180"
              cy="180"
              r="154"
              fill="none"
              stroke="rgba(242, 212, 160, 0.34)"
              strokeWidth="1"
              strokeDasharray="3 11"
            />
          </g>
          <g transform="rotate(-18 180 184)">
            <path
              d="M 16 184 A 164 46 0 0 1 344 184"
              fill="none"
              stroke="rgba(232, 198, 136, 0.56)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        </svg>
      )}

      {/* 真猫透明精抠序列（印象派琥珀暖边光融合校色） */}
      {catOpacity > 0.005 && (
        <div
          style={{
            position: "absolute",
            left: curR - maskCx,
            top: curR - maskCy,
            width: maskBox,
            height: maskBox,
            opacity: catOpacity,
            WebkitMaskImage: catMaskSvg,
            maskImage: catMaskSvg,
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
          }}
        >
          <Img
            src={staticFile(catFile)}
            style={{
              position: "absolute",
              left: maskCx - curR + catImgLeft,
              top: maskCy - curR + catImgTop,
              width: catBoxSize,
              height: catBoxSize,
              objectFit: "contain",
              filter:
                catGlowLift > 0.01
                  ? `sepia(0.08) saturate(1.08) brightness(${(1.02 + catGlowLift * 0.28).toFixed(3)}) blur(${(catGlowLift * 2.4).toFixed(2)}px) drop-shadow(0 0 ${(22 + catGlowLift * 18).toFixed(1)}px rgba(248, 218, 162, 0.62))`
                  : "sepia(0.08) saturate(1.06) brightness(1.02) drop-shadow(0 0 22px rgba(244, 208, 146, 0.34)) drop-shadow(0 12px 26px rgba(4, 7, 14, 0.72))",
            }}
          />
        </div>
      )}

      {/* 前半弧暖金星环轻拂猫胸前 */}
      {ringStageOp > 0.01 && (
        <svg
          viewBox="0 0 360 360"
          style={{
            position: "absolute",
            inset: -36,
            width: curD + 72,
            height: curD + 72,
            overflow: "visible",
            opacity: ringStageOp,
          }}
        >
          <g transform="rotate(-18 180 184)">
            <path
              d="M 16 184 A 164 46 0 0 0 344 184"
              fill="none"
              stroke="rgba(240, 210, 152, 0.84)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        </svg>
      )}

      {/* 变身瞬间：1:1 紧贴真猫耳廓的香槟金 + 皇家紫油画笔锋描边 */}
      {traceGlowOp > 0.01 && (
        <svg
          viewBox="0 0 800 800"
          style={{
            position: "absolute",
            left: curR - curLogoSvgSize / 2,
            top: curR + svgCenterYOffset - curLogoSvgSize / 2,
            width: curLogoSvgSize,
            height: curLogoSvgSize,
            overflow: "visible",
            opacity: traceGlowOp,
          }}
        >
          <g transform="translate(0, 105)">
            <path
              d={CAT_HEAD_PATH}
              fill="none"
              stroke="#FAE2B4"
              strokeWidth={22}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={CAT_PATH_LEN}
              strokeDashoffset={(1 - traceP) * CAT_PATH_LEN}
              style={{
                filter: "blur(3px) drop-shadow(0 0 18px rgba(250, 222, 166, 0.92))",
              }}
              opacity={0.72}
            />
            <path
              d={CAT_HEAD_PATH}
              fill="none"
              stroke="#6B56B2"
              strokeWidth={8}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={CAT_PATH_LEN}
              strokeDashoffset={(1 - traceP) * CAT_PATH_LEN}
              opacity={0.9}
            />
          </g>
        </svg>
      )}

      {/* 正式原色紫金 TIASAILE 徽章矢量主体 */}
      {finalLogoOp > 0.005 && (
        <svg
          viewBox="0 0 800 800"
          style={{
            position: "absolute",
            left: curR - curLogoSvgSize / 2,
            top: curR + svgCenterYOffset - curLogoSvgSize / 2,
            width: curLogoSvgSize,
            height: curLogoSvgSize,
            overflow: "visible",
            opacity: finalLogoOp,
          }}
        >
          <defs>
            <mask
              id="v8-tiasaile-behind"
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="800"
              height="800"
            >
              <rect width="800" height="800" fill="#FFFFFF" />
              <circle cx="400" cy="310" r="136" fill="#000000" />
            </mask>
            <radialGradient id="v8-tiasaile-star-glint" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(218, 164, 62, 0.72)" />
              <stop offset="46%" stopColor="rgba(212, 175, 106, 0.34)" />
              <stop offset="100%" stopColor="rgba(212, 175, 106, 0)" />
            </radialGradient>
          </defs>
          <g transform="translate(0, 105)">
            <g fill="#D4AF6A">
              {[
                { x: 180, y: 170, baseScale: 1.0, offset: 0 },
                { x: 628, y: 188, baseScale: 0.75, offset: 14 },
                { x: 602, y: 430, baseScale: 0.6, offset: 28 },
              ].map((st, idx) => {
                const twRaw =
                  closingTwinkleFrame !== undefined
                    ? prog(frame, closingTwinkleFrame + st.offset, closingTwinkleFrame + st.offset + 36)
                    : 0;
                const tw = twRaw > 0.002 && twRaw < 0.998 ? Math.sin(twRaw * Math.PI) : 0;
                const s = st.baseScale * (1 + 0.68 * tw);
                return (
                  <g key={idx} transform={`translate(${st.x},${st.y})`}>
                    {tw > 0.01 && (
                      <circle
                        cx={0}
                        cy={0}
                        r={38 * st.baseScale * (0.75 + 0.5 * tw)}
                        fill="url(#v8-tiasaile-star-glint)"
                        opacity={tw * 0.85}
                      />
                    )}
                    <path
                      transform={`scale(${s.toFixed(4)})`}
                      d="M0 -12 C1.4 -3.6 3.6 -1.4 12 0 C3.6 1.4 1.4 3.6 0 12 C-1.4 3.6 -3.6 1.4 -12 0 C-3.6 -1.4 -1.4 -3.6 0 -12 Z"
                      fill="#D4AF6A"
                    />
                    {tw > 0.01 && (
                      <path
                        transform={`scale(${(s * 1.15).toFixed(4)}) rotate(${(tw * 12).toFixed(1)})`}
                        d="M0 -13 C0.9 -2.2 2.2 -0.9 13 0 C2.2 0.9 0.9 2.2 0 13 C-0.9 2.2 -2.2 0.9 -13 0 C-2.2 -0.9 -0.9 -2.2 0 -13 Z"
                        fill="#B98830"
                        opacity={tw * 0.78}
                      />
                    )}
                  </g>
                );
              })}
              <circle cx="216" cy="428" r="4.5" />
            </g>
            <g mask="url(#v8-tiasaile-behind)">
              <ellipse
                cx="400"
                cy="310"
                rx="235"
                ry="72"
                transform="rotate(-18 400 310)"
                fill="none"
                stroke="#D4AF6A"
                strokeWidth="8.5"
              />
            </g>
            <path
              d={CAT_HEAD_PATH}
              fill="none"
              stroke="#3B2E6E"
              strokeWidth="11"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
        </svg>
      )}

      {/* 变身瞬间克制暖金油画光晕柔闪 */}
      {morphFlash > 0.02 && (
        <div
          style={{
            position: "absolute",
            inset: -curD * 0.28,
            borderRadius: 999,
            background:
              "radial-gradient(circle, rgba(255, 245, 224, 0.54) 0%, rgba(242, 206, 146, 0.24) 36%, rgba(126, 174, 212, 0.10) 60%, rgba(0, 0, 0, 0) 78%)",
            opacity: morphFlash * 0.85,
            mixBlendMode: "screen",
          }}
        />
      )}
    </div>
  );
};

// ============================================================================
// 第一乐章专属：三层刮刀油画笔触逐笔铺陈（与星轨勾勒同频，零微震、画完即旁路遮罩）
// ============================================================================

type OilBrushStrokeDef = {
  id: string;
  layer: 1 | 2 | 3;
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  width: number;
  start: number;
  end: number;
  /** 湿油笔锋瞬间反光色（仅层 2/3 主笔触启用，画完即归零绝不循环闪烁） */
  sheenColor?: string;
};

/**
 * 贴合 open00_canvas.jpg 真实油画斜向厚涂纹理编排的 24 笔三层笔触（承接「Being 的世界」手写完稿后起笔）：
 * - 第 1 层（f82..f156 / 2.73s..5.20s）：宽阔交叠的深普鲁士青灰与暗赭底笔，和右侧星轨同步起笔展开
 * - 第 2 层（f124..f224 / 4.13s..7.47s）：11 笔斜向交叉奶油暖金厚涂主光（与副标题渐现、独白出场同频）
 * - 第 3 层（f202..f268 / 6.73s..8.93s）：薰衣草紫、雾蓝与珊瑚橘细色点轻触星轨交界并收满画幅
 */
const OPENING_OIL_STROKES: OilBrushStrokeDef[] = [
  // Layer 1 · 铺底色（f82..f156：与星轨 f78 同步起笔，彻底消除孤立黑缝）
  { id: "l1a", layer: 1, x0: 80, y0: 360, cx: 480, cy: 560, x1: 940, y1: 780, width: 320, start: 82, end: 118 },
  { id: "l1b", layer: 1, x0: -100, y0: 520, cx: 240, cy: 760, x1: 680, y1: 1020, width: 340, start: 90, end: 126 },
  { id: "l1c", layer: 1, x0: 320, y0: 30, cx: 820, cy: 170, x1: 1380, y1: 310, width: 310, start: 96, end: 134 },
  { id: "l1d", layer: 1, x0: 140, y0: 930, cx: 680, cy: 870, x1: 1280, y1: 840, width: 330, start: 104, end: 142 },
  { id: "l1e", layer: 1, x0: 540, y0: 210, cx: 920, cy: 360, x1: 1320, y1: 520, width: 290, start: 112, end: 148 },
  { id: "l1f", layer: 1, x0: 1120, y0: 140, cx: 1520, cy: 480, x1: 1960, y1: 860, width: 420, start: 120, end: 156 },

  // Layer 2 · 叠主光（f124..f224：11 笔紧密咬合的奶油暖金与斜向交叉刮刀厚涂，全覆盖左上→画心光束）
  { id: "l2a", layer: 2, x0: -60, y0: 40, cx: 250, cy: 160, x1: 580, y1: 295, width: 260, start: 124, end: 156, sheenColor: "rgba(255, 240, 206, 0.30)" },
  { id: "l2b", layer: 2, x0: -40, y0: -20, cx: 340, cy: 40, x1: 720, y1: 140, width: 250, start: 131, end: 162, sheenColor: "rgba(255, 236, 198, 0.24)" },
  { id: "l2c", layer: 2, x0: 140, y0: 390, cx: 390, cy: 235, x1: 660, y1: 105, width: 245, start: 138, end: 168, sheenColor: "rgba(252, 232, 190, 0.26)" },
  { id: "l2d", layer: 2, x0: -80, y0: 230, cx: 205, cy: 365, x1: 520, y1: 505, width: 265, start: 145, end: 175, sheenColor: "rgba(248, 222, 174, 0.26)" },
  { id: "l2e", layer: 2, x0: 280, y0: 195, cx: 610, cy: 350, x1: 960, y1: 495, width: 260, start: 152, end: 184, sheenColor: "rgba(255, 238, 200, 0.30)" },
  { id: "l2f", layer: 2, x0: -80, y0: 430, cx: 210, cy: 560, x1: 540, y1: 690, width: 270, start: 160, end: 190, sheenColor: "rgba(242, 210, 158, 0.22)" },
  { id: "l2g", layer: 2, x0: 530, y0: 365, cx: 830, cy: 485, x1: 1140, y1: 595, width: 255, start: 167, end: 198, sheenColor: "rgba(255, 242, 210, 0.30)" },
  { id: "l2h", layer: 2, x0: 430, y0: 635, cx: 690, cy: 470, x1: 970, y1: 310, width: 245, start: 175, end: 205, sheenColor: "rgba(244, 210, 154, 0.24)" },
  { id: "l2i", layer: 2, x0: 260, y0: 485, cx: 565, cy: 640, x1: 880, y1: 790, width: 260, start: 183, end: 213, sheenColor: "rgba(238, 198, 138, 0.24)" },
  { id: "l2j", layer: 2, x0: 810, y0: 455, cx: 1105, cy: 560, x1: 1420, y1: 670, width: 250, start: 191, end: 221, sheenColor: "rgba(250, 226, 182, 0.26)" },
  { id: "l2k", layer: 2, x0: -60, y0: 710, cx: 310, cy: 860, x1: 720, y1: 990, width: 280, start: 196, end: 225 },

  // Layer 3 · 点色点与全幅封边（f202..f268：薰衣草紫 / 雾蓝 / 珊瑚橘轻触星轨交界并自然收满画幅）
  { id: "l3a", layer: 3, x0: 190, y0: 595, cx: 485, cy: 505, x1: 790, y1: 420, width: 235, start: 202, end: 230, sheenColor: "rgba(206, 192, 236, 0.22)" },
  { id: "l3b", layer: 3, x0: 710, y0: 235, cx: 1030, cy: 320, x1: 1360, y1: 410, width: 250, start: 209, end: 237, sheenColor: "rgba(186, 214, 236, 0.22)" },
  { id: "l3c", layer: 3, x0: 980, y0: 505, cx: 1300, cy: 575, x1: 1640, y1: 650, width: 260, start: 217, end: 245, sheenColor: "rgba(246, 192, 166, 0.24)" },
  { id: "l3d", layer: 3, x0: 960, y0: 10, cx: 1480, cy: 130, x1: 2020, y1: 310, width: 340, start: 224, end: 252 },
  { id: "l3e", layer: 3, x0: 1240, y0: 320, cx: 1620, cy: 540, x1: 2020, y1: 740, width: 360, start: 231, end: 259 },
  { id: "l3f", layer: 3, x0: -80, y0: 960, cx: 560, cy: 1040, x1: 1240, y1: 1050, width: 340, start: 236, end: 264 },
  { id: "l3g", layer: 3, x0: 1020, y0: 820, cx: 1520, cy: 960, x1: 2020, y1: 1060, width: 380, start: 240, end: 268 },
];

function quadPointAndAngle(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number,
): { x: number; y: number; angleDeg: number } {
  const u = 1 - t;
  const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
  const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
  const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx);
  const dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
  return { x, y, angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

function offsetQuadPath(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  offset: number,
): string {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  return `M ${(x0 + nx * offset).toFixed(1)} ${(y0 + ny * offset).toFixed(1)} Q ${(cx + nx * offset).toFixed(1)} ${(cy + ny * offset).toFixed(1)} ${(x1 + nx * offset).toFixed(1)} ${(y1 + ny * offset).toFixed(1)}`;
}

/**
 * 开场「三层刮刀油画笔触逐笔铺陈」遮罩容器：
 * - filterUnits="userSpaceOnUse" 将猪鬃/刮刀噪点场永久锁死在 1920x1080 画布像素坐标，
 *   已画完的笔触边缘绝不随新笔触出现而重算漂移（0px 抖动！）
 * - 每笔采用「平头刮刀主笔 + 两侧错拍干刷鬃丝」组合，并在活跃笔尖叠加一闪即逝的湿油工作室高光；
 * - 第 256 帧后彻底旁路 SVG 遮罩，零额外渲染开销、1:1 锐利落定。
 */
export const OpeningOilBrushReveal: React.FC<{
  frame: number;
  children: React.ReactNode;
}> = ({ frame, children }) => {
  // 第 256 帧（8.53s）全画幅已完全画满并平滑封口，直接旁路遮罩保 100% 原始像素清晰度
  // 第 276 帧（9.20s）全画幅已完全画满并平滑封口，直接旁路遮罩保 100% 原始像素清晰度
  if (frame >= 276) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  // 246..274 帧将极微小鬃丝针孔轻柔封满至 1.0，实现 275 -> 276 零跳变无痕旁路
  const sealOp = easeInOut(prog(frame, 246, 274));

  // 淡松节油底层罩染（在油画起笔后轻柔浮出，让相邻笔触过渡如湿画法、绝非黑纸镂空）
  const underwashOp = easeInOut(prog(frame, 90, 200)) * 0.19;

  // 金色星轨（精确落在主椭圆 -138° 坐标 (577, 508)）触碰暖金油画主光时的克制星芒回响（踩 m1_a 声音出场前后）
  const sparkT = prog(frame, 148, 186);
  const sparkOp = sparkT > 0.002 && sparkT < 0.998 ? Math.sin(sparkT * Math.PI) * 0.62 : 0;

  return (
    <AbsoluteFill>
      {/* 空亚麻画布底层（深普鲁士蓝底 + 可触见的亚麻经纬画布底纹，第 0 帧即显真实未落笔亚麻画布） */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 76% 74% at 32% 40%, #151E30 0%, #0C1220 52%, #070B13 100%)",
        }}
      />
      <svg
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          opacity: 0.065,
          mixBlendMode: "overlay",
          pointerEvents: "none",
        }}
      >
        <defs>
          <pattern id="v8-open-raw-linen" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M 0 2 H 8 M 0 6 H 8" stroke="#F7EFE0" strokeWidth="0.6" strokeOpacity="0.45" />
            <path d="M 2 0 V 8 M 6 0 V 8" stroke="#E8DBC4" strokeWidth="0.5" strokeOpacity="0.34" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#v8-open-raw-linen)" />
      </svg>

      {/* 极轻底层松节油薄涂罩染，让笔触之间过渡如真油画湿画法，绝非黑纸镂空 */}
      {underwashOp > 0.004 && (
        <AbsoluteFill style={{ opacity: underwashOp }}>
          {children}
        </AbsoluteFill>
      )}

      {/* 内联 1920x1080 定锚画布滤镜与笔触遮罩 */}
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
            id="v8-open-oil-bristle-flt"
            filterUnits="userSpaceOnUse"
            x="-140"
            y="-140"
            width="2200"
            height="1360"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.010 0.036"
              numOctaves="4"
              seed="42"
              result="bristleNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="bristleNoise"
              scale="64"
              xChannelSelector="R"
              yChannelSelector="G"
              result="impastoEdge"
            />
            <feGaussianBlur in="impastoEdge" stdDeviation="1.6" />
          </filter>

          <mask
            id="v8-open-oil-mask"
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="1920"
            height="1080"
          >
            <rect width="1920" height="1080" fill="black" />
            <g filter="url(#v8-open-oil-bristle-flt)" fill="none" stroke="white">
              {OPENING_OIL_STROKES.map((st) => {
                const rawP = prog(frame, st.start, st.end);
                if (rawP <= 0.002) return null;
                const mainP = easeOut(rawP);
                const leadP = easeOut(clamp01(rawP * 1.08));
                const lagP = easeOut(clamp01((rawP - 0.06) / 0.94));

                const mainD = `M ${st.x0} ${st.y0} Q ${st.cx} ${st.cy} ${st.x1} ${st.y1}`;
                const upperD = offsetQuadPath(st.x0, st.y0, st.cx, st.cy, st.x1, st.y1, st.width * 0.34);
                const lowerD = offsetQuadPath(st.x0, st.y0, st.cx, st.cy, st.x1, st.y1, -st.width * 0.34);

                return (
                  <g key={st.id}>
                    {/* 平头刮刀主笔体 */}
                    <path
                      d={mainD}
                      strokeWidth={st.width}
                      strokeLinecap="butt"
                      pathLength={1}
                      strokeDasharray={1}
                      strokeDashoffset={1 - mainP}
                    />
                    {/* 超前干刷猪鬃边丝 */}
                    <path
                      d={upperD}
                      strokeWidth={st.width * 0.28}
                      strokeLinecap="butt"
                      opacity={0.92}
                      pathLength={1}
                      strokeDasharray={1}
                      strokeDashoffset={1 - leadP}
                    />
                    {/* 随行拖笔鬃丝 */}
                    {lagP > 0.002 && (
                      <path
                        d={lowerD}
                        strokeWidth={st.width * 0.26}
                        strokeLinecap="butt"
                        opacity={0.88}
                        pathLength={1}
                        strokeDasharray={1}
                        strokeDashoffset={1 - lagP}
                      />
                    )}
                  </g>
                );
              })}
            </g>
            {sealOp > 0.002 && (
              <rect width="1920" height="1080" fill="white" opacity={sealOp} />
            )}
          </mask>
        </defs>
      </svg>

      {/* 被逐笔刮开的稳像 30fps 真油画 + 仅落在油画颜料内部的克制湿油高光（严禁溢到空黑底上变光斑！） */}
      <AbsoluteFill
        style={{
          WebkitMask: "url(#v8-open-oil-mask)",
          mask: "url(#v8-open-oil-mask)",
        }}
      >
        {children}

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
          <radialGradient id="v8-wet-sheen-warm" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255, 244, 214, 0.72)" />
            <stop offset="48%" stopColor="rgba(246, 216, 162, 0.28)" />
            <stop offset="100%" stopColor="rgba(246, 216, 162, 0)" />
          </radialGradient>
          <radialGradient id="v8-wet-sheen-cool" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(224, 216, 248, 0.58)" />
            <stop offset="50%" stopColor="rgba(182, 206, 238, 0.22)" />
            <stop offset="100%" stopColor="rgba(182, 206, 238, 0)" />
          </radialGradient>
        </defs>

        {OPENING_OIL_STROKES.map((st) => {
          if (!st.sheenColor) return null;
          const rawP = prog(frame, st.start, st.end);
          if (rawP <= 0.02 || rawP >= 0.98) return null;
          const t = easeOut(rawP);
          const { x, y, angleDeg } = quadPointAndAngle(
            st.x0,
            st.y0,
            st.cx,
            st.cy,
            st.x1,
            st.y1,
            t,
          );
          const sheenOp = Math.sin(rawP * Math.PI) * (st.layer === 2 ? 0.28 : 0.20);
          return (
            <ellipse
              key={`sh-${st.id}`}
              cx={0}
              cy={0}
              rx={st.width * 0.34}
              ry={st.width * 0.68}
              transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angleDeg.toFixed(1)})`}
              fill={st.layer === 2 ? "url(#v8-wet-sheen-warm)" : "url(#v8-wet-sheen-cool)"}
              opacity={sheenOp}
            />
          );
        })}
      </svg>
      </AbsoluteFill>

      {/* 星轨精确交点 (577, 508) 轻触暖金厚涂时的克制四点星微芒 */}
      {sparkOp > 0.005 && (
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
            <radialGradient id="v8-orbit-kiss-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(255, 246, 222, 0.85)" />
              <stop offset="46%" stopColor="rgba(244, 212, 152, 0.26)" />
              <stop offset="100%" stopColor="rgba(244, 212, 152, 0)" />
            </radialGradient>
          </defs>
          <g opacity={sparkOp}>
            <circle cx={577} cy={508} r={48} fill="url(#v8-orbit-kiss-glow)" />
            <FourPointStar
              x={577}
              y={508}
              r={12 * Math.sin(sparkT * Math.PI)}
              fill="#FFF4D4"
              opacity={0.94}
            />
          </g>
        </svg>
      )}
    </AbsoluteFill>
  );
};

// ============================================================================
// 彩蛋 3 + 彩蛋 4 专属几何常量（经 1920x1080 像素实测 0px 对齐，严禁手猜！）
// - 官网左上角 TIASAILE 小猫头像实测：(138.0, 49.0), r = 21.0px
// - 第四乐章莫奈光环实测圆心：(960, 416.1), 中径 r = 334px
// - 逆时针切点 θ = 155°：(657.3, 557.2), G¹ 精确切向量 (+0.4226, +0.9063)
// ============================================================================
const CAT_BADGE_X = 138;
const CAT_BADGE_Y = 49;
const CAT_BADGE_R = 21;
const WREATH_START_DEG = 155;
const WREATH_R = 334;
const WREATH_ARC_P1: [number, number] = [310, 88];
const WREATH_ARC_P2: [number, number] = [552, 331];

const EASE_COMET_LAUNCH = Easing.bezier(0.42, 0.0, 0.72, 1.0);
const EASE_WREATH_SWEEP = Easing.bezier(0.22, 0.26, 0.2, 1.0);

function cubicPoint(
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

function buildCcwCirclePath(cx: number, cy: number, r: number, startDeg: number): string {
  const rad0 = (startDeg * Math.PI) / 180;
  const sx = cx + r * Math.cos(rad0);
  const sy = cy + r * Math.sin(rad0);
  const mx = cx - r * Math.cos(rad0);
  const my = cy - r * Math.sin(rad0);
  return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 0 0 ${mx.toFixed(2)} ${my.toFixed(2)} A ${r} ${r} 0 0 0 ${sx.toFixed(2)} ${sy.toFixed(2)}`;
}

/**
 * 彩蛋 3：官网左上角 TIASAILE 小猫头像「活过来」紫金星芒轻眨 + 金色星轨弧线划向第四乐章画心
 * 渲染在 M3 与 M4 之上，保证转场暗化期间星轨彗尾连贯不断、0px 精确切入莫奈光环起笔点！
 */
export const CatBadgeToWreathArc: React.FC<{
  frame: number;
  wakeFrame: number;     // f1742: 左上角小猫紫金星芒唤醒
  launchFrame: number;   // f1754: 金色星轨弧线自小猫圆心甩出
  arriveFrame: number;   // f1776: 精确切中莫奈光环 155° 起笔点
  wreathEndFrame: number;// f1812: 莫奈光环一笔合拢收尾
  ringCx?: number;
  ringCy?: number;
}> = ({
  frame,
  wakeFrame,
  launchFrame,
  arriveFrame,
  wreathEndFrame,
  ringCx = 960,
  ringCy = 416.1,
}) => {
  if (frame < wakeFrame - 2 || frame > wreathEndFrame + 14) return null;

  const rad0 = (WREATH_START_DEG * Math.PI) / 180;
  const touchPt: [number, number] = [
    ringCx + WREATH_R * Math.cos(rad0),
    ringCy + WREATH_R * Math.sin(rad0),
  ];
  const startPt: [number, number] = [CAT_BADGE_X, CAT_BADGE_Y];
  const bezierD = `M ${startPt[0]} ${startPt[1]} C ${WREATH_ARC_P1[0]} ${WREATH_ARC_P1[1]}, ${WREATH_ARC_P2[0]} ${WREATH_ARC_P2[1]}, ${touchPt[0].toFixed(2)} ${touchPt[1].toFixed(2)}`;

  // 1) 左上角小猫头像紫金星芒轻眨（wakeFrame .. wakeFrame + 26）
  const wakeT = prog(frame, wakeFrame, wakeFrame + 26);
  const wakeEnv = wakeT > 0.002 && wakeT < 0.998 ? Math.sin(wakeT * Math.PI) : 0;
  const wakeRingR = mix(CAT_BADGE_R, CAT_BADGE_R + 17, easeOut(wakeT));
  const blinkPulse =
    frame >= wakeFrame + 3 && frame <= wakeFrame + 19
      ? Math.sin(prog(frame, wakeFrame + 3, wakeFrame + 19) * Math.PI)
      : 0;

  // 2) 金色星轨弧线飞行（launchFrame .. arriveFrame）并在抵达后 6 帧内干脆收进花环，绝不留出刺尾针
  const arcHead = EASE_COMET_LAUNCH(prog(frame, launchFrame, arriveFrame));
  const arcTail = easeInOut(prog(frame, launchFrame + 8, arriveFrame + 6));
  const arcSeg = Math.max(0, arcHead - arcTail);
  const arcFade = 1 - easeInOut(prog(frame, arriveFrame, arriveFrame + 7));

  // 3) 彗头位置：arriveFrame 之前沿贝塞尔弧线滑翔，arriveFrame 之后无缝接棒沿莫奈光环逆时针绘圆！
  const isOnArc = frame >= launchFrame && frame <= arriveFrame;
  const isOnWreath = frame > arriveFrame && frame <= wreathEndFrame + 10;
  const sweepP = EASE_WREATH_SWEEP(prog(frame, arriveFrame, wreathEndFrame));
  const curThetaRad = ((WREATH_START_DEG - 360 * sweepP) * Math.PI) / 180;

  let headX = startPt[0];
  let headY = startPt[1];
  let headOp = 0;

  if (isOnArc) {
    [headX, headY] = cubicPoint(startPt, WREATH_ARC_P1, WREATH_ARC_P2, touchPt, arcHead);
    headOp = easeOut(prog(frame, launchFrame, launchFrame + 5));
  } else if (isOnWreath) {
    headX = ringCx + WREATH_R * Math.cos(curThetaRad);
    headY = ringCy + WREATH_R * Math.sin(curThetaRad);
    headOp = 1 - easeInOut(prog(frame, wreathEndFrame - 6, wreathEndFrame + 8));
  }

  // 环绘期间跟随笔锋的短星轨弧尾（约 46° 羽化金弧）
  const wreathTrailTail = Math.max(0, sweepP - 0.13);
  const wreathTrailSeg = Math.max(0, sweepP - wreathTrailTail);
  const wreathTrailOp =
    isOnWreath
      ? easeOut(prog(frame, arriveFrame, arriveFrame + 5)) *
        (1 - easeInOut(prog(frame, wreathEndFrame - 6, wreathEndFrame + 8)))
      : 0;
  const circleTrailD = buildCcwCirclePath(ringCx, ringCy, WREATH_R, WREATH_START_DEG);

  // 彗头尾迹微星尘（4 粒轻盈星点，确定性沿轨迹向后排布）
  const motes: Array<{ x: number; y: number; r: number; op: number }> = [];
  if (headOp > 0.02) {
    for (let i = 1; i <= 4; i++) {
      if (isOnArc) {
        const mt = Math.max(0, arcHead - i * 0.045);
        if (mt > arcTail) {
          const [mx, my] = cubicPoint(startPt, WREATH_ARC_P1, WREATH_ARC_P2, touchPt, mt);
          motes.push({ x: mx, y: my, r: 3.2 - i * 0.45, op: headOp * (0.72 - i * 0.14) });
        }
      } else if (isOnWreath) {
        const mTheta = ((WREATH_START_DEG - 360 * Math.max(0, sweepP - i * 0.024)) * Math.PI) / 180;
        const rJitter = (i % 2 === 0 ? 1 : -1) * (8 + i * 3);
        motes.push({
          x: ringCx + (WREATH_R + rJitter) * Math.cos(mTheta),
          y: ringCy + (WREATH_R + rJitter) * Math.sin(mTheta),
          r: 3.4 - i * 0.45,
          op: headOp * (0.76 - i * 0.14),
        });
      }
    }
  }

  // 合拢瞬间（wreathEndFrame - 3 .. + 12）的极克制星芒收笔微闪
  const closeT = prog(frame, wreathEndFrame - 3, wreathEndFrame + 12);
  const closeOp = closeT > 0.002 && closeT < 0.998 ? Math.sin(closeT * Math.PI) * 0.55 : 0;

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
        <radialGradient id="v8-cat-wake-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 244, 214, 0.92)" />
          <stop offset="38%" stopColor="rgba(218, 184, 118, 0.52)" />
          <stop offset="68%" stopColor="rgba(128, 102, 208, 0.34)" />
          <stop offset="100%" stopColor="rgba(128, 102, 208, 0)" />
        </radialGradient>
        <radialGradient id="v8-comet-head-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 250, 232, 0.98)" />
          <stop offset="32%" stopColor="rgba(248, 218, 152, 0.56)" />
          <stop offset="68%" stopColor="rgba(148, 124, 216, 0.22)" />
          <stop offset="100%" stopColor="rgba(148, 124, 216, 0)" />
        </radialGradient>
        <linearGradient id="v8-arc-stroke-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(156, 132, 224, 0.65)" />
          <stop offset="36%" stopColor="rgba(232, 198, 136, 0.88)" />
          <stop offset="100%" stopColor="rgba(255, 242, 206, 0.96)" />
        </linearGradient>
      </defs>

      {/* 1) 左上角小猫头像紫金星芒轻眨唤醒 */}
      {wakeEnv > 0.005 && (
        <g>
          <circle
            cx={CAT_BADGE_X}
            cy={CAT_BADGE_Y}
            r={CAT_BADGE_R * 2.1}
            fill="url(#v8-cat-wake-glow)"
            opacity={wakeEnv * 0.68}
          />
          {/* 紫金外扩极细发丝光环 */}
          <circle
            cx={CAT_BADGE_X}
            cy={CAT_BADGE_Y}
            r={wakeRingR}
            fill="none"
            stroke="#EAD09A"
            strokeWidth={1.6}
            opacity={wakeEnv * 0.86}
          />
          <circle
            cx={CAT_BADGE_X}
            cy={CAT_BADGE_Y}
            r={CAT_BADGE_R + 1.5}
            fill="none"
            stroke="#9B82E0"
            strokeWidth={2.2}
            opacity={blinkPulse * 0.78}
          />
          {/* 小猫圆标上的轻眨星芒高光 */}
          {blinkPulse > 0.01 && (
            <circle
              cx={CAT_BADGE_X}
              cy={CAT_BADGE_Y}
              r={CAT_BADGE_R - 1}
              fill="rgba(255, 246, 226, 0.42)"
              opacity={blinkPulse}
            />
          )}
          {/* 三颗 TIASAILE 风格四点星错帧眨眼 */}
          <FourPointStar
            x={CAT_BADGE_X + 19}
            y={CAT_BADGE_Y - 17}
            r={9.5 * wakeEnv}
            fill="#FCE8BA"
            opacity={wakeEnv * 0.96}
          />
          <FourPointStar
            x={CAT_BADGE_X - 18}
            y={CAT_BADGE_Y + 15}
            r={6.8 * wakeEnv}
            fill="#C8B6F6"
            opacity={wakeEnv * 0.88}
          />
          <FourPointStar
            x={CAT_BADGE_X + 24}
            y={CAT_BADGE_Y + 10}
            r={4.8 * blinkPulse}
            fill="#F4D596"
            opacity={blinkPulse * 0.84}
          />
        </g>
      )}

      {/* 2) 金色星轨弧线（自左上小猫滑向中央莫奈光环切点） */}
      {arcSeg > 0.002 && arcFade > 0.005 && (
        <g opacity={arcFade}>
          <path
            d={bezierD}
            fill="none"
            stroke="rgba(244, 212, 148, 0.34)"
            strokeWidth={7.5}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${arcSeg.toFixed(5)} 2`}
            strokeDashoffset={(-arcTail).toFixed(5)}
            style={{ filter: "blur(3px)" }}
          />
          <path
            d={bezierD}
            fill="none"
            stroke="url(#v8-arc-stroke-grad)"
            strokeWidth={2.1}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${arcSeg.toFixed(5)} 2`}
            strokeDashoffset={(-arcTail).toFixed(5)}
          />
        </g>
      )}

      {/* 3) 接棒环绘期间贴着莫奈光环游走的极细金星弧尾 */}
      {wreathTrailOp > 0.005 && wreathTrailSeg > 0.002 && (
        <g opacity={wreathTrailOp}>
          <path
            d={circleTrailD}
            fill="none"
            stroke="rgba(248, 218, 154, 0.32)"
            strokeWidth={10}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${wreathTrailSeg.toFixed(5)} 2`}
            strokeDashoffset={(-wreathTrailTail).toFixed(5)}
            style={{ filter: "blur(4px)" }}
          />
          <path
            d={circleTrailD}
            fill="none"
            stroke="rgba(255, 240, 204, 0.82)"
            strokeWidth={2.2}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={`${wreathTrailSeg.toFixed(5)} 2`}
            strokeDashoffset={(-wreathTrailTail).toFixed(5)}
          />
        </g>
      )}

      {/* 4) 彗头星芒与随行星尘 */}
      {headOp > 0.01 && (
        <g opacity={headOp}>
          {motes.map((m, idx) => (
            <circle
              key={idx}
              cx={m.x}
              cy={m.y}
              r={m.r}
              fill={idx % 2 === 0 ? "#FCE8BA" : "#D4C2F8"}
              opacity={m.op}
            />
          ))}
          <circle cx={headX} cy={headY} r={isOnWreath ? 44 : 34} fill="url(#v8-comet-head-glow)" />
          <FourPointStar
            x={headX}
            y={headY}
            r={isOnWreath ? 13 : 11}
            fill="#FFF6DE"
            opacity={0.96}
          />
        </g>
      )}

      {/* 5) 花环合拢收笔轻闪 */}
      {closeOp > 0.01 && (
        <g opacity={closeOp}>
          <circle cx={touchPt[0]} cy={touchPt[1]} r={56} fill="url(#v8-comet-head-glow)" />
          <FourPointStar
            x={touchPt[0]}
            y={touchPt[1]}
            r={14 * Math.sin(closeT * Math.PI)}
            fill="#FFF4D6"
            opacity={0.92}
          />
        </g>
      )}
    </svg>
  );
};

/**
 * 彩蛋 4：莫奈夜水碎金油画光环「一笔环绘成圆」遮罩容器
 * 紧接彩蛋 3 星轨切点（155°），以三轨错拍猪鬃油画笔触逆时针环绘出整圈厚涂花环，
 * 并在合拢后平滑旁路遮罩，让整张 2.7K finale_halo.jpg 零开销 1:1 锐利呈现在夜幕画布上！
 */
export const MonetWreathBrushReveal: React.FC<{
  frame: number;
  startFrame: number; // f1776: 星轨精准抵达 155° 切点瞬间起笔
  endFrame: number;   // f1812: 360° 完整闭环
  ringCx?: number;
  ringCy?: number;
  children: React.ReactNode;
}> = ({
  frame,
  startFrame,
  endFrame,
  ringCx = 960,
  ringCy = 416.1,
  children,
}) => {
  if (frame < startFrame) return null;
  // 合拢封口完毕（endFrame + 8）后彻底旁路 SVG 遮罩，保零开销与 100% 原始像素锐利
  if (frame >= endFrame + 8) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  const rawP = prog(frame, startFrame, endFrame);
  const mainP = EASE_WREATH_SWEEP(rawP);
  const innerP = EASE_WREATH_SWEEP(clamp01(rawP * 1.07));
  const midLeadP = EASE_WREATH_SWEEP(clamp01(rawP * 1.04));
  const midLagP = EASE_WREATH_SWEEP(clamp01((rawP - 0.03) / 0.97));
  const outerP = EASE_WREATH_SWEEP(clamp01((rawP - 0.06) / 0.94));
  const sealOp = easeInOut(prog(frame, endFrame - 5, endFrame + 7));

  const mainPath = buildCcwCirclePath(ringCx, ringCy, WREATH_R, WREATH_START_DEG);
  const innerPath = buildCcwCirclePath(ringCx, ringCy, WREATH_R - 46, WREATH_START_DEG);
  const midLeadPath = buildCcwCirclePath(ringCx, ringCy, WREATH_R - 18, WREATH_START_DEG);
  const midLagPath = buildCcwCirclePath(ringCx, ringCy, WREATH_R + 22, WREATH_START_DEG);
  const outerPath = buildCcwCirclePath(ringCx, ringCy, WREATH_R + 48, WREATH_START_DEG);

  return (
    <AbsoluteFill>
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
            id="v8-wreath-bristle-flt"
            filterUnits="userSpaceOnUse"
            x="-120"
            y="-120"
            width="2160"
            height="1320"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.022 0.022"
              numOctaves="4"
              seed="73"
              result="wreathNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="wreathNoise"
              scale="64"
              xChannelSelector="R"
              yChannelSelector="G"
              result="wreathImpasto"
            />
            <feGaussianBlur in="wreathImpasto" stdDeviation="4.2" />
          </filter>

          <mask
            id="v8-wreath-brush-mask"
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="1920"
            height="1080"
          >
            <rect width="1920" height="1080" fill="black" />
            <g filter="url(#v8-wreath-bristle-flt)" fill="none" stroke="white">
              {mainP > 0.002 && (
                <path
                  d={mainPath}
                  strokeWidth={206}
                  strokeLinecap="butt"
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - mainP}
                />
              )}
              {innerP > 0.002 && (
                <path
                  d={innerPath}
                  strokeWidth={84}
                  strokeLinecap="butt"
                  opacity={0.94}
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - innerP}
                />
              )}
              {midLeadP > 0.002 && (
                <path
                  d={midLeadPath}
                  strokeWidth={74}
                  strokeLinecap="butt"
                  opacity={0.96}
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - midLeadP}
                />
              )}
              {midLagP > 0.002 && (
                <path
                  d={midLagPath}
                  strokeWidth={76}
                  strokeLinecap="butt"
                  opacity={0.92}
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - midLagP}
                />
              )}
              {outerP > 0.002 && (
                <path
                  d={outerPath}
                  strokeWidth={80}
                  strokeLinecap="butt"
                  opacity={0.88}
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - outerP}
                />
              )}
            </g>
            {sealOp > 0.002 && (
              <rect width="1920" height="1080" fill="white" opacity={sealOp} />
            )}
          </mask>
        </defs>
      </svg>

      <AbsoluteFill
        style={{
          WebkitMask: "url(#v8-wreath-brush-mask)",
          mask: "url(#v8-wreath-brush-mask)",
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ============================================================================
// 彩蛋 A：第 2 乐章玻璃穹顶晨光「透光绿叶顺光飘过」（与片尾猫头真叶形成 35s 跨幕伏笔闭环）
// 仅挂在 exp04 内部层：柔和印象派晨阳校色、不遮顶栏与字幕，exp05 刮刀切入时自然承接覆过。
// ============================================================================
export const ConservatorySunlitLeaf: React.FC<{
  frame: number;
  startFrame?: number; // f754 (25.13s): exp04 画面展开后顺右上穹顶斜阳入镜
  endFrame?: number;   // f842 (28.07s): 轻柔飘落向左下植物区隐退
}> = ({ frame, startFrame = 754, endFrame = 842 }) => {
  if (frame < startFrame || frame > endFrame) return null;

  const rawT = prog(frame, startFrame, endFrame);
  // 舒缓风飘速度曲线（入镜轻快乘风、穹顶中段微托缓飘、尾段柔和沉降）
  const t = mix(rawT, easeInOut(rawT), 0.35);

  const p0: [number, number] = [1548, 122];
  const p1: [number, number] = [1295, 342];
  const p2: [number, number] = [955, 258];
  const p3: [number, number] = [548, 678];
  const [bx, by] = cubicPoint(p0, p1, p2, p3, t);

  // 叠加极轻柔的自然空气浮沉波纹（非周期小玩具，单程飘移中的微弱气流摆动）
  const swayX = Math.sin(t * Math.PI * 2.2) * 14;
  const swayY = Math.sin(t * Math.PI * 3.1 + 0.5) * 12;
  const x = bx + swayX;
  const y = by + swayY;

  const rotZ = 42 + Math.sin(t * Math.PI * 2.2) * 26 - t * 22;
  const rotX = 14 + Math.sin(t * Math.PI * 2.0 + 0.4) * 22;
  const rotY = Math.cos(t * Math.PI * 1.8) * 28;
  const size = mix(60, 72, Math.sin(t * Math.PI)) - t * 7;
  const height = size * (512 / 350);

  // 景深软入软出：中段经过明亮阳光走廊时自然柔和融入油画空气感，进出边缘柔焦退隐
  const fadeIn = easeOut(prog(frame, startFrame, startFrame + 16));
  const fadeOut = 1 - easeInOut(prog(frame, endFrame - 20, endFrame));
  const opacity = Math.min(fadeIn, fadeOut) * 0.86;
  if (opacity <= 0.004) return null;

  const focusBell = Math.sin(t * Math.PI);
  const blurPx = mix(2.0, 0.85, focusBell);

  // 仅 3 粒随叶片穿过穹顶强光带时轻扬的暖金晨尘（一次浮散即止，符合 2--3 粒极克制纪律）
  const pollenDefs = [
    { trigger: 0.34, dx: 26, dy: -22, r: 3.0 },
    { trigger: 0.50, dx: -18, dy: 28, r: 2.6 },
    { trigger: 0.65, dx: 22, dy: 16, r: 2.4 },
  ];

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      {/* 极轻晨尘微芒（仅在叶片穿过中央光束时浮现 3 粒） */}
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
        {pollenDefs.map((sp, idx) => {
          const spT = prog(rawT, sp.trigger, sp.trigger + 0.24);
          if (spT <= 0.002 || spT >= 0.998) return null;
          const [ox, oy] = cubicPoint(p0, p1, p2, p3, sp.trigger);
          const spOp = Math.sin(spT * Math.PI) * 0.68 * fadeOut;
          const px = ox + sp.dx * easeOut(spT);
          const py = oy + sp.dy * easeOut(spT);
          return (
            <g key={idx} opacity={spOp}>
              <circle cx={px} cy={py} r={sp.r * 3.4} fill="rgba(255, 240, 196, 0.32)" />
              <circle cx={px} cy={py} r={sp.r} fill="#FFF7DF" />
            </g>
          );
        })}
      </svg>

      {/* 透光绿叶本体（暖阳油画色调融合 + 真实空气感 3D 翻飞） */}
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
            filter: `sepia(0.16) saturate(0.88) brightness(1.07) hue-rotate(-4deg) blur(${blurPx.toFixed(2)}px) drop-shadow(0 0 14px rgba(255, 238, 186, 0.46)) drop-shadow(0 8px 16px rgba(28, 44, 34, 0.24))`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// 彩蛋 B：第 3 乐章 54.4s「点开黑胶」瞬间的油彩声波光纹涟漪
// 经像素实测 0px 对齐 clip03_vinyl_aura 真实黑胶（cy=453, cx 588->611, r=201）及方形封面区 (268,247,412x412)，
// 封面区严格做遮罩挖空，让香槟金 × 翡翠海蓝两道细笔触声波物理地从封面后黑胶外缘荡出，绝不碰封面与右侧文字！
// ============================================================================
export const VinylClickOilRipple: React.FC<{
  frame: number;
  clickFrame?: number; // f1632 (54.40s): 紧跟实拍点击激活帧 f1631，同步「点开黑胶」独白正拍
}> = ({ frame, clickFrame = 1632 }) => {
  const endFrame = clickFrame + 44; // f1676 (55.87s)
  if (frame < clickFrame || frame > endFrame) return null;

  // 实测黑胶点击后 7 帧从封面后优雅滑出（cx: 588 -> 611, cy 锁定 453, r = 201）
  const slideP = easeOut(prog(frame, clickFrame, clickFrame + 7));
  const vx = mix(588, 611, slideP);
  const vy = 453;
  const baseR = 201;

  // 0) 唱盘外缘点燃瞬间极细香槟金微闪（clickFrame .. +20）
  const rimT = prog(frame, clickFrame, clickFrame + 20);
  const rimOp = rimT > 0.002 && rimT < 0.998 ? Math.sin(rimT * Math.PI) * 0.72 : 0;

  // 1) 第一道涟漪：香槟金油画微笔触声波弧（clickFrame .. +34）
  const w1T = prog(frame, clickFrame, clickFrame + 34);
  const w1E = easeOut(w1T);
  const w1R = mix(baseR, baseR + 132, w1E);
  const w1Op = w1T > 0.002 && w1T < 0.998 ? Math.sin(w1T * Math.PI) * (1 - w1T * 0.25) * 0.86 : 0;

  // 2) 第二道涟漪：07 号岸边翡翠海蓝轻柔水彩回响（错后 6 帧，clickFrame + 6 .. +42）
  const w2T = prog(frame, clickFrame + 6, clickFrame + 42);
  const w2E = easeOut(w2T);
  const w2R = mix(baseR + 2, baseR + 168, w2E);
  const w2Op = w2T > 0.002 && w2T < 0.998 ? Math.sin(w2T * Math.PI) * (1 - w2T * 0.2) * 0.68 : 0;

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
        {/* 严格按实测坐标挖空 07 号方形封面区域 (268, 247, 412x412)，涟漪仅从封面背后的黑胶半圆物理荡出 */}
        <mask
          id="v8-vinyl-behind-cover-mask"
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="1920"
          height="1080"
        >
          <rect width="1920" height="1080" fill="white" />
          <rect x="267" y="246" width="414" height="414" fill="black" />
        </mask>

        {/* 极轻画布定锚油画微笔触滤镜（scale=9，保留丝滑发丝精度同时带一丝手工油彩呼吸感） */}
        <filter
          id="v8-vinyl-ripple-brush-flt"
          filterUnits="userSpaceOnUse"
          x="400"
          y="160"
          width="720"
          height="620"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.025 0.025"
            numOctaves="3"
            seed="19"
            result="ripNoise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="ripNoise"
            scale="9"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        <radialGradient id="v8-vinyl-emerald-halo" cx="50%" cy="50%" r="50%">
          <stop offset="68%" stopColor="rgba(104, 184, 174, 0)" />
          <stop offset="88%" stopColor="rgba(104, 184, 174, 0.24)" />
          <stop offset="96%" stopColor="rgba(244, 214, 156, 0.22)" />
          <stop offset="100%" stopColor="rgba(244, 214, 156, 0)" />
        </radialGradient>
      </defs>

      <g mask="url(#v8-vinyl-behind-cover-mask)">
        {/* 唱盘外缘点燃瞬间暖金高光 */}
        {rimOp > 0.005 && (
          <g opacity={rimOp}>
            <circle
              cx={vx}
              cy={vy}
              r={baseR + 1.5}
              fill="none"
              stroke="rgba(255, 240, 202, 0.55)"
              strokeWidth={7}
              style={{ filter: "blur(3.5px)" }}
            />
            <circle
              cx={vx}
              cy={vy}
              r={baseR + 1}
              fill="none"
              stroke="#FCEAC0"
              strokeWidth={1.6}
            />
          </g>
        )}

        {/* 第一道：香槟金油画细笔触声波涟漪 */}
        {w1Op > 0.005 && (
          <g opacity={w1Op} filter="url(#v8-vinyl-ripple-brush-flt)">
            <circle
              cx={vx}
              cy={vy}
              r={w1R}
              fill="none"
              stroke="rgba(244, 212, 152, 0.34)"
              strokeWidth={7.5}
              style={{ filter: "blur(3px)" }}
            />
            <circle
              cx={vx}
              cy={vy}
              r={w1R}
              fill="none"
              stroke="#F7DFAC"
              strokeWidth={1.7}
              strokeDasharray="16 6 42 8 10 5"
            />
          </g>
        )}

        {/* 第二道：翡翠海蓝水彩-油画回响涟漪（与 07 号岸边油画色调同源） */}
        {w2Op > 0.005 && (
          <g opacity={w2Op}>
            <circle
              cx={vx}
              cy={vy}
              r={w2R + 10}
              fill="url(#v8-vinyl-emerald-halo)"
            />
            <circle
              cx={vx}
              cy={vy}
              r={w2R}
              fill="none"
              stroke="rgba(116, 194, 182, 0.78)"
              strokeWidth={1.5}
              filter="url(#v8-vinyl-ripple-brush-flt)"
            />
          </g>
        )}
      </g>
    </svg>
  );
};

/**
 * 彩蛋 D（第三乐章 /worlds「全部小世界」按画色踩拍音符呼应）：
 * 严格按 manifest.json 实测 1920x1080 像素坐标与逐帧亮度触发点（f1175 / f1225 / f1255），
 * 在光标踩中 BGM 节拍轻触 01/02/03 颜料色块的瞬间，荡开一圈同色微光椭圆音环，
 * 并飘起一枚极纤细的香槟金矢量八分音符（单次 0.85s 轻飘消散，绝不循环、零遮字）；
 * 并在巡展完 04--07 全墙后轻点 04 号玻璃穹顶（f1369）时泛开一枚克制双环确认微光，顺势接棒 clip02 阅读页。
 */
const PIGMENT_NOTE_BEATS = [
  { id: "sw01", triggerFrame: 1175, x: 614.81, y: 346.86, color: "#E59A54", driftX: -9 },
  { id: "sw02", triggerFrame: 1225, x: 660.53, y: 346.86, color: "#A29ED6", driftX: 4 },
  { id: "sw03", triggerFrame: 1255, x: 706.24, y: 346.86, color: "#E6CC8A", driftX: 11 },
] as const;

export const PigmentNoteResonance: React.FC<{ frame: number }> = ({ frame }) => {
  if (frame < 1173 || frame > 1404) return null;

  // 04 号玻璃穹顶卡片轻点确认双环（f1369 .. f1398，与 D5/A5 落音同步）
  const clickT = prog(frame, 1369, 1398);
  const clickEnv = clickT > 0.002 && clickT < 0.998 ? Math.sin(clickT * Math.PI) : 0;
  const clickE = easeOut(clickT);
  const clickX = 505.97;
  const clickY = 309.05;

  return (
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
        <filter id="v8-pignote-softglow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="2.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {PIGMENT_NOTE_BEATS.map((beat) => {
        const t = prog(frame, beat.triggerFrame, beat.triggerFrame + 26);
        if (t <= 0.002 || t >= 0.998) return null;
        const e = easeOut(t);
        const env = Math.sin(t * Math.PI) * (1 - t * 0.22);

        // 椭圆声环紧贴 36x22 颜料胶囊色块向外轻柔荡开
        const rx = mix(19, 50, e);
        const ry = mix(12, 30, e);
        const ringOp = env * 0.78;

        // 纤细香槟金八分音符自色块上缘轻柔飘升 26px 后随风消散
        const noteT = prog(frame, beat.triggerFrame + 1, beat.triggerFrame + 26);
        const noteE = easeOut(noteT);
        const noteOp =
          noteT > 0.002 && noteT < 0.998
            ? Math.sin(noteT * Math.PI) * (1 - noteT * 0.15) * 0.92
            : 0;
        const nx = beat.x + beat.driftX * noteE + Math.sin(noteT * Math.PI * 1.4) * 3.5;
        const ny = beat.y - 16 - 28 * noteE;
        const noteScale = mix(0.76, 1.04, noteE);
        const noteRot = mix(-7, 6, noteE);

        return (
          <g key={beat.id}>
            {/* 1) 同色颜料微光椭圆声环 */}
            <ellipse
              cx={beat.x}
              cy={beat.y}
              rx={rx}
              ry={ry}
              fill="none"
              stroke={beat.color}
              strokeWidth={4.2}
              opacity={ringOp * 0.34}
              style={{ filter: "blur(2.5px)" }}
            />
            <ellipse
              cx={beat.x}
              cy={beat.y}
              rx={rx}
              ry={ry}
              fill="none"
              stroke="#FAECD0"
              strokeWidth={1.35}
              opacity={ringOp}
            />

            {/* 2) 极克制手绘矢量八分音符（轻飘一次即散） */}
            {noteOp > 0.005 && (
              <g
                transform={`translate(${nx.toFixed(2)}, ${ny.toFixed(2)}) rotate(${noteRot.toFixed(2)}) scale(${noteScale.toFixed(3)})`}
                opacity={noteOp}
                filter="url(#v8-pignote-softglow)"
              >
                {/* 音符椭圆实心符头 */}
                <ellipse
                  cx={-2.6}
                  cy={5.4}
                  rx={3.6}
                  ry={2.5}
                  transform="rotate(-22 -2.6 5.4)"
                  fill={beat.color}
                  stroke="#FFF3D6"
                  strokeWidth={0.7}
                />
                {/* 纤细符干 + 柔和飘尾符旗 */}
                <path
                  d="M 0.5 4.4 L 0.5 -8.8 C 3.8 -7.8, 7.6 -5.0, 6.4 -0.8"
                  fill="none"
                  stroke="#FFF2D4"
                  strokeWidth={1.35}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* 一粒极小星芒尾尘 */}
                <circle cx={-8.5} cy={0.5} r={1.0} fill="#FCEAC2" opacity={0.72} />
              </g>
            )}
          </g>
        );
      })}

      {/* 04 号玻璃穹顶卡片轻点确认双环（兼顾亮天空底对比度：暗金影底 + 亮香槟金发丝环） */}
      {clickEnv > 0.005 && (
        <g opacity={clickEnv}>
          <circle
            cx={clickX}
            cy={clickY}
            r={mix(14, 72, clickE)}
            fill="none"
            stroke="rgba(16, 12, 8, 0.36)"
            strokeWidth={5.5}
            style={{ filter: "blur(2.2px)" }}
          />
          <circle
            cx={clickX}
            cy={clickY}
            r={mix(14, 72, clickE)}
            fill="none"
            stroke="#FBE9BF"
            strokeWidth={1.65}
          />
          <circle
            cx={clickX}
            cy={clickY}
            r={mix(8, 44, easeOut(prog(frame, 1372, 1396)))}
            fill="none"
            stroke="rgba(232, 200, 140, 0.72)"
            strokeWidth={1.15}
          />
        </g>
      )}
    </svg>
  );
};
