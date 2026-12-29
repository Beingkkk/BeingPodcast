import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import {
  FONT_EDITORIAL_ITALIC,
  FONT_MONO,
  FONT_SERIF,
  V8Wordmark,
  usePodcastFonts,
} from "../../../../shared/remotion/small-world";

/**
 * BeingSmallWorld V8（印象派油画总序）· 4 张核心静态风格帧（Phase 1 验收专用）
 *
 * Frame 0: sf01_order_to_oil      — 第一乐章：画框外冷静工程秩序线 → 亚麻画布第一笔厚涂暖光油画推开
 * Frame 1: sf02_impasto_river     — 第二乐章：光影长河（EP 04 穹顶晨光 × 高光刮刀笔触溶流 × EP 07 翡翠碎金海面）
 * Frame 2: sf03_darkroom_gallery  — 第三乐章：暗房画廊（新版真 2.8K 暗房阅读页油画笔刷高亮 + 亚麻光学质感融合）
 * Frame 3: sf04_cat_halo_finale   — 第四乐章：方案 1 终章（暗房亚麻底 + 莫奈夜水/碎金厚涂光环画窗 × 破壁顶叶真猫）
 * Frame 4: sf03b_pigment_index    — 附帧：新版 2.8K「按画色逛展（PIGMENT INDEX）」暗房展厅一瞥
 */

/** 极细真实亚麻编织肌理 + 温暖胶片微颗粒（把油画、暗房与真猫融进同一层艺术介质） */
const LinenAtmosphereOverlay: React.FC<{ opacity?: number }> = ({
  opacity = 0.055,
}) => (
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
        id="v8-linen-weave"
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
      <filter id="v8-film-grain">
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.78"
          numOctaves="2"
          seed="17"
          stitchTiles="stitch"
        />
        <feColorMatrix type="saturate" values="0" />
      </filter>
    </defs>
    <rect width="100%" height="100%" fill="url(#v8-linen-weave)" />
    <rect width="100%" height="100%" filter="url(#v8-film-grain)" opacity="0.48" />
  </svg>
);

/** 美术馆级极克制底部羽化字幕条（柔焦羽化托底，零黑盒且绝不与底层页面字打架） */
const MuseumWhisperCaption: React.FC<{ text: string; sub?: string }> = ({
  text,
  sub,
}) => (
  <div
    style={{
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      height: 168,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "flex-end",
      paddingBottom: 34,
      gap: 6,
      background:
        "linear-gradient(to top, rgba(7, 8, 12, 0.92) 0%, rgba(7, 8, 12, 0.68) 44%, rgba(7, 8, 12, 0) 100%)",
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
        textShadow: "0 2px 22px rgba(4, 6, 12, 0.98), 0 0 12px rgba(4, 6, 12, 0.85)",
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

/** 四点星芒（呼应 www.being.net.ai 星璇轨道节点） */
const FourPointStar: React.FC<{
  x: number;
  y: number;
  r?: number;
  fill?: string;
  opacity?: number;
}> = ({ x, y, r = 9, fill = "#DFC184", opacity = 0.85 }) => (
  <path
    transform={`translate(${x} ${y})`}
    d={`M 0 ${-r} Q ${r * 0.14} ${-r * 0.14} ${r} 0 Q ${r * 0.14} ${r * 0.14} 0 ${r} Q ${-r * 0.14} ${r * 0.14} ${-r} 0 Q ${-r * 0.14} ${-r * 0.14} 0 ${-r} Z`}
    fill={fill}
    opacity={opacity}
  />
);

// ============================================================================
// STYLEFRAME 01 · 第一乐章：www.being.net.ai 星璇架构优雅融进厚涂印象派油画（零硬割裂！）
// ============================================================================
const Styleframe01OrderToOil: React.FC = () => {
  // 星璇中心落在画心偏右 (1140, 520)，长椭圆轨道与黄金星轨自然扫过整幅油画与右侧暗房，
  // 左侧厚涂暖阳颜料以柔和呼吸光晕漫过星轨，形成「同一宇宙里星璇化油画」的一体感！
  const cx = 1120;
  const cy = 530;

  // 沿倾斜椭圆计算星粒节点（与 www.being.net.ai 同源 -16° / +12° 建筑星璇倾角）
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
    { ...orbitPt(690, 268, -17, -142), r: 10, op: 0.9 },
    { ...orbitPt(690, 268, -17, -42), r: 11, op: 0.92 },
    { ...orbitPt(690, 268, -17, 18), r: 8.5, op: 0.78 },
    { ...orbitPt(690, 268, -17, 128), r: 9.5, op: 0.85 },
    { ...orbitPt(520, 445, 11, -74), r: 8, op: 0.72 },
    { ...orbitPt(520, 445, 11, 66), r: 7.5, op: 0.68 },
  ];

  const beadPts = [
    orbitPt(690, 268, -17, -110),
    orbitPt(690, 268, -17, -76),
    orbitPt(690, 268, -17, -12),
    orbitPt(690, 268, -17, 56),
    orbitPt(690, 268, -17, 94),
    orbitPt(690, 268, -17, 165),
    orbitPt(520, 445, 11, -135),
    orbitPt(520, 445, 11, -24),
    orbitPt(520, 445, 11, 112),
    orbitPt(365, 365, 0, -52),
    orbitPt(365, 365, 0, 148),
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: "#090D16", overflow: "hidden" }}>
      {/* 1. 全幅底色：真实 2.7K 亚麻油画满幅铺底（不再硬切成左右两半，整张画面共享同一片深普鲁士油画空间！） */}
      <Img
        src={staticFile("being-small-world/v8-oil/images/open00_canvas.jpg")}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: "scale(1.03)",
          filter: "brightness(0.95) contrast(1.03)",
        }}
      />

      {/* 2. 右半幅丝绒暗房调色罩（柔和径向羽化过渡，让右侧自然沉入深曜蓝暗房以托出星璇与字标，零割裂硬边！） */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 68% 92% at 84% 52%, rgba(8, 11, 20, 0.90) 0%, rgba(9, 13, 23, 0.78) 42%, rgba(11, 16, 28, 0.34) 72%, rgba(11, 16, 28, 0.02) 100%)",
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(108deg, rgba(10, 14, 24, 0) 0%, rgba(10, 14, 24, 0.08) 44%, rgba(8, 11, 20, 0.74) 70%, rgba(7, 10, 18, 0.90) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* 3. www.being.net.ai 同源「建筑师星璇结构」（轻盈优雅穿过全幅，在左侧暖金油画高光里自然柔融！） */}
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
          {/* 让星璇右侧清晰如精密建筑仪器，向左进入油画厚涂光束后渐融化光 */}
          <linearGradient id="sf01-spiral-gold" x1="18%" y1="35%" x2="96%" y2="55%">
            <stop offset="0%" stopColor="rgba(248, 224, 174, 0.24)" />
            <stop offset="42%" stopColor="rgba(226, 194, 132, 0.56)" />
            <stop offset="100%" stopColor="rgba(218, 182, 116, 0.72)" />
          </linearGradient>
          <linearGradient id="sf01-spiral-ivory" x1="15%" y1="50%" x2="95%" y2="50%">
            <stop offset="0%" stopColor="rgba(232, 226, 212, 0.10)" />
            <stop offset="48%" stopColor="rgba(224, 218, 204, 0.26)" />
            <stop offset="100%" stopColor="rgba(218, 214, 204, 0.34)" />
          </linearGradient>
          <radialGradient id="sf01-spiral-glow" cx="58%" cy="49%" r="42%">
            <stop offset="0%" stopColor="rgba(232, 198, 136, 0.09)" />
            <stop offset="65%" stopColor="rgba(128, 162, 198, 0.03)" />
            <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
          </radialGradient>
        </defs>

        <rect width="1920" height="1080" fill="url(#sf01-spiral-glow)" />

        {/* 主星璇系统（参考 www.being.net.ai 倾斜双椭圆 + 正圆罗盘轨 + 黄金星点） */}
        <g fill="none">
          {/* 1) 核心正圆星盘轨（与 www.being.net.ai 居中的极细圆环同源） */}
          <circle cx={cx} cy={cy} r={365} stroke="url(#sf01-spiral-ivory)" strokeWidth="1.05" />
          <circle
            cx={cx}
            cy={cy}
            r={478}
            stroke="url(#sf01-spiral-ivory)"
            strokeWidth="0.85"
            strokeDasharray="2 10"
            opacity="0.72"
          />

          {/* 2) 标志性 -17° 倾斜香槟金大星璇椭圆（呼应 www.being.net.ai 与 TIASAILE 土星环！） */}
          <ellipse
            cx={cx}
            cy={cy}
            rx={690}
            ry={268}
            transform={`rotate(-17 ${cx} ${cy})`}
            stroke="url(#sf01-spiral-gold)"
            strokeWidth="1.4"
          />
          <ellipse
            cx={cx}
            cy={cy}
            rx={732}
            ry={292}
            transform={`rotate(-17 ${cx} ${cy})`}
            stroke="url(#sf01-spiral-gold)"
            strokeWidth="0.75"
            strokeDasharray="3 12"
            opacity="0.58"
          />

          {/* 3) 反向 +11° 交错副星轨，立出优雅的三维星璇螺旋纵深 */}
          <ellipse
            cx={cx}
            cy={cy}
            rx={520}
            ry={445}
            transform={`rotate(11 ${cx} ${cy})`}
            stroke="url(#sf01-spiral-ivory)"
            strokeWidth="0.95"
            opacity="0.82"
          />

          {/* 4) 黄金渐开星璇弧线（从外轨优雅旋入画心，彻底替代呆板方网格） */}
          <path
            d={`M ${cx - 560} ${cy + 260} C ${cx - 320} ${cy - 360}, ${cx + 420} ${cy - 390}, ${cx + 580} ${cy - 40}`}
            stroke="url(#sf01-spiral-gold)"
            strokeWidth="0.9"
            opacity="0.48"
          />
          <path
            d={`M ${cx + 540} ${cy + 280} C ${cx + 210} ${cy + 420}, ${cx - 420} ${cy + 220}, ${cx - 610} ${cy - 180}`}
            stroke="url(#sf01-spiral-ivory)"
            strokeWidth="0.85"
            opacity="0.38"
          />
        </g>

        {/* 轨道星粒与四点星芒 */}
        {beadPts.map((p, idx) => (
          <circle
            key={idx}
            cx={p.x}
            cy={p.y}
            r={idx % 3 === 0 ? 3.2 : 2.1}
            fill={idx % 2 === 0 ? "#DFC184" : "#E8E2D4"}
            opacity={idx % 2 === 0 ? 0.78 : 0.45}
          />
        ))}
        {starPts.map((s, idx) => (
          <FourPointStar key={idx} x={s.x} y={s.y} r={s.r} opacity={s.op} />
        ))}
      </svg>

      {/* 4. 左侧暖阳斜光轻拂星璇（让光线、油画厚涂与黄金星轨同源发光） */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 56% 52% at 28% 36%, rgba(255, 226, 172, 0.16) 0%, rgba(238, 192, 128, 0.05) 48%, rgba(8, 11, 18, 0) 78%)",
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />

      {/* 5. 星璇焦点区：新版 podcast.being.net.ai 原生矢量「Being 的世界」字标 + 极简定位副题 */}
      <div
        style={{
          position: "absolute",
          left: cx - 190,
          top: cy - 110,
          width: 520,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
        }}
      >
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 12,
            letterSpacing: "0.34em",
            color: "rgba(222, 198, 152, 0.72)",
            marginBottom: 20,
          }}
        >
          BEING&apos;S SMALL WORLD · OVERTURE
        </div>

        <V8Wordmark width={430} idPrefix="sf01wm" />

        <div
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 24,
            lineHeight: 1.75,
            letterSpacing: "0.14em",
            color: "rgba(244, 238, 226, 0.88)",
            marginTop: 26,
            textShadow: "0 2px 22px rgba(5, 8, 15, 0.92)",
          }}
        >
          一些没写进架构图里的念头与心绪。
        </div>
      </div>

      {/* 四周轻柔光学暗角 + 亚麻统一肌理 */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 94% 92% at 50% 50%, rgba(6,8,14,0) 64%, rgba(4,6,11,0.52) 100%)",
          pointerEvents: "none",
        }}
      />
      <LinenAtmosphereOverlay opacity={0.05} />
    </AbsoluteFill>
  );
};

// ============================================================================
// STYLEFRAME 02 · 第二乐章：光影长河（EP 04 穹顶晨光 × 高光刮刀笔触溶流 × EP 07 翡翠碎金海面）
// ============================================================================
const Styleframe02ImpastoRiver: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#0B0D14", overflow: "hidden" }}>
      {/* 1. 底层：EP 04 铁艺玻璃穹顶晨光（真实 2K 16:9 无损延展，建筑骨架稳如雕塑） */}
      <Img
        src={staticFile("being-small-world/v8-oil/images/exp04.jpg")}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: "scale(1.03)",
        }}
      />

      {/* 2. 上层：EP 07 站在岸边翡翠与碎金海面（真实 2K 16:9 无损延展） — 通过「高光刮刀笔触溶流」斜向抹入，零廉价淡出重影！ */}
      <svg
        viewBox="0 0 1920 1080"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      >
        <defs>
          <filter id="sf02-knife-sweep" x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.008 0.042"
              numOctaves="4"
              seed="29"
              result="streakNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="streakNoise"
              scale="190"
              xChannelSelector="R"
              yChannelSelector="G"
              result="knifeEdge"
            />
            <feGaussianBlur in="knifeEdge" stdDeviation="3.2" />
          </filter>

          <mask id="sf02-river-mask" maskUnits="userSpaceOnUse">
            <rect width="1920" height="1080" fill="black" />
            <g filter="url(#sf02-knife-sweep)">
              {/* 从右侧海面与碎金水平笔触向左侧铁艺穹顶推进 */}
              <polygon
                points="960,-140 2080,-140 2080,1220 790,1220 910,680 1060,340"
                fill="white"
              />
              {/* 水平刮刀拉丝光带，让水光顺着光线斜切入前一幅画 */}
              <path
                d="M 1240 340 L 680 440"
                stroke="white"
                strokeWidth="94"
                strokeLinecap="round"
              />
              <path
                d="M 1200 650 L 600 710"
                stroke="white"
                strokeWidth="122"
                strokeLinecap="round"
              />
            </g>
          </mask>
        </defs>

        <image
          href={staticFile("being-small-world/v8-oil/images/exp07.jpg")}
          x="0"
          y="0"
          width="1920"
          height="1080"
          preserveAspectRatio="xMidYMid slice"
          mask="url(#sf02-river-mask)"
        />
      </svg>

      {/* 3. 笔触交界处的印象派暖阳空气光斑（让两幅画在阳光与水雾中自然相融） */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 32% 72% at 51% 48%, rgba(255, 232, 188, 0.30) 0%, rgba(242, 204, 152, 0.09) 46%, rgba(0, 0, 0, 0) 78%)",
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />

      {/* 4. 极克制展签级独白字幕（版本 A，无框无盒，留出 85%+ 纯粹油画呼吸感） */}
      <MuseumWhisperCaption text="光影在笔触里慢慢流过，有些感受不必急着整理成结论。" />

      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 92% 90% at 50% 50%, rgba(6,8,14,0) 64%, rgba(6,8,14,0.42) 100%)",
          pointerEvents: "none",
        }}
      />
      <LinenAtmosphereOverlay opacity={0.05} />
    </AbsoluteFill>
  );
};

// ============================================================================
// STYLEFRAME 03 · 第三乐章：暗房画廊（新版真 2.8K 暗房阅读页 × 油画笔刷高亮 + 亚麻质感统一）
// ============================================================================
const Styleframe03DarkroomGallery: React.FC<{ clip: "reading" | "pigment" }> = ({
  clip,
}) => {
  const src =
    clip === "reading"
      ? "being-small-world/v8-clips-28k/clip02_brush_reading/f120.jpg"
      : "being-small-world/v8-clips-28k/clip01_pigment_gallery/f180.jpg";
  const caption =
    clip === "reading"
      ? "声音落进暗房时，油画笔触会替文字慢慢呼吸。"
      : "欢迎收听 Being 的声场。";

  return (
    <AbsoluteFill style={{ backgroundColor: "#0A090B", overflow: "hidden" }}>
      <Img
        src={staticFile(src)}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: clip === "reading" ? "scale(1.06) translate3d(-1.2%, 0.6%, 0)" : "scale(1.03)",
        }}
      />

      {/* 极轻美术馆暗房光学聚光 + 暖金边晕，消解网页录屏冷硬感 */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 84% 82% at 50% 46%, rgba(8, 8, 12, 0) 56%, rgba(6, 7, 11, 0.56) 100%)",
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 46% 42% at 24% 38%, rgba(246, 214, 158, 0.08) 0%, rgba(0, 0, 0, 0) 76%)",
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />

      <MuseumWhisperCaption text={caption} />
      <LinenAtmosphereOverlay opacity={0.048} />
    </AbsoluteFill>
  );
};

// ============================================================================
// STYLEFRAME 04 · 第四乐章：方案 1 终章（暗房亚麻底 + 莫奈夜水/碎金厚涂光环画窗 × 破壁顶叶真猫）
// ============================================================================
const Styleframe04CatHaloFinale: React.FC = () => {
  // 精确对齐 finale_halo.jpg 实测圆心 (959.3, 528.1) 与内圈 r=265px：
  // 保持宽度满幅（scale >= 1.0 杜绝左右黑边缝），通过向上微提与柔和暗房四周暗角把油画光环画窗托举于中上部！
  const haloScale = 1.0;
  const haloShiftY = -92;
  const ringCx = 960;
  const ringCy = 528.1 + haloShiftY; // 436.1
  const catWindowD = 344;
  const catWindowR = catWindowD / 2;

  // 1:1 沿用经实测标定的 cat-cameo-v1 几何（normCx=0.502, normCy=0.525, normR=0.312）
  const catHeadR = catWindowD * 0.42;
  const catBoxSize = catHeadR / 0.312;
  const catImgLeft = catWindowR - catBoxSize * 0.502;
  const catImgTop = catWindowR - catWindowD * 0.03 - catBoxSize * 0.525;

  // 下半圆沿油画深潭柔和羽化收束（零生硬硬切边）、上半圆敞开让尖耳与暖阳翠绿小叶立体破出画窗！
  const catMaskSvg = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 220 220'><defs><filter id='f'><feGaussianBlur stdDeviation='2.4'/></filter></defs><rect x='0' y='0' width='220' height='126' fill='white'/><circle cx='110' cy='125' r='47.2' fill='white' filter='url(#f)'/></svg>`,
  )}")`;

  const maskBox = catWindowD * 2.2;
  const maskCx = catWindowD * 1.1;
  const maskCy = catWindowD * 1.25;

  return (
    <AbsoluteFill style={{ backgroundColor: "#060910", overflow: "hidden" }}>
      {/* 1. 全幅 2.7K 真实莫奈夜水/碎金厚涂光环油画底盘（满幅零边缝，向上轻提留足下方落款空间） */}
      <Img
        src={staticFile("being-small-world/v8-oil/images/finale_halo.jpg")}
        style={{
          position: "absolute",
          left: 0,
          top: haloShiftY,
          width: 1920,
          height: 1080,
          objectFit: "cover",
          transform: `scale(${haloScale})`,
        }}
      />
      {/* 底部无缝衔接深普鲁士暗房夜幕，消除图像上移后的底边过渡 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 260,
          background:
            "linear-gradient(to top, #060910 0%, #060910 38%, rgba(6, 9, 16, 0.72) 68%, rgba(6, 9, 16, 0) 100%)",
          pointerEvents: "none",
        }}
      />

      {/* 2. 四角微沉暗房氛围（托出画布中心光环，同时底部无缝接住文字落款） */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 52% 58% at 50% 43%, rgba(7, 11, 18, 0) 36%, rgba(6, 9, 15, 0.58) 78%, rgba(5, 8, 13, 0.88) 100%)",
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(to top, rgba(6, 9, 15, 0.92) 0%, rgba(6, 9, 15, 0.45) 22%, rgba(6, 9, 15, 0) 44%)",
          pointerEvents: "none",
        }}
      />

      {/* 3. 油画光环内侧极柔暖金空气光晕（让厚涂颜料像真有微光洒向画心的小猫） */}
      <div
        style={{
          position: "absolute",
          left: ringCx,
          top: ringCy,
          width: 680,
          height: 680,
          transform: "translate(-50%, -50%)",
          borderRadius: 999,
          background:
            "radial-gradient(circle, rgba(244, 212, 156, 0.14) 0%, rgba(126, 174, 212, 0.08) 46%, rgba(0, 0, 0, 0) 74%)",
          mixBlendMode: "screen",
          pointerEvents: "none",
        }}
      />

      {/* 4. 破壁主体：顶着暖阳绿叶的真实小白猫从油画圆窗深潭中探头而出！ */}
      <div
        style={{
          position: "absolute",
          left: ringCx,
          top: ringCy,
          width: catWindowD,
          height: catWindowD,
          transform: "translate(-50%, -50%)",
          pointerEvents: "none",
        }}
      >
        {/* 极细暖金画框发丝弧 + 轻盈金色土星环后半弧（克制呼应 TIASAILE 基因，不抢油画厚涂笔触） */}
        <svg
          viewBox="0 0 360 360"
          style={{
            position: "absolute",
            inset: -36,
            width: catWindowD + 72,
            height: catWindowD + 72,
            overflow: "visible",
          }}
        >
          <circle
            cx="180"
            cy="180"
            r="154"
            fill="none"
            stroke="rgba(242, 212, 160, 0.32)"
            strokeWidth="1"
            strokeDasharray="3 11"
          />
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

        {/* 真猫透明精抠序列（f092：睁圆眼睛探头歪脑顶着鲜活绿叶的经典神态） */}
        <div
          style={{
            position: "absolute",
            left: catWindowR - maskCx,
            top: catWindowR - maskCy,
            width: maskBox,
            height: maskBox,
            WebkitMaskImage: catMaskSvg,
            maskImage: catMaskSvg,
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
          }}
        >
          <Img
            src={staticFile("being-small-world/cat-cameo-v1/f092.png")}
            style={{
              position: "absolute",
              left: maskCx - catWindowR + catImgLeft,
              top: maskCy - catWindowR + catImgTop,
              width: catBoxSize,
              height: catBoxSize,
              objectFit: "contain",
              // 印象派暖阳融合校色：让真实白毛与绿叶染上油画光环的琥珀暖边光，零贴纸违和感！
              filter:
                "sepia(0.08) saturate(1.06) brightness(1.02) drop-shadow(0 0 22px rgba(244, 208, 146, 0.34)) drop-shadow(0 12px 26px rgba(4, 7, 14, 0.72))",
            }}
          />
        </div>

        {/* 前半弧暖金星环轻拂胸前，立出破画框纵深 */}
        <svg
          viewBox="0 0 360 360"
          style={{
            position: "absolute",
            inset: -36,
            width: catWindowD + 72,
            height: catWindowD + 72,
            overflow: "visible",
          }}
        >
          <g transform="rotate(-18 180 184)">
            <path
              d="M 16 184 A 164 46 0 0 0 344 184"
              fill="none"
              stroke="rgba(240, 210, 152, 0.82)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>
        </svg>
      </div>

      {/* 5. 底部美术馆极净品牌落款预览（新版官网矢量字标，纯署 BEING） */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 42,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 12,
        }}
      >
        <V8Wordmark width={276} idPrefix="sf04wm" />
        <div
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 20,
            letterSpacing: "0.16em",
            color: "rgba(244, 236, 222, 0.84)",
          }}
        >
          一些没写进架构图里的念头与心绪
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            marginTop: 4,
          }}
        >
          <div
            style={{
              padding: "7px 22px",
              borderRadius: 999,
              border: "1px solid rgba(232, 202, 146, 0.42)",
              background: "rgba(18, 22, 34, 0.52)",
              fontFamily: FONT_MONO,
              fontSize: 14,
              letterSpacing: "0.14em",
              color: "#F4E6CA",
            }}
          >
            podcast.being.net.ai →
          </div>
          <span
            style={{
              fontFamily: FONT_EDITORIAL_ITALIC,
              fontSize: 15,
              letterSpacing: "0.12em",
              color: "rgba(218, 204, 178, 0.56)",
            }}
          >
            BEING
          </span>
        </div>
      </div>

      <LinenAtmosphereOverlay opacity={0.055} />
    </AbsoluteFill>
  );
};

export const V8Styleframes: React.FC = () => {
  usePodcastFonts();
  const frame = useCurrentFrame();

  if (frame === 0) return <Styleframe01OrderToOil />;
  if (frame === 1) return <Styleframe02ImpastoRiver />;
  if (frame === 2) return <Styleframe03DarkroomGallery clip="reading" />;
  if (frame === 3) return <Styleframe04CatHaloFinale />;
  return <Styleframe03DarkroomGallery clip="pigment" />;
};
