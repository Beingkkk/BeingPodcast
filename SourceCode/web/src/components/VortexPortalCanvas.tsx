import { useEffect, useRef } from 'react';
import type { RectBox } from '../context/SpatialTransitionContext';
import type { CoverPalette } from '../lib/coverPalette';
import { DEFAULT_STUDY_PALETTE } from '../lib/coverPalette';

export type VortexDirection = 'dive' | 'emerge';

interface VortexPortalCanvasProps {
  coverUrl: string;
  direction: VortexDirection;
  fromRect?: RectBox | null;
  toRect?: RectBox | null;
  palette?: CoverPalette;
  durationMs?: number;
  onLanded?: () => void;
  onComplete: () => void;
}

const VERTEX_SHADER_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
}
`;

const FRAGMENT_SHADER_SRC = `
precision highp float;

varying vec2 v_uv;

uniform sampler2D u_tex;
uniform float u_t;
uniform float u_mode;        // 0.0 = dive-into-painting, 1.0 = emerge-from-painting
uniform vec2 u_res;
uniform vec4 u_fromRect;     // cx, cy, halfW, halfH (normalized 0..1, Y-down)
uniform vec4 u_toRect;       // cx, cy, halfW, halfH (normalized 0..1, Y-down)
uniform float u_hasTarget;   // 1.0 when valid toRect is locked
uniform vec3 u_primary;
uniform vec3 u_secondary;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float smootherstep(float e0, float e1, float x) {
  float k = clamp((x - e0) / max(e1 - e0, 0.0001), 0.0, 1.0);
  return k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
}

// 精确圆角方框 SDF：支持 1:1 精密建筑方框 <-> 完美正圆光学画窗丝滑形变
float sdRoundedBox(vec2 p, vec2 b, float rad) {
  vec2 q = abs(p) - b + vec2(rad);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - rad;
}

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float silkFbm(vec2 p) {
  float v = 0.62 * noise2(p);
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  v += 0.38 * noise2(rot * p * 1.9 + vec2(3.1, 7.4));
  return v;
}

void main() {
  float t = clamp(u_t, 0.0, 1.0);
  vec2 fragPx = v_uv * u_res;
  vec2 fullCenterPx = u_res * 0.5;
  float minDim = min(u_res.x, u_res.y);
  // 居中画幅严格保持清晰自然尺寸（<= 424px，永不超过 768px 原图分辨率，彻底零放大失真）
  float stageHalf = clamp(minDim * 0.235, 92.0, 212.0);

  vec2 fromCenterPx = u_fromRect.xy * u_res;
  vec2 fromHalfPx = max(u_fromRect.zw * u_res, vec2(24.0));
  vec2 toCenterPx = u_toRect.xy * u_res;
  vec2 toHalfPx = max(u_toRect.zw * u_res, vec2(24.0));

  vec2 artCenterPx;
  vec2 artHalfPx;
  float dirSign;
  float surroundEnv;      // 周围旋转特效总强度
  float circleMorph;      // 0 = 利落 1:1 建筑方框，1 = 正圆星盘画窗
  float artOpacity;       // 中央真迹透明度
  float veilEnv;          // 暗房压光帷幕强度
  float ringExpand;       // 周围星盘光环舒展/收拢倍率
  float openEyeRadius;    // 穿透画境时的中心视界洞开半径
  float frameLockGlint;   // 起势/落框 1:1 建筑细框微光

  if (u_mode < 0.5) {
    // A. 吸入画中（dive）：
    //    0.00 -> 0.36：真迹保持锐利清晰滑移至屏幕正中（绝不拉伸放大）
    //    0.16 -> 0.78：真迹周围展开三层香槟金星盘与丝绸水彩星云高速旋转汇聚
    //    0.62 -> 1.00：真迹柔融隐入画境，周围星盘光圈向外优雅舒展洞开露出单篇书页
    float moveT = smootherstep(0.0, 0.36, t);
    float revealT = smootherstep(0.62, 0.96, t);
    artCenterPx = mix(fromCenterPx, fullCenterPx, moveT);
    // 入画最后一瞬仅极微推进 6%（仍在 450px 内，零模糊），随即柔融化入画境
    artHalfPx = mix(fromHalfPx, vec2(stageHalf), moveT) * (1.0 + revealT * 0.06);
    dirSign = 1.0;
    surroundEnv = smootherstep(0.06, 0.36, t) * (1.0 - smootherstep(0.76, 0.98, t));
    circleMorph = smootherstep(0.10, 0.38, t);
    artOpacity = 1.0 - smootherstep(0.58, 0.80, t);
    veilEnv = smootherstep(0.03, 0.24, t) * (1.0 - smootherstep(0.84, 1.0, t));
    ringExpand = 1.0 + revealT * 2.55;
    openEyeRadius = revealT * 4.2;
    frameLockGlint = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.08, 0.24, t));
  } else {
    // B. 从画中退出（emerge）：
    //    0.00 -> 0.32：四周暗房帷幕与旋转星盘合拢，清晰原画在屏幕正中凝实浮现
    //    0.26 -> 0.54：原画静驻正中，周围星云光带与三轨星盘逆向优雅旋流
    //    0.48 -> 0.90：周围特效收束淡出，原画化回 1:1 建筑方框精准飞落目标画位
    float closeT = 1.0 - smootherstep(0.0, 0.30, t);
    float returnT = smootherstep(0.48, 0.90, t);
    vec2 destCenterPx = u_hasTarget > 0.5 ? toCenterPx : fullCenterPx;
    vec2 destHalfPx = u_hasTarget > 0.5 ? toHalfPx : vec2(stageHalf);
    artCenterPx = mix(fullCenterPx, destCenterPx, returnT);
    artHalfPx = mix(vec2(stageHalf), destHalfPx, returnT);
    dirSign = -1.0;
    surroundEnv = smootherstep(0.04, 0.28, t) * (1.0 - smootherstep(0.56, 0.88, t));
    circleMorph = 1.0 - smootherstep(0.48, 0.80, t);
    artOpacity = u_hasTarget > 0.5
      ? smootherstep(0.12, 0.32, t) * (1.0 - smoothstep(0.92, 1.0, t))
      : smootherstep(0.12, 0.32, t) * (1.0 - smootherstep(0.68, 1.0, t));
    veilEnv = smootherstep(0.02, 0.20, t) * (1.0 - smootherstep(0.58, 0.90, t));
    ringExpand = 1.0 + closeT * 2.45 - returnT * 0.16;
    openEyeRadius = closeT * 4.2;
    frameLockGlint = u_hasTarget > 0.5
      ? smoothstep(0.78, 0.89, t) * (1.0 - smoothstep(0.91, 1.0, t))
      : 0.0;
  }

  // 以当前真迹画框中心与半宽为基准坐标系（r = 1.0 恰为真迹外缘，r > 1.0 为环绕旋转舞台）
  vec2 d = (fragPx - artCenterPx) / max(artHalfPx, vec2(1.0));
  float r = length(d);
  float theta = atan(d.y, d.x);
  float pxScale = 1.0 / max(min(artHalfPx.x, artHalfPx.y), 1.0);
  float aa = max(pxScale * 1.4, 0.003);

  // =========================================================================
  // PART 1：居中清晰真迹（100% 原分辨率直采，零放大模糊、零扭曲变形）
  // =========================================================================
  float cornerRad = mix(0.012, 1.0, circleMorph);
  float boxSdf = sdRoundedBox(d, vec2(1.0), cornerRad);
  float artMask = (1.0 - smoothstep(-aa * 0.5, aa * 1.1, boxSdf)) * artOpacity;

  vec2 artUv = clamp(d * 0.5 + 0.5, 0.001, 0.999);
  vec3 artCol = texture2D(u_tex, artUv).rgb;

  // 真迹进入圆形画窗态时，在最内缘轻柔镀上一圈暗房玻璃镜片微光
  vec3 obsidian = vec3(0.039, 0.043, 0.055);
  vec3 champagneGold = vec3(0.85, 0.70, 0.44);
  vec3 warmGold = vec3(0.95, 0.85, 0.62);
  vec3 softIvory = vec3(0.96, 0.94, 0.89);

  float innerRim = smoothstep(-0.08, 0.0, boxSdf) * circleMorph * surroundEnv;
  artCol = mix(artCol, artCol * 0.92 + champagneGold * 0.14, innerRim * 0.45);

  // 紧贴真迹轮廓的精致细金描边（方框态为建筑发丝框，圆窗态为光学镜圈）
  float bezelLine = smoothstep(aa * 1.8, aa * 0.25, abs(boxSdf));
  float bezelCrescent = 0.28 + 0.72 * pow(0.5 + 0.5 * cos(theta * 2.0 - t * 5.0 * dirSign), 2.8);
  float bezelGlow = bezelLine * mix(0.45, 0.88 * bezelCrescent, circleMorph) * max(surroundEnv, frameLockGlint);
  float bezelSoftHalo = exp(-pow(boxSdf / max(0.045, aa * 4.0), 2.0)) * circleMorph * surroundEnv * 0.30 * bezelCrescent;

  // =========================================================================
  // PART 2：真迹周围的 360° 旋转艺术特效（纯程序化 GPU 光学渲染，4K 零锯齿）
  // =========================================================================
  // 所有外围星盘与旋涡随 ringExpand 同步呼吸舒展/收拢，以 rRing 为归一化环距
  float rRing = r / max(ringExpand, 0.001);
  float logR = log(max(rRing, 0.72));

  // 2a. 多旋臂丝绸水彩星云旋流（严格围绕在画幅外围 rRing > 0.92 展开旋转）
  float spiralA = theta - dirSign * (logR * 2.8 - t * 4.4);
  vec2 flowDir1 = vec2(cos(spiralA), sin(spiralA));
  float neb1 = silkFbm(flowDir1 * 1.25 + vec2(logR * 1.15 - t * 1.8 * dirSign, logR * 0.55));

  float spiralB = theta * 2.0 - dirSign * (logR * 3.6 - t * 5.2);
  vec2 flowDir2 = vec2(cos(spiralB), sin(spiralB));
  float neb2 = silkFbm(flowDir2 * 1.1 + vec2(4.1, -2.6 + t * 1.2 * dirSign));

  // 三条优雅对数旋臂丝光带 + 细密旋涡柔流
  float arm3 = 0.5 + 0.5 * cos(theta * 3.0 - dirSign * (logR * 5.8 - t * 6.4) + (neb1 - 0.5) * 1.9);
  float arm2 = 0.5 + 0.5 * cos(theta * 2.0 - dirSign * (logR * 4.2 - t * 4.8) - (neb2 - 0.5) * 1.6);
  float silkArms = (pow(arm3, 2.3) * 0.65 + pow(arm2, 2.6) * 0.45) * (0.42 + 0.58 * neb1);

  // 严格采用当前画作提取的 u_primary / u_secondary 水彩主辅色织成纯程序化丝绸星云，
  // 零单点纹理采样径向硬线，360° 全圆周丝滑无缝
  vec3 primaryRich = clamp(u_primary * 1.18, 0.0, 1.0);
  vec3 secondaryRich = clamp(mix(u_secondary, champagneGold, 0.36) * 1.12, 0.0, 1.0);
  vec3 paintingAuraHue = mix(primaryRich, secondaryRich, neb1 * 0.62);

  // 径向分布：紧贴画窗外圈形成最绚丽的旋转光晕，向外优雅衰减融入暗房深空
  float radialOuterMask = smoothstep(0.88, 1.12, rRing) * exp(-max(rRing - 1.0, 0.0) * 0.68);
  float nearRimGlow = exp(-pow(max(rRing - 1.02, 0.0) / 0.26, 2.0)) * smoothstep(0.85, 1.02, rRing);

  vec3 nebulaCol = mix(paintingAuraHue, mix(secondaryRich, champagneGold, 0.46), neb2 * 0.48)
    * (silkArms * 1.24 + nearRimGlow * 0.62)
    * radialOuterMask * surroundEnv;
  // 旋臂亮脊点缀极轻香槟金丝光
  nebulaCol += warmGold * pow(arm3, 4.2) * radialOuterMask * surroundEnv * 0.24;

  // 2b. 三重差速旋转精密香槟金天文星盘（画幅外围 1.18 / 1.46 / 1.84 三层纵深）
  float ringAa = aa / max(ringExpand, 0.001);

  // (i) 中内层 r = 1.18：对称双 120° 顺向旋转陀飞轮金弧 + 弧端菱形星点
  float rArc = 1.18;
  float arcTheta = mod(theta + t * 2.5 * dirSign + PI, TAU);
  float halfArcSpan = mod(arcTheta, PI);
  float arcMask = smoothstep(0.15, 0.45, halfArcSpan) * (1.0 - smoothstep(2.05, 2.35, halfArcSpan));
  float innerArcLine = smoothstep(ringAa * 1.6, ringAa * 0.22, abs(rRing - rArc)) * arcMask * 0.62;
  // 弧端发光微节点
  float nodeAngleDist = min(abs(halfArcSpan - 0.30), abs(halfArcSpan - 2.20)) * rArc;
  float nodeDot = exp(-((rRing - rArc) * (rRing - rArc) + nodeAngleDist * nodeAngleDist) / max(ringAa * ringAa * 16.0, 0.00025)) * 0.92;

  // (ii) 中外层 r = 1.46：逆向慢转徕卡对焦刻度环（12 优雅主刻 + 60 极细微刻）
  float rScale = 1.46;
  float scaleAngle = theta - t * 1.35 * dirSign;
  float scaleRing = smoothstep(ringAa * 1.35, ringAa * 0.2, abs(rRing - rScale)) * 0.24;

  float majorStep = TAU / 12.0;
  float majorLocal = abs(mod(scaleAngle + majorStep * 0.5, majorStep) - majorStep * 0.5);
  float majorTick = smoothstep(0.032 + ringAa, 0.008, abs(rRing - rScale))
    * smoothstep(ringAa * 1.35, ringAa * 0.22, majorLocal * rScale) * 0.66;

  float minorStep = TAU / 60.0;
  float minorLocal = abs(mod(scaleAngle + minorStep * 0.5, minorStep) - minorStep * 0.5);
  float minorTick = smoothstep(0.013 + ringAa, 0.003, abs(rRing - rScale))
    * smoothstep(ringAa * 1.1, ringAa * 0.2, minorLocal * rScale) * 0.28;

  // (iii) 最外层 r = 1.84：顺向轻旋虚线星轨大圆 + 四象限建筑微十字标
  float rOuter = 1.84;
  float outerAngle = theta + t * 0.72 * dirSign;
  float dashWave = smoothstep(0.2, 0.65, sin(outerAngle * 36.0));
  float outerDashRing = smoothstep(ringAa * 1.2, ringAa * 0.2, abs(rRing - rOuter)) * dashWave * 0.18;
  float cardStep = TAU / 4.0;
  float cardLocal = abs(mod(outerAngle + cardStep * 0.5, cardStep) - cardStep * 0.5);
  float cardTick = smoothstep(0.048 + ringAa, 0.012, abs(rRing - rOuter))
    * smoothstep(ringAa * 1.3, ringAa * 0.22, cardLocal * rOuter) * 0.42;

  float astrolabeTotal = (innerArcLine + nodeDot + scaleRing + majorTick + minorTick + outerDashRing + cardTick)
    * surroundEnv;

  // 2c. 环绕真迹飞旋的细碎金箔星尘流光（沿对数螺线掠过外围空间）
  float starGlow = 0.0;
  if (surroundEnv > 0.02 && rRing > 1.04 && rRing < 3.2) {
    float sTheta = theta - dirSign * (logR * 2.1 - t * 3.0);
    vec2 cell = vec2(sTheta * (24.0 / TAU), logR * 5.6 - t * 3.6 * dirSign);
    vec2 cellId = floor(cell);
    vec2 cellUv = fract(cell) - 0.5;
    float rnd = hash21(cellId);
    if (rnd > 0.85) {
      vec2 jitterPos = vec2(hash21(cellId + 7.1) - 0.5, hash21(cellId + 19.3) - 0.5) * 0.48;
      vec2 delta = (cellUv - jitterPos) * vec2(1.2, 3.6);
      float spark = exp(-dot(delta, delta) * 56.0);
      float twinkle = 0.5 + 0.5 * sin(t * 12.0 + rnd * 42.0);
      float starFade = smoothstep(1.04, 1.24, rRing) * exp(-max(rRing - 1.2, 0.0) * 0.62);
      starGlow = spark * twinkle * starFade * surroundEnv * 0.85;
    }
  }

  // =========================================================================
  // PART 3：视界洞开/合拢蒙版与最终暗房合成
  // =========================================================================
  float eyeMask = openEyeRadius > 0.001
    ? smoothstep(openEyeRadius - 0.52, openEyeRadius + 0.14, r)
    : 1.0;

  // 暗房背景层（深黑曜石底 + 中心微泛封面主色星云光晕 + 环绕旋转特效）
  vec3 goldAccent = mix(champagneGold, warmGold, 0.44);
  vec3 bgCol = mix(obsidian, u_primary * 0.14, 0.22 * surroundEnv)
    + nebulaCol
    + goldAccent * (astrolabeTotal + bezelSoftHalo)
    + mix(warmGold, softIvory, 0.35) * starGlow;

  // 极细胶片颗粒消除暗部色阶断层
  float grain = (ign(fragPx + fract(t * 27.13) * 73.0) - 0.5) * 0.016 * veilEnv;
  bgCol += vec3(grain);

  float bgAlpha = veilEnv * mix(0.985, 0.93, smoothstep(1.0, 3.2, r)) * eyeMask;
  // 让纯发光星盘丝光与星尘在帷幕淡化阶段仍能柔和通透浮现
  float haloAlpha = clamp((astrolabeTotal * 0.85 + starGlow * 0.72 + bezelGlow + bezelSoftHalo) * eyeMask, 0.0, 1.0);
  float surroundAlpha = clamp(max(bgAlpha, haloAlpha), 0.0, 1.0);
  vec3 surroundCol = surroundAlpha > 0.001
    ? mix(goldAccent, bgCol, clamp(bgAlpha / surroundAlpha, 0.0, 1.0))
    : goldAccent;

  // 将 100% 锐利的居中真迹叠加在暗房旋转特效之上，并覆上贴边香槟金细框微光
  float finalAlpha = clamp(artMask + surroundAlpha * (1.0 - artMask), 0.0, 1.0);
  vec3 finalCol = finalAlpha > 0.001
    ? (artCol * artMask + surroundCol * surroundAlpha * (1.0 - artMask)) / finalAlpha
    : vec3(0.0);

  // 最上层精确贴合画框轮廓的香槟金细线（同时清晰利落不遮画）
  float crispBezel = bezelGlow * (1.0 - smoothstep(0.66, 0.88, openEyeRadius * 0.25));
  finalCol = mix(finalCol, goldAccent, clamp(crispBezel * 0.85, 0.0, 1.0));
  finalAlpha = clamp(max(finalAlpha, crispBezel * 0.92), 0.0, 1.0);

  gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), finalAlpha);
}
`;

// 缓存已解码的封面图片对象，确保转场第 0 帧零等待立绘
const imageCache = new Map<string, HTMLImageElement>();

function loadCoverImage(url: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(url);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'sync';
    img.onload = () => {
      imageCache.set(url, img);
      resolve(img);
    };
    img.onerror = reject;
    img.src = url;
  });
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function toNormalizedRect(
  rect: RectBox | null | undefined,
  vw: number,
  vh: number
): [number, number, number, number] {
  if (!rect || vw <= 0 || vh <= 0) {
    return [0.5, 0.5, 0.2, 0.2];
  }
  return [
    (rect.left + rect.width * 0.5) / vw,
    (rect.top + rect.height * 0.5) / vh,
    (rect.width * 0.5) / vw,
    (rect.height * 0.5) / vh,
  ];
}

/**
 * 60fps GPU WebGL「居中锐利真迹 × 环绕星盘旋涡」空间穿越传送门：
 * 1. 真迹本身绝不超分辨率放大失真，平滑滑移至暗房正中保持清晰原生画质，
 *    经精确圆角方框 SDF 丝滑过渡为正圆光学画窗；
 * 2. 真迹周围广阔暗房空间内展开三旋臂丝绸水彩星云、三重差速旋转香槟金天文星盘
 *    （120° 陀飞轮金弧 + 12/60 徕卡微刻环 + 虚线星轨大圆）与螺旋金箔星尘流光；
 * 3. 首尾严守 1:1 建筑画框与像素级落位，全程满屏铺底零黑边。
 */
export function VortexPortalCanvas({
  coverUrl,
  direction,
  fromRect,
  toRect,
  palette = DEFAULT_STUDY_PALETTE,
  durationMs = 1020,
  onLanded,
  onComplete,
}: VortexPortalCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const toRectRef = useRef<RectBox | null | undefined>(toRect);
  toRectRef.current = toRect;
  const onLandedRef = useRef(onLanded);
  onLandedRef.current = onLanded;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // 每次 effect 周期挂入独立 <canvas> 并在清理时卸载 + 释放 WebGL 上下文，
    // 兼顾 React 19 StrictMode 双挂载安全与长会话多轮转场零上下文配额泄漏
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-testid', 'vortex-portal-canvas');
    canvas.className = 'pointer-events-none block h-full w-full';
    host.appendChild(canvas);

    let cancelled = false;
    let rafId = 0;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      const fallbackTimer = window.setTimeout(() => {
        if (!cancelled) onCompleteRef.current();
      }, 420);
      return () => {
        cancelled = true;
        window.clearTimeout(fallbackTimer);
        if (canvas.parentNode === host) host.removeChild(canvas);
      };
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (canvas.parentNode === host) host.removeChild(canvas);
      onCompleteRef.current();
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (canvas.parentNode === host) host.removeChild(canvas);
      onCompleteRef.current();
      return;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (canvas.parentNode === host) host.removeChild(canvas);
      onCompleteRef.current();
      return;
    }

    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_pos');
    const uTex = gl.getUniformLocation(program, 'u_tex');
    const uT = gl.getUniformLocation(program, 'u_t');
    const uMode = gl.getUniformLocation(program, 'u_mode');
    const uRes = gl.getUniformLocation(program, 'u_res');
    const uFromRect = gl.getUniformLocation(program, 'u_fromRect');
    const uToRect = gl.getUniformLocation(program, 'u_toRect');
    const uHasTarget = gl.getUniformLocation(program, 'u_hasTarget');
    const uPrimary = gl.getUniformLocation(program, 'u_primary');
    const uSecondary = gl.getUniformLocation(program, 'u_secondary');

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let cssW = window.innerWidth;
    let cssH = window.innerHeight;

    const resize = () => {
      cssW = canvas.clientWidth || window.innerWidth;
      cssH = canvas.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const startRender = (img: HTMLImageElement) => {
      if (cancelled) return;
      try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      } catch {
        if (!cancelled) onCompleteRef.current();
        return;
      }

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      // 单次全屏着色器直出 straight alpha，匹配 premultipliedAlpha: false；
      // 禁用 WebGL 混合以避免帧缓冲出现 RGB*A / A^2 双重衰减与暗边发灰
      gl.disable(gl.BLEND);

      let startTime = 0;
      let landedNotified = false;
      let lockedToRect: RectBox | null | undefined = toRectRef.current;

      const render = (now: number) => {
        if (cancelled) return;
        if (startTime === 0) startTime = now;
        const progress = Math.min(1, Math.max(0, (now - startTime) / durationMs));
        if (!landedNotified && progress >= 0.89) {
          landedNotified = true;
          onLandedRef.current?.();
        }

        const vw = canvas.clientWidth || window.innerWidth;
        const vh = canvas.clientHeight || window.innerHeight;
        if (vw !== cssW || vh !== cssH) {
          resize();
        }

        // emerge 阶段仅在飞落启程（t <= 0.48）前接收目标锚点，杜绝晚到坐标引起半空瞬移
        if (direction !== 'emerge' || progress <= 0.48) {
          if (toRectRef.current) {
            lockedToRect = toRectRef.current;
          }
        }

        const fromN = toNormalizedRect(fromRect, vw, vh);
        const target = lockedToRect;
        const toN = toNormalizedRect(target, vw, vh);

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uTex, 0);
        gl.uniform1f(uT, progress);
        gl.uniform1f(uMode, direction === 'dive' ? 0.0 : 1.0);
        gl.uniform2f(uRes, vw, vh);
        gl.uniform4f(uFromRect, fromN[0], fromN[1], fromN[2], fromN[3]);
        gl.uniform4f(uToRect, toN[0], toN[1], toN[2], toN[3]);
        gl.uniform1f(uHasTarget, target ? 1.0 : 0.0);
        gl.uniform3f(
          uPrimary,
          palette.primary[0] / 255,
          palette.primary[1] / 255,
          palette.primary[2] / 255
        );
        gl.uniform3f(
          uSecondary,
          palette.secondary[0] / 255,
          palette.secondary[1] / 255,
          palette.secondary[2] / 255
        );

        gl.drawArrays(gl.TRIANGLES, 0, 6);

        if (progress < 1) {
          rafId = window.requestAnimationFrame(render);
        } else {
          onCompleteRef.current();
        }
      };

      rafId = window.requestAnimationFrame(render);
    };

    loadCoverImage(coverUrl)
      .then(startRender)
      .catch(() => {
        if (!cancelled) onCompleteRef.current();
      });

    return () => {
      cancelled = true;
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
      gl.deleteTexture(texture);
      gl.deleteBuffer(quadBuf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (canvas.parentNode === host) host.removeChild(canvas);
    };
  }, [coverUrl, direction, fromRect, palette, durationMs]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}
